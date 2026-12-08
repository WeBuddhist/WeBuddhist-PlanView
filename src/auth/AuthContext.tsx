import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  GoogleAuthProvider,
  RecaptchaVerifier,
  onAuthStateChanged,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth'
import type { ConfirmationResult, User } from 'firebase/auth'
import api from '@/lib/api'
import { auth } from '@/firebase'
import { clearBackendSession } from './backend-session'
import { exchangeWithBackend } from './exchange'
import {
  clearGuestSession,
  loadGuestIdentity,
  restoreGuestSession,
  startGuestSession,
} from './guest-session'
import { GUEST_NAME_MAX_LENGTH, NameRequiredError, getOrCreateGuestKey } from './identity'
import type { GuestIdentity } from './identity'

interface AuthContextValue {
  /** The Firebase user, once signed in and known to the backend. */
  user: User | null
  /** Guest identity when the viewer chose guest mode (and is not signed in). */
  guest: GuestIdentity | null
  /** False until Firebase has restored (or not) a previous sign-in. */
  ready: boolean
  /** Signed in or a guest: allowed to post and pray. */
  hasIdentity: boolean
  /** Name shown for the current viewer. */
  displayName: string | null
  signIn: () => Promise<void>
  /** Texts a code to `phoneNumber` (E.164, e.g. +919876543210). The
   * invisible reCAPTCHA renders into the element with id `recaptchaContainerId`. */
  sendPhoneCode: (phoneNumber: string, recaptchaContainerId: string) => Promise<ConfirmationResult>
  /** Checks the code; throws NameRequiredError for a new phone account. */
  confirmPhoneCode: (confirmation: ConfirmationResult, code: string) => Promise<void>
  /** Finishes a new phone account with the viewer's name. */
  completePhoneProfile: (firstName: string, lastName: string) => Promise<void>
  /** Drops a Firebase sign-in that never finished (e.g. the name step was closed). */
  cancelPendingSignIn: () => Promise<void>
  /** Makes (or brings back) this browser's backend guest. Throws
   * TooManyGuestSignupsError when the network has made too many guests. */
  continueAsGuest: (name: string) => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [guest, setGuest] = useState<GuestIdentity | null>(() => loadGuestIdentity())
  const [ready, setReady] = useState(false)
  // Signed in to Firebase but not yet known to the backend (a new phone
  // account waiting for its name). Not exposed as `user` until it is.
  const [pendingUser, setPendingUser] = useState<User | null>(null)
  const [recaptcha, setRecaptcha] = useState<RecaptchaVerifier | null>(null)

  // While a sign-in runs, Firebase reports the new user before the backend
  // knows it; finishSignIn decides what `user` becomes, not the listener.
  const signingIn = useRef(false)

  // A browser that was a guest before guests were backend users becomes one
  // now, under the same key; one that already is keeps its session.
  const restoredGuest = useRef(false)
  useEffect(() => {
    if (!ready || user || restoredGuest.current) return
    restoredGuest.current = true
    restoreGuestSession(api)
      .then((session) => {
        if (session) setGuest({ key: getOrCreateGuestKey(), name: session.name })
      })
      .catch(() => {
        // Not fatal: they are asked for a name again when they next post.
      })
  }, [ready, user])

  useEffect(
    () =>
      onAuthStateChanged(auth, (next) => {
        // A restored sign-in finished its exchange the first time round.
        if (!signingIn.current) setUser(next)
        setReady(true)
      }),
    [],
  )

  const finishSignIn = useCallback(async (next: User, firstName?: string, lastName?: string) => {
    signingIn.current = true
    try {
      await exchangeWithBackend(api, next, firstName, lastName)
    } catch (error) {
      if (error instanceof NameRequiredError) {
        setPendingUser(next)
        // Hidden from `user` until the profile exists, or every post 401s.
        setUser(null)
        throw error
      }
      // The backend would refuse this token: do not keep a half sign-in.
      await firebaseSignOut(auth)
      setUser(null)
      throw error
    } finally {
      signingIn.current = false
    }
    setPendingUser(null)
    // The exchange handed the guest over to the account.
    setGuest(null)
    setUser(next)
  }, [])

  const signIn = useCallback(async () => {
    const provider = new GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' })
    signingIn.current = true
    try {
      const result = await signInWithPopup(auth, provider)
      await finishSignIn(result.user)
    } finally {
      signingIn.current = false
    }
  }, [finishSignIn])

  const sendPhoneCode = useCallback(
    async (phoneNumber: string, recaptchaContainerId: string) => {
      // One verifier per attempt: a used or failed one cannot be reused.
      recaptcha?.clear()
      const verifier = new RecaptchaVerifier(auth, recaptchaContainerId, { size: 'invisible' })
      setRecaptcha(verifier)
      try {
        return await signInWithPhoneNumber(auth, phoneNumber, verifier)
      } catch (error) {
        verifier.clear()
        setRecaptcha(null)
        throw error
      }
    },
    [recaptcha],
  )

  const confirmPhoneCode = useCallback(
    async (confirmation: ConfirmationResult, code: string) => {
      signingIn.current = true
      try {
        const result = await confirmation.confirm(code)
        recaptcha?.clear()
        setRecaptcha(null)
        await finishSignIn(result.user)
      } finally {
        signingIn.current = false
      }
    },
    [finishSignIn, recaptcha],
  )

  const completePhoneProfile = useCallback(
    async (firstName: string, lastName: string) => {
      const next = pendingUser ?? auth.currentUser
      if (!next) throw new Error('No phone sign-in to complete')
      await finishSignIn(next, firstName.trim(), lastName.trim())
    },
    [finishSignIn, pendingUser],
  )

  const cancelPendingSignIn = useCallback(async () => {
    if (!pendingUser) return
    setPendingUser(null)
    await firebaseSignOut(auth)
    setUser(null)
  }, [pendingUser])

  const continueAsGuest = useCallback(async (name: string) => {
    const trimmed = name.trim().slice(0, GUEST_NAME_MAX_LENGTH)
    if (!trimmed) return
    // A device key the backend knows brings back that guest, under its own name.
    const session = await startGuestSession(api, trimmed)
    setGuest({ key: getOrCreateGuestKey(), name: session.name })
  }, [])

  const signOut = useCallback(async () => {
    if (auth.currentUser) await firebaseSignOut(auth)
    clearBackendSession()
    setUser(null)
    setPendingUser(null)
    // Signing out also leaves guest mode. The key stays, so the same browser
    // gets the same backend guest back if it continues as a guest again.
    clearGuestSession()
    setGuest(null)
  }, [])

  const value = useMemo<AuthContextValue>(() => {
    const activeGuest = user ? null : guest
    return {
      user,
      guest: activeGuest,
      ready,
      hasIdentity: !!user || !!activeGuest,
      displayName: user
        ? user.displayName || user.email || user.phoneNumber
        : activeGuest?.name ?? null,
      signIn,
      sendPhoneCode,
      confirmPhoneCode,
      completePhoneProfile,
      cancelPendingSignIn,
      continueAsGuest,
      signOut,
    }
  }, [
    user,
    guest,
    ready,
    signIn,
    sendPhoneCode,
    confirmPhoneCode,
    completePhoneProfile,
    cancelPendingSignIn,
    continueAsGuest,
    signOut,
  ])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>')
  return value
}
