import { useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'
import { Check, ChevronDown, Info, Settings2 } from 'lucide-react'
import { BottomSheet } from '@/components/ui/atom/bottom-sheet'
import { APP_LANGUAGES } from '@/i18n'
import { nativeLanguageName } from '@/i18n/language-names'
import { transliterationLabel } from '@/lib/transliteration-label'
import { transliterationKey } from '@/lib/transliterations'
import { useTransliterations } from '@/lib/use-transliterations'
import { cn } from '@/lib/utils'
import { AnjaliIcon } from '../AnjaliIcon'
import { ShareFatIcon } from '../ShareFatIcon'
import { useWordedT } from '../request-wording'
import ContentsList from './ContentsList'
import FullText from './FullText'
import LiveSettings from './LiveSettings'
import Marquee from './Marquee'
import { shortTitle } from './short-title'
import { NO_TRANSLATION, recitedSegment, spelledVerses } from './liturgy'
import type { Spelling } from './spelling'
import {
  ORIGINAL,
  TRANSLATION_PARAM,
  TRANSLITERATION_PARAM,
  scriptName,
  spellingChoices,
  spellingFromParam,
  transliterationFromParam,
  transliterationParam,
} from './language-params'
import type { VerseStyle } from './VerseText'
import { TEXT_SIZES, themeStyle, useReadingPrefs } from './reading-prefs'
import { useContents } from './use-contents'
import { useLiturgy } from './use-liturgy'
import { useLiveRoom } from './use-live-room'
import { useWakeLock } from './use-wake-lock'

const glassButton =
  'flex h-12 items-center justify-center gap-2 rounded-full bg-[var(--lt-glass)] text-[15px] font-semibold ring-1 ring-[var(--lt-rim)] backdrop-blur-xl transition hover:bg-[var(--lt-glass-hover)] active:scale-[.97]'

const roundButton =
  'flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--lt-glass)] ring-1 ring-[var(--lt-rim)] backdrop-blur-xl hover:bg-[var(--lt-glass-hover)]'

/**
 * The text being recited, for someone in the hall, shown as a music app
 * shows a song's lyrics: the whole text scrolling with the room over the
 * space's logo seen through frosted glass, the verse being recited bright.
 *
 * The reading language is the page's language too: it says how the text is
 * spelled out (see `spellingFor`), unless the library has transliterations
 * of the text. Then those alone are offered, picked on their own, and the
 * language is a choice of its own. The translation is picked on its own too.
 * All are in the settings, with the theme (dark, or light), the text size and
 * the way back to the stream (online or in person).
 *
 * Mounted only while it is watched, since it counts its reader into the room.
 */
export default function LiveTextView({
  eventId,
  spaceName,
  spaceLogo,
  language,
  onLanguageChange,
  switcher,
  onRequest,
  onShare,
  shared,
  onOpenDetails,
  container,
}: {
  eventId: string
  spaceName: string
  spaceLogo: string | null
  /** The page's language, which the text is read in. */
  language: string
  onLanguageChange: (language: string) => void
  /** The choice between online and in person, shown in the settings. */
  switcher: ReactNode
  /** Opens the prayer requests, or their composer where they are on the page. */
  onRequest: () => void
  onShare: () => void
  /** The link was just copied, so Share says so for a moment. */
  shared: boolean
  onOpenDetails: () => void
  /** Where the settings drawer is drawn: the app's shell. */
  container: HTMLElement | null
}) {
  const { t } = useTranslation()
  // Prayers or paritta, by the space's tradition.
  const wordedT = useWordedT()
  useWakeLock()
  const room = useLiveRoom(eventId)
  const [prefs, changePrefs] = useReadingPrefs()
  // A link's picks win over the ones kept on this device; a pick made here
  // goes into the link, so it can be shared as it is read.
  const [params, setParams] = useSearchParams()
  const setParam = (name: string, value: string) =>
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        next.set(name, value)
        return next
      },
      { replace: true },
    )
  const translationPick = params.get(TRANSLATION_PARAM) ?? prefs.translation
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [contentsOpen, setContentsOpen] = useState(false)
  const [jump, setJump] = useState<{ verse: number } | null>(null)
  // The library names languages without their script ("zh", not "zh-hans").
  const reader = language.split('-')[0]
  const {
    liturgy,
    verses,
    verse,
    translationLanguages,
    translationLanguage,
    loading,
    failed,
    retry,
    read,
    open,
    order,
    verseBySegmentId,
    textId,
  } = useLiturgy(eventId, reader, room.position, translationPick)

  const contents = useContents(liturgy, verseBySegmentId, verse, reader)
  const textLanguage = liturgy?.language ?? reader

  // The library's transliterations of the text, by its recited segments.
  const passage = useMemo(
    () => ({
      textId: liturgy?.text_id ?? null,
      segmentIds:
        liturgy?.segments.flatMap((row) => recitedSegment(row, liturgy.language)?.id ?? []) ??
        null,
    }),
    [liturgy],
  )
  const library = useTransliterations([passage])
  const fromLibrary = library.options.length > 0
  const transliterationChoice =
    transliterationFromParam(params.get(TRANSLITERATION_PARAM), library.options) ??
    library.automatic ??
    ORIGINAL
  const transliteration = fromLibrary ? library.find(passage, transliterationChoice) : null
  const shownVerses = useMemo(
    () =>
      liturgy && transliteration
        ? spelledVerses(liturgy, verses, transliteration.segments)
        : verses,
    [liturgy, verses, transliteration],
  )

  // With the library's transliterations, the app spells nothing out itself.
  // Without them, it spells the text as the reader picks, else as their
  // page language reads it.
  const spellingChoice = spellingFromParam(params.get(TRANSLITERATION_PARAM), textLanguage, language)
  const spelling = useMemo<Spelling>(
    () =>
      fromLibrary
        ? { kind: 'original' }
        : (spellingChoices(textLanguage).find(({ value }) => value === spellingChoice)?.spelling ??
          { kind: 'original' }),
    [fromLibrary, textLanguage, spellingChoice],
  )
  // One object while nothing in it changes, so verses are not drawn again.
  const style = useMemo<VerseStyle>(
    () => ({
      language: transliteration ? (transliteration.phonetics_for ?? '') : textLanguage,
      spelling,
      translationLanguage,
    }),
    [transliteration, textLanguage, spelling, translationLanguage],
  )

  const message = (() => {
    if (failed) return t('eventView.liveText.loadFailed')
    if (shownVerses.length > 0) return null
    if (room.status === 'refused') return t('eventView.liveText.unavailable')
    if (loading) return t('eventView.liveText.loading')
    if (liturgy) return t('eventView.liveText.empty')
    if (room.ended) return t('eventView.liveText.ended')
    return t('eventView.liveText.waiting')
  })()

  /** Said over a text that stays up. */
  const notice = (() => {
    if (message) return null
    if (room.status === 'refused') return t('eventView.liveText.unavailable')
    if (room.status === 'reconnecting') return t('eventView.liveText.reconnecting')
    if (room.ended) return t('eventView.liveText.ended')
    if (verse === null) return t('eventView.liveText.waiting')
    return null
  })()

  const onAir = room.status === 'connected' && verse !== null
  const round = room.position?.round

  const languageOptions = APP_LANGUAGES.map(({ code }) => ({
    value: code,
    label: nativeLanguageName(code),
  }))
  const transliterationOptions = fromLibrary
    ? [
        { value: ORIGINAL, label: t('transliteration.original') },
        ...library.options.map((option) => ({
          value: transliterationKey(option),
          label: transliterationLabel(option, library.options, t),
        })),
      ]
    : spellingChoices(textLanguage).map(({ value }) => ({
        value,
        label: value === ORIGINAL ? t('transliteration.original') : scriptName(value, language),
      }))
  const translationOptions = [
    { value: NO_TRANSLATION, label: t('eventView.liveText.noTranslation') },
    ...translationLanguages.map((code) => ({ value: code, label: nativeLanguageName(code) })),
  ]

  return (
    <section
      style={themeStyle(prefs.theme)}
      className="relative isolate flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--lt-stage)] text-[var(--lt-fg)] transition-colors duration-500 lg:rounded-xl"
    >
      {/* The space's logo behind the text: its colours washed over the
          whole, the logo itself under frosted glass. */}
      <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
        {spaceLogo && (
          <>
            <img
              src={spaceLogo}
              alt=""
              className="absolute inset-0 size-full scale-150 object-cover opacity-80 blur-3xl saturate-150"
            />
            <img
              src={spaceLogo}
              alt=""
              className="absolute left-1/2 top-[55%] w-[80%] max-w-[460px] -translate-x-1/2 -translate-y-1/2 object-contain opacity-35"
            />
          </>
        )}
        <div className="absolute inset-0 bg-[var(--lt-veil)] backdrop-blur-md transition-colors duration-500" />
      </div>

      <header className="flex shrink-0 flex-col gap-3 px-4 pb-3 pt-3">
        <div className="flex items-center gap-3">
          <div className="size-12 shrink-0 overflow-hidden rounded-lg bg-white/90 shadow-md">
            {spaceLogo && <img src={spaceLogo} alt="" className="size-full object-contain p-1" />}
          </div>
          {/* The space and the text being read; the contents open from here. */}
          <button
            type="button"
            onClick={() => setContentsOpen(true)}
            aria-haspopup="dialog"
            className="min-w-0 flex-1 text-left"
          >
            <span className="flex min-w-0 items-center gap-1 text-[17px] font-semibold leading-snug">
              <Marquee text={spaceName} className="min-w-0" />
              <ChevronDown className="size-4 shrink-0 opacity-70" aria-hidden="true" />
            </span>
            <span className="flex min-w-0 items-center gap-1.5 text-[13px] opacity-70">
              <span
                aria-hidden="true"
                className={cn(
                  'size-2 shrink-0 rounded-full',
                  onAir ? 'animate-pulse bg-[#5ccf96] motion-reduce:animate-none' : 'bg-current opacity-50',
                )}
              />
              {onAir && <span className="shrink-0">{t('eventView.liveText.live')}</span>}
              {liturgy?.title && (
                <span className="min-w-0 truncate">
                  {onAir && <span aria-hidden="true">· </span>}
                  {shortTitle(liturgy.title)}
                </span>
              )}
            </span>
          </button>
          <button
            type="button"
            onClick={onOpenDetails}
            aria-label={t('eventView.detail')}
            className={roundButton}
          >
            <Info className="size-5" />
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label={t('eventView.liveText.settings')}
            className={roundButton}
          >
            <Settings2 className="size-5" />
          </button>
        </div>

        {(notice || round != null) && (
          <p role="status" className="text-center text-[13px] opacity-75">
            {notice ?? t('eventView.liveText.round', { round })}
          </p>
        )}
      </header>

      <div className="relative min-h-0 flex-1">
        {message ? (
          <div className="flex h-full flex-col items-center justify-center gap-5 px-8 pb-28 text-center">
            <p className="max-w-sm text-[17px] font-medium opacity-85">{message}</p>
            {(failed || read) && (
              <button
                type="button"
                onClick={failed ? retry : read}
                className={cn(glassButton, 'px-6')}
              >
                {failed ? t('eventView.liveText.retry') : wordedT('eventView.liveText.read')}
              </button>
            )}
          </div>
        ) : (
          <FullText
            textKey={liturgy?.text_id ?? ''}
            verses={shownVerses}
            current={verse}
            style={style}
            scale={TEXT_SIZES[prefs.textSize]}
            jump={jump}
          />
        )}
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center gap-3 px-4 pb-4 pt-10">
        <button
          type="button"
          onClick={onRequest}
          className={cn(glassButton, 'pointer-events-auto min-w-0 px-5')}
        >
          <AnjaliIcon className="size-5 shrink-0" />
          <span className="truncate">{wordedT('eventView.liveText.requests')}</span>
        </button>
        <button
          type="button"
          onClick={onShare}
          className={cn(glassButton, 'pointer-events-auto shrink-0 px-5')}
        >
          {shared ? (
            <Check className="size-5" aria-hidden="true" />
          ) : (
            <ShareFatIcon className="size-5" />
          )}
          {shared ? t('eventView.linkCopied') : t('eventView.share')}
        </button>
      </div>

      <BottomSheet
        open={contentsOpen}
        onOpenChange={setContentsOpen}
        title={t('eventView.liveText.contents')}
        container={container}
        className="max-h-[85%]"
      >
        <ContentsList
          texts={order}
          currentText={textId ?? room.position?.textId ?? null}
          onOpenText={
            open
              ? (textId) => {
                  setContentsOpen(false)
                  open(textId)
                }
              : undefined
          }
          sections={contents.sections}
          currentSection={contents.current}
          onOpenSection={(target) => {
            setContentsOpen(false)
            setJump({ verse: target })
          }}
        />
      </BottomSheet>

      <BottomSheet
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        title={t('eventView.liveText.settings')}
        container={container}
      >
        <LiveSettings
          switcher={switcher}
          theme={prefs.theme}
          onThemeChange={(theme) => changePrefs({ theme })}
          textSize={prefs.textSize}
          onTextSizeChange={(textSize) => changePrefs({ textSize })}
          language={language}
          languages={languageOptions}
          onLanguageChange={onLanguageChange}
          transliteration={fromLibrary ? transliterationChoice : spellingChoice}
          transliterations={transliterationOptions}
          onTransliterationChange={(value) =>
            setParam(
              TRANSLITERATION_PARAM,
              fromLibrary ? transliterationParam(value, library.options) : value,
            )
          }
          translation={translationLanguage ?? NO_TRANSLATION}
          translations={translationOptions}
          onTranslationChange={(translation) => {
            changePrefs({ translation })
            setParam(TRANSLATION_PARAM, translation)
          }}
        />
      </BottomSheet>
    </section>
  )
}
