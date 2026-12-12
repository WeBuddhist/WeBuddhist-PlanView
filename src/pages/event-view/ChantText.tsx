import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import TransliterationSelect from '@/components/ui/molecules/TransliterationSelect'
import { useTransliterations } from '@/lib/use-transliterations'
import { useWordedT } from './request-wording'
import { fetchEditionSegments } from '@/services/library/lines'

/** The choice of a text as it was written. */
const ORIGINAL = 'original'

/**
 * Chant-along text (sample.md 12), as the words on the page.
 *
 * The mock picks out the line being chanted and greys the rest, but nothing
 * in the data says when a line is sung: the collection's audio carries only
 * a total `duration_ms`, and the library's segments carry character offsets,
 * not times. Guessing from the elapsed fraction looked right and drifted,
 * which is worse than not guessing — it points at the wrong line to someone
 * reading along. So every line is set the same until real timings exist, and
 * the reader keeps their own place.
 */
function ChantText({ editionId }: { editionId: string }) {
  const t = useWordedT()

  const { data, isLoading, isError } = useQuery({
    queryKey: ['editionSegments', editionId],
    queryFn: () => fetchEditionSegments(editionId),
    staleTime: 60 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
  })

  const passage = {
    textId: editionId,
    segmentIds: data?.map((segment) => segment.id) ?? null,
  }
  const { options, automatic, find } = useTransliterations([passage])
  const [picked, setPicked] = useState<string | null>(null)
  const choice = picked ?? automatic ?? ORIGINAL
  const transliteration = find(passage, choice)

  // A segment it does not have is left as it was written.
  const lines = (data ?? []).flatMap((segment) => {
    const spelled = transliteration?.segments[segment.id]
    return spelled?.length ? spelled : segment.lines
  })

  if (isLoading) {
    return (
      <p className="py-10 text-center text-sm text-[#6b6560]">{t('common.loading')}</p>
    )
  }
  if (isError || lines.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-[#6b6560]">
        {t('chant.textUnavailable')}
      </p>
    )
  }

  return (
    <>
      {options.length > 0 && (
        <div className="flex justify-end pt-2">
          <TransliterationSelect
            own={{ [ORIGINAL]: t('transliteration.original') }}
            options={options}
            value={choice}
            onChange={setPicked}
          />
        </div>
      )}
      <ol className="flex flex-col gap-4 py-6">
        {lines.map((line, index) => (
          <li
            key={index}
            className="text-center text-lg leading-relaxed text-[#222222]"
          >
            {line}
          </li>
        ))}
      </ol>
    </>
  )
}

export default ChantText
