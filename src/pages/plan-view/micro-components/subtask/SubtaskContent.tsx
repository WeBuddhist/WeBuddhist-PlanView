import type { Subtask } from '@/types/plan'
import type { Transliteration } from '@/lib/transliterations'
import { SourceReferenceContent } from './SourceReference-Content'
import { TextContent } from './Text-Content'
import ImageContent from './Image-Content'
import VideoContent from './Video-Content'

interface SubtaskContentProps {
    subtask: Subtask
    targetScript?: any
    transliteration?: Transliteration | null
}

export function SubtaskContent({ subtask, targetScript = null, transliteration = null }: SubtaskContentProps) {
    switch (subtask.content_type) {
        case "TEXT":
            return <TextContent content={subtask.content} />

        case "IMAGE":
            return <ImageContent content={subtask.image_url ?? subtask.content} />

        case "VIDEO":
            return <VideoContent content={subtask.content} />

        case "SOURCE_REFERENCE":
            return (
                <SourceReferenceContent
                    content={subtask.content}
                    targetScript={targetScript}
                    segmentIds={subtask.segment_ids}
                    transliteration={transliteration}
                />
            )

        default:
            return (
                <div className="text-sm text-[#9a9a9a]">{subtask.content}</div>
            )
    }
}
