import type { AxiosError } from "axios"
import { useTranslation } from "react-i18next"
import { dayLockFromError } from "@/lib/day-lock"
import { LockedDayState } from "./LockedDay"

/**
 * What the API put in `detail`, as a line of text.
 *
 * `PlanError` declares `detail` to be a string, and for our own errors it is.
 * FastAPI's own validation failures are not ours: a 422 answers with an
 * array of `{type, loc, msg, input, ctx}` objects. Rendered straight into
 * JSX that array is an object child, which React refuses — and because
 * nothing here catches it, the throw took down the whole app and left a
 * blank page, on any route that shows this component, for any request that
 * came back 422.
 *
 * So the shape is checked rather than trusted, and anything this cannot read
 * is dropped in favour of the error's own message.
 */
function detailText(detail: unknown): string | undefined {
    if (typeof detail === "string") return detail.trim() || undefined
    const message = (value: unknown): string | undefined => {
        if (typeof value === "string") return value
        if (value && typeof value === "object") {
            const { msg, message: m } = value as { msg?: unknown; message?: unknown }
            if (typeof msg === "string") return msg
            if (typeof m === "string") return m
        }
        return undefined
    }
    if (Array.isArray(detail)) {
        const lines = detail.map(message).filter(Boolean)
        return lines.length ? lines.join(". ") : undefined
    }
    return message(detail)
}

export function ErrorState({ error }: { error: Error }) {
    const { t } = useTranslation()
    const lock = dayLockFromError(error)
    if (lock) return <LockedDayState lock={lock} />
    const axiosError = error as AxiosError<{ detail?: unknown }>
    const detail = detailText(axiosError.response?.data?.detail)
    const is404 = axiosError.response?.status === 404

    return (
        <div className="flex flex-col items-center w-full justify-center text-center">
            <span className="text-[10px] uppercase tracking-[0.18em] text-[#9a9a9a]">
                {is404 ? t("error.notFound") : t("common.error")}
            </span>
            <h2 className="font-serif text-2xl tracking-[-0.02em] text-[#1a1a1a]">
                {is404 ? t("error.noContent") : t("error.somethingWrong")}
            </h2>
            <p className="max-w-sm text-sm leading-relaxed text-[#707070]">
                {detail ?? error.message}
            </p>
        </div>
    )
}
