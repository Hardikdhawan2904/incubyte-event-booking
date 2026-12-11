import { useEffect, type ReactNode } from 'react'

type Props = { children: ReactNode; onDismiss: () => void }

/** Shaped like a torn-off ticket stub; drops in with a small tilt (none if reduced motion). */
export function Toast({ children, onDismiss }: Props) {
  useEffect(() => {
    const timer = window.setTimeout(onDismiss, 8000)
    return () => window.clearTimeout(timer)
  }, [onDismiss])

  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-4 z-30 mx-auto flex max-w-md items-start gap-4 rounded-sm border border-ink border-t-2 border-t-ink border-dashed bg-stock p-4 animate-[tear_300ms_ease-out] motion-reduce:animate-none sm:inset-x-auto sm:right-6"
    >
      <div className="flex-1">{children}</div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss"
        className="font-mono text-[13px] leading-none hover:text-signal focus-visible:outline-2 focus-visible:outline-signal"
      >
        ✕
      </button>
    </div>
  )
}
