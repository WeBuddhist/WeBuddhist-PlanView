import { useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import type { ConfirmationResult } from 'firebase/auth'
import { ArrowLeft, Phone, UserRound } from 'lucide-react'
import { Button } from '@/components/ui/atom/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/atom/dialog'
import { useAuth } from '@/auth/AuthContext'
import { GUEST_NAME_MAX_LENGTH, NameRequiredError } from '@/auth/identity'
import { TooManyGuestSignupsError } from '@/auth/guest-session'
import { useWordedT } from './request-wording'
import { track } from '@/lib/track'

type Step = 'choose' | 'phone' | 'code' | 'name'

const RECAPTCHA_CONTAINER_ID = 'phone-sign-in-recaptcha'

const inputBaseClassName =
  'h-11 rounded-lg border border-[#a8a29c] bg-white px-3.5 text-base text-[#222222] shadow-sm outline-none placeholder:text-[#8a847e] focus-visible:border-[#f34645] focus-visible:ring-2 focus-visible:ring-[#f34645]/30'

const inputClassName = `${inputBaseClassName} w-full`

/** Google's "G", in its four brand colours. */
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="size-5 shrink-0" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
    </svg>
  )
}

const DEFAULT_DIAL_CODE = '91'

/** Dial codes offered next to the number field; India first, as the default. */
const COUNTRIES: { name: string; dial: string }[] = [
  { name: 'India', dial: '91' },
  { name: 'Nepal', dial: '977' },
  { name: 'Bhutan', dial: '975' },
  { name: 'Sri Lanka', dial: '94' },
  { name: 'Bangladesh', dial: '880' },
  { name: 'China', dial: '86' },
  { name: 'Hong Kong', dial: '852' },
  { name: 'Taiwan', dial: '886' },
  { name: 'Japan', dial: '81' },
  { name: 'South Korea', dial: '82' },
  { name: 'Thailand', dial: '66' },
  { name: 'Myanmar', dial: '95' },
  { name: 'Vietnam', dial: '84' },
  { name: 'Malaysia', dial: '60' },
  { name: 'Singapore', dial: '65' },
  { name: 'Mongolia', dial: '976' },
  { name: 'United Arab Emirates', dial: '971' },
  { name: 'United States / Canada', dial: '1' },
  { name: 'United Kingdom', dial: '44' },
  { name: 'Germany', dial: '49' },
  { name: 'France', dial: '33' },
  { name: 'Switzerland', dial: '41' },
  { name: 'Italy', dial: '39' },
  { name: 'Netherlands', dial: '31' },
  { name: 'Australia', dial: '61' },
  { name: 'New Zealand', dial: '64' },
]

/** E.164 as Firebase wants it: the chosen dial code plus the digits typed. A
 * number typed or pasted with its own leading + is taken as already complete,
 * and a national trunk 0 is dropped. */
function toE164(raw: string, dial: string): string {
  const digits = raw.replace(/\D/g, '')
  if (raw.trim().startsWith('+')) return `+${digits}`
  return `+${dial}${digits.replace(/^0+/, '')}`
}

function firebaseCode(error: unknown): string | undefined {
  return (error as { code?: string })?.code
}

/**
 * Asked before a first post or prayer: sign in with Google or a phone number,
 * or continue as a guest under a display name. `onDone` runs once the viewer
 * has an identity. With `allowGuest={false}` (liking, commenting) only a real
 * sign-in is offered, since the backend accepts those from accounts alone.
 */
