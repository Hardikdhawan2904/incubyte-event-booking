import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useAuth } from '../auth'
import { safeNext } from '../safeNext'

type Props = { mode: 'login' | 'register' }

export function AuthPage({ mode }: Props) {
  const { logIn, register } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  const isLogin = mode === 'login'
  const otherMode = isLogin ? '/register' : '/login'
  const keepNext = params.get('next') ? `?next=${encodeURIComponent(next)}` : ''

  async function submit(e: FormEvent) {
    e.preventDefault()
    setSending(true)
    setError(null)
    try {
      await (isLogin ? logIn : register)(email, password)
      navigate(next, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
      setSending(false)
    }
  }

  const field =
    'w-full rounded-sm border border-ink bg-stock px-4 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal'

  return (
    <div className="mx-auto max-w-sm">
      <h1 className="font-display text-[40px] leading-none font-extrabold tracking-tight uppercase [font-stretch:75%]">
        {isLogin ? 'Log in' : 'Create an account'}
      </h1>
      <p className="mt-2 text-ink/70">
        {isLogin ? 'Your tickets are waiting.' : 'Takes a minute. You only need an email.'}
      </p>

      <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
        <label className="flex flex-col gap-1">
          <span className="font-mono text-[13px] tracking-widest uppercase">Email</span>
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-mono text-[13px] tracking-widest uppercase">Password</span>
          <input
            type="password"
            required
            minLength={isLogin ? undefined : 8}
            autoComplete={isLogin ? 'current-password' : 'new-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={field}
          />
          {!isLogin && <span className="text-[13px] text-ink/60">At least 8 characters.</span>}
        </label>

        {error && (
          <p role="alert" className="font-mono text-[13px] text-signal">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={sending}
          className="rounded-full bg-ink px-6 py-2 text-[13px] font-semibold tracking-wider text-paper uppercase hover:bg-signal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal disabled:opacity-60"
        >
          {isLogin ? 'Log in' : 'Create account'}
        </button>
      </form>

      <p className="mt-6 text-ink/70">
        {isLogin ? 'New here? ' : 'Already have an account? '}
        <Link to={otherMode + keepNext} className="underline underline-offset-4 hover:text-signal">
          {isLogin ? 'Create an account' : 'Log in'}
        </Link>
      </p>
    </div>
  )
}
