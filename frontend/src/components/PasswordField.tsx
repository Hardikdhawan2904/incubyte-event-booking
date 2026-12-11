import { useId, useState } from 'react'
import { PASSWORD_RULES } from '../passwordRules'

type Props = {
  label: string
  value: string
  onChange: (value: string) => void
  autoComplete: 'current-password' | 'new-password'
  showRules?: boolean
}

export const fieldClass =
  'w-full rounded-sm border border-ink bg-stock px-4 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal'

export function PasswordField({ label, value, onChange, autoComplete, showRules = false }: Props) {
  const id = useId()
  const [visible, setVisible] = useState(false)

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-mono text-[13px] tracking-widest uppercase">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          required
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`${fieldClass} pr-12`}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-ink/60 hover:text-ink focus-visible:outline-2 focus-visible:outline-signal"
        >
          <EyeIcon crossed={visible} />
        </button>
      </div>
      {showRules && (
        <ul aria-label="Password rules" className="mt-1 grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-[12px]">
          {PASSWORD_RULES.map((rule) => {
            const met = rule.met(value)
            return (
              <li key={rule.label} data-met={met} className={met ? 'text-ink' : 'text-ink/50'}>
                <span aria-hidden className={met ? 'text-sports' : ''}>{met ? '✓' : '○'}</span> {rule.label}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function EyeIcon({ crossed }: { crossed: boolean }) {
  return (
    <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
      {crossed && <path d="M4 4l16 16" />}
    </svg>
  )
}
