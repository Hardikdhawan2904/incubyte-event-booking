import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth'

const item =
  'block w-full px-4 py-2 text-left font-mono text-[13px] tracking-widest uppercase hover:bg-ink/10 focus-visible:outline-2 focus-visible:outline-signal'

export function AccountMenu() {
  const { user, logOut } = useAuth()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)

  // Close on a click outside or Escape.
  useEffect(() => {
    if (!open) return
    const onPointer = (e: MouseEvent) => root.current?.contains(e.target as Node) || setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-9 w-9 items-center justify-center rounded-full bg-ink font-mono text-[13px] font-semibold text-paper uppercase hover:bg-signal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
      >
        {user?.email[0] ?? '·'}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-20 mt-2 w-64 rounded-sm border border-ink bg-stock py-2 shadow-[4px_4px_0_var(--color-ink)]">
          <div className="border-b border-dashed border-ink px-4 pb-2">
            <p className="truncate font-semibold">{user?.email}</p>
            {user?.is_admin && <p className="font-mono text-[12px] tracking-widest text-signal uppercase">Admin</p>}
          </div>
          <Link role="menuitem" to="/account" onClick={() => setOpen(false)} className={`${item} mt-2`}>
            Account settings
          </Link>
          <button role="menuitem" type="button" onClick={logOut} className={item}>
            Log out
          </button>
        </div>
      )}
    </div>
  )
}