export function IdentityDialog({
  open,
  onOpenChange,
  onDone,
  allowGuest = true,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onDone?: () => void
  allowGuest?: boolean
}) {
  const t = useWordedT()
  const {
    signIn,
    sendPhoneCode,
    confirmPhoneCode,
    completePhoneProfile,
    cancelPendingSignIn,
    continueAsGuest,
  } = useAuth()
  const [step, setStep] = useState<Step>('choose')
  const nameInput = useRef<HTMLInputElement>(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [dial, setDial] = useState(DEFAULT_DIAL_CODE)
  const [code, setCode] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  const reset = () => {
    setStep('choose')
    setCode('')
    setConfirmation(null)
    setError(undefined)
    setBusy(false)
  }

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      // Closed half-way (e.g. at the name step): no half sign-in stays behind.
      void cancelPendingSignIn()
      reset()
    }
    onOpenChange(next)
  }

  const { eventId } = useParams<{ eventId: string }>()

  /** `method` is how the viewer got their identity, for Analytics. */
  const finish = (method: 'google' | 'phone' | 'guest') => {
    track('sign_in', { wb_event_id: eventId, method })
    reset()
    // Before closing: closing without a choice drops the pending action.
    onDone?.()
    onOpenChange(false)
  }

  const run = async (action: () => Promise<void>, onError: (error: unknown) => string | null) => {
    setBusy(true)
    setError(undefined)
    try {
      await action()
    } catch (e) {
      const message = onError(e)
      if (message) setError(message)
    } finally {
      setBusy(false)
    }
  }

  const handleGoogle = () =>
    run(
      async () => {
        await signIn()
        finish('google')
      },
      (e) => {
        const c = firebaseCode(e)
        // Closing the popup is a choice, not an error.
        if (c === 'auth/popup-closed-by-user' || c === 'auth/cancelled-popup-request') return null
        return t('identity.signInError')
      },
    )

  const handleSendCode = (event: React.FormEvent) => {
    event.preventDefault()
    void run(
      async () => {
        setConfirmation(await sendPhoneCode(toE164(phone, dial), RECAPTCHA_CONTAINER_ID))
        setStep('code')
      },
      (e) => {
        const c = firebaseCode(e)
        if (c === 'auth/invalid-phone-number' || c === 'auth/missing-phone-number') {
          return t('identity.phone.invalidNumber')
        }
        if (c === 'auth/too-many-requests' || c === 'auth/quota-exceeded') {
          return t('identity.phone.tooMany')
        }
        return t('identity.phone.sendError')
      },
    )
  }

  const handleVerify = (event: React.FormEvent) => {
    event.preventDefault()
    if (!confirmation) return
    void run(
      async () => {
        try {
          await confirmPhoneCode(confirmation, code.trim())
          finish('phone')
        } catch (e) {
          if (e instanceof NameRequiredError) {
            setStep('name')
            return
          }
          throw e
        }
      },
      (e) => {
        const c = firebaseCode(e)
        if (c === 'auth/invalid-verification-code' || c === 'auth/missing-verification-code') {
          return t('identity.phone.wrongCode')
        }
        if (c === 'auth/code-expired') return t('identity.phone.codeExpired')
        return t('identity.signInError')
      },
    )
  }

  const handleName = (event: React.FormEvent) => {
    event.preventDefault()
    void run(
      async () => {
        await completePhoneProfile(firstName, lastName)
        finish('phone')
      },
      () => t('identity.signInError'),
    )
  }

  const handleGuest = (event: React.FormEvent) => {
    event.preventDefault()
    if (!name.trim()) return
    void run(
      async () => {
        await continueAsGuest(name)
        finish('guest')
      },
      (e) => (e instanceof TooManyGuestSignupsError ? t('identity.guestTooMany') : t('identity.guestError')),
    )
  }

  const backButton = (to: Step) => (
    <button
      type="button"
      onClick={() => {
        setError(undefined)
        // A reCAPTCHA challenge closed unsolved leaves Firebase's send pending
        // for good, so `busy` would never clear and Send would stay disabled.
        // Going back is the way out of that, so it frees the buttons.
        setBusy(false)
        setStep(to)
      }}
      className="flex w-fit items-center gap-1 text-xs text-muted-foreground hover:text-[#3D3D3A]"
    >
      <ArrowLeft className="h-3.5 w-3.5" />
      {t('identity.back')}
    </button>
  )

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        // The name field has the caret on open, rather than whichever button
        // Radix would pick first. Only where a guest name is asked for.
        onOpenAutoFocus={(event) => {
          if (allowGuest && nameInput.current) {
            event.preventDefault()
            nameInput.current.focus()
          }
        }}
        // Only a tap on the dim backdrop closes it. Anything else outside the
        // box was drawn by someone else — a password manager's or autofill's
        // icon over the phone field, reCAPTCHA's layer, the keyboard's own
        // UI taking focus — and a tap meant for the field must not throw away
        // a sign-in half done. onInteractOutside covers both an outside
        // pointer-down and focus moving out (which a pointer-only guard
        // missed, so touching the phone field still closed the dialog).
        onInteractOutside={(event) => {
          const target = event.target as Element | null
          // Radix names the event 'dismissableLayer.pointerDownOutside', so the
          // comparison has to ignore case or a backdrop tap never matched.
          const onBackdrop =
            event.type.toLowerCase().includes('pointerdown') &&
            !!target?.closest?.('[data-slot="dialog-overlay"]')
          if (!onBackdrop) event.preventDefault()
        }}
      >
        <DialogHeader className="text-center">
          <DialogTitle className="text-center text-lg">
            {step !== 'choose'
              ? t('identity.phone.title')
              : allowGuest
                ? t('identity.title')
                : t('identity.signInRequiredTitle')}
          </DialogTitle>
          <DialogDescription className={step === 'choose' && allowGuest ? 'sr-only' : undefined}>
            {step === 'choose' &&
              (allowGuest ? t('identity.description') : t('identity.signInRequiredDescription'))}
            {step === 'phone' && t('identity.phone.description')}
            {step === 'code' && t('identity.phone.codeSent', { phone: toE164(phone, dial) })}
            {step === 'name' && t('identity.phone.nameDescription')}
          </DialogDescription>
        </DialogHeader>

        {step === 'choose' && (
          <>
            <div className="flex flex-col gap-2">
              <Button variant="outline" onClick={handleGoogle} disabled={busy}>
                {!busy && <GoogleMark />}
                {busy ? t('common.loading') : t('identity.signInGoogle')}
              </Button>
              <Button variant="outline" onClick={() => setStep('phone')} disabled={busy}>
                <Phone className="h-4 w-4" />
                {t('identity.signInPhone')}
              </Button>
            </div>

            {allowGuest && (
              <>
                <div className="flex items-center gap-3 text-base font-medium text-muted-foreground">
                  <span className="h-px flex-1 bg-[#ECECEC]" />
                  {t('identity.or')}
                  <span className="h-px flex-1 bg-[#ECECEC]" />
                </div>

                <form onSubmit={handleGuest} className="flex flex-col gap-2">
                  <label htmlFor="guest-name" className="sr-only">
                    {t('identity.guestNameLabel')}
                  </label>
                  <input
                    id="guest-name"
                    ref={nameInput}
                    value={name}
                    maxLength={GUEST_NAME_MAX_LENGTH}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t('identity.guestNamePlaceholder')}
                    className={inputClassName}
                  />
                  <Button type="submit" variant="outline" disabled={busy || !name.trim()}>
                    <UserRound className="h-4 w-4" />
                    {t('identity.continueAsGuest')}
                  </Button>
                </form>
              </>
            )}

            <Button
              type="button"
              variant="ghost"
              onClick={() => handleOpenChange(false)}
              disabled={busy}
            >
              {t('common.cancel')}
            </Button>
          </>
        )}

        {step === 'phone' && (
          <form onSubmit={handleSendCode} className="flex flex-col gap-2">
            {backButton('choose')}
            <label htmlFor="phone-number" className="text-sm font-medium text-[#3D3D3A]">
              {t('identity.phone.numberLabel')}
            </label>
            <div className="flex gap-2">
              <select
                aria-label={t('identity.phone.countryLabel')}
                value={dial}
                onChange={(e) => setDial(e.target.value)}
                className={`${inputBaseClassName} w-28 shrink-0 px-2`}
              >
                {COUNTRIES.map((c) => (
                  <option key={c.name} value={c.dial}>
                    {c.name} +{c.dial}
                  </option>
                ))}
              </select>
              <input
                id="phone-number"
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="98765 43210"
                className={`${inputBaseClassName} min-w-0 flex-1 w-0`}
              />
            </div>
            <p className="text-xs text-muted-foreground">{t('identity.phone.numberHint')}</p>
            <Button type="submit" disabled={busy || phone.replace(/\D/g, '').length < 6}>
              {busy ? t('common.loading') : t('identity.phone.sendCode')}
            </Button>
          </form>
        )}

        {step === 'code' && (
          <form onSubmit={handleVerify} className="flex flex-col gap-2">
            {backButton('phone')}
            <label htmlFor="phone-code" className="text-sm font-medium text-[#3D3D3A]">
              {t('identity.phone.codeLabel')}
            </label>
            <input
              id="phone-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              // No maxLength: an autofilled or pasted "123 456" would be cut to
              // five digits before the spaces are stripped, leaving Verify disabled.
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="123456"
              className={`${inputClassName} tracking-[0.3em]`}
            />
            <Button type="submit" disabled={busy || code.length !== 6}>
              {busy ? t('common.loading') : t('identity.phone.verify')}
            </Button>
          </form>
        )}

        {step === 'name' && (
          <form onSubmit={handleName} className="flex flex-col gap-2">
            <label htmlFor="first-name" className="text-sm font-medium text-[#3D3D3A]">
              {t('identity.phone.firstName')}
            </label>
            <input
              id="first-name"
              autoComplete="given-name"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className={inputClassName}
            />
            <label htmlFor="last-name" className="text-sm font-medium text-[#3D3D3A]">
              {t('identity.phone.lastName')}
            </label>
            <input
              id="last-name"
              autoComplete="family-name"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className={inputClassName}
            />
            <Button type="submit" disabled={busy || !firstName.trim() || !lastName.trim()}>
              {busy ? t('common.loading') : t('identity.phone.finish')}
            </Button>
          </form>
        )}

        {/* Firebase's invisible reCAPTCHA renders here for phone sign-in. */}
        <div id={RECAPTCHA_CONTAINER_ID} />

        {error && <p className="text-sm text-destructive">{error}</p>}
      </DialogContent>
    </Dialog>
  )
}

export default IdentityDialog
