import { useState } from "react"

import { SCRIPTS } from "pali_script_convertor"

import { SubtaskContent } from "./subtask/SubtaskContent"

import type { Subtask, Task } from "@/types/plan"

import {

    AccordionContent,

    AccordionItem,

    AccordionTrigger,

} from "@/components/ui/atom/accordion"

import TransliterationSelect from "@/components/ui/molecules/TransliterationSelect"

import { SCRIPT_LABELS } from "@/lib/constant"

import type { Passage } from "@/lib/use-transliterations"

import { useTransliterations } from "@/lib/use-transliterations"

import { useTranslation } from "react-i18next"

import { AudioPlayButton } from "./AudioPlayButton"
import { track } from "@/lib/track"



interface TaskSectionProps {

    task: Task

    index?: number

    audioURL: string | null

}



function isPaliTask(title: string): boolean {

    return title.toLowerCase().includes("chanting in pali")

}



/** The choice of a text as it was written. */

const ORIGINAL = "original"



const passageOf = (subtask: Subtask): Passage => ({

    textId: subtask.content_type === "SOURCE_REFERENCE" ? subtask.source_text_id : null,

    segmentIds: subtask.segment_ids,

})



export function TaskSection({ task, index, audioURL }: TaskSectionProps) {

    const sortedSubtasks = [...task.subtasks].sort(

        (a, b) => a.display_order - b.display_order

    )

    const { t } = useTranslation()

    const isPali = isPaliTask(task.title)

    const { options, automatic, find } = useTransliterations(sortedSubtasks.map(passageOf))

    const showScriptDropdown = isPali || options.length > 0

    const [picked, setPicked] = useState<string | null>(null)

    const script = picked ?? automatic ?? (isPali ? SCRIPTS.RO : ORIGINAL)

    const targetScript = script in SCRIPT_LABELS ? script : null

    const startMs = task.start_ms ?? null

    const endMs = task.end_ms ?? null
    const subtasksWithAudio = task?.subtasks[0]?.audio_url;
    const subtasksEndMs = task?.subtasks[0]?.duration

    const showTaskAudio = subtasksWithAudio || (audioURL != null && startMs != null && endMs != null)
    const start_ms = subtasksWithAudio ? 0 : startMs;
    const end_ms = subtasksWithAudio ? Number(subtasksEndMs) : endMs;
    return (

        <AccordionItem value={task.id} className="border-0">

            <AccordionTrigger className="w-full p-0 hover:no-underline">

                <section className="flex items-baseline gap-3">

                    {typeof index === "number" && (

                        <span className="font-serif text-sm tabular-nums text-[#9a9a9a]">

                            {String(index).padStart(1, "0")}

                        </span>

                    )}

                    <h2 className="flex items-center gap-2 text-xl tracking-[-0.01em] text-[#3D3D3A]">

                        {task.title}

                    </h2>

                </section>

            </AccordionTrigger>

            <AccordionContent className="mt-4 space-y-2 border-l border-[#ECECEC] pl-5 sm:pl-6">
                <div className="flex justify-between items-center gap-2 p-2">
                {showTaskAudio && (
                    <AudioPlayButton 
                        showText={true} 
                        className="w-max px-2 gap-2" 
                        src={subtasksWithAudio || audioURL || undefined} 
                        startMs={start_ms ?? undefined} 
                        endMs={end_ms ?? undefined} 
                        stopPropagation 
                    />
                )}
                {showScriptDropdown && (



                        <TransliterationSelect

                            own={isPali ? SCRIPT_LABELS : { [ORIGINAL]: t("transliteration.original") }}

                            options={options}

                            value={script}

                            onChange={(next) => {
                                setPicked(next)
                                track("pali_script_changed", { script: next })
                            }}

                        />

                        
                    )}
                    </div>

                {sortedSubtasks.map((subtask) => (

                    <SubtaskContent

                        key={subtask.id}

                        subtask={subtask}

                        targetScript={targetScript}

                        transliteration={find(passageOf(subtask), script)}

                    />

                ))}

            </AccordionContent>

        </AccordionItem>

    )

}

