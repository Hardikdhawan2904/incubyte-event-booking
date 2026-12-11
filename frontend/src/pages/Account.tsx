import { useState, type FormEvent } from 'react'
import { api } from '../api'
import { useAuth } from '../auth'
import { PasswordField } from '../components/PasswordField'
import { passwordProblem } from '../passwordRules'

export function Account() {
  const { user } = useAuth()

  return (
    <div className="mx-auto flex max-w-sm flex-col gap-8">
      <h1 className="font-display text-[40px] leading-none font-extrabold tracking-tight uppercase [font-stretch:75%]">Account</h1>
      <dl className="grid grid-cols-[6rem_1fr] gap-y-2 border-y border-dashed border-ink py-4">
        <dt className="font-mono text-[13px] tracking-widest text-ink/60 uppercase">Email</dt>
        <dd className="truncate">{user?.email}</dd>
        <dt className="font-mono text-[13px] tracking-widest text-ink/60 uppercase">Role</dt>
        <dd>{user ? (user.is_admin ? 'Admin' : 'Member') : ''}</dd>
      </dl>
      <ChangePassword />
    </div>
  )
}

function ChangePassword() {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [sending, setSending] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setDone(false)
    const problem = passwordProblem(next, confirm)
    if (problem) return setError(problem)
    setSending(true)
    setError(null)
    try {
      await api('/api/auth/change-password', { method: 'POST', body: { current_password: current, new_password: next } })
      setCurrent('')
      setNext('')
      setConfirm('')
      setDone(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
    } finally {
      setSending(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <h2 className="font-display text-2xl font-bold">Change password</h2>
      <PasswordField label="Current password" value={current} onChange={setCurrent} autoComplete="current-password" />
      <PasswordField label="New password" value={next} onChange={setNext} autoComplete="new-password" showRules />
      <PasswordField label="Confirm new password" value={confirm} onChange={setConfirm} autoComplete="new-password" />
      {error && (
        <p role="alert" className="font-mono text-[13px] text-signal">
          {error}
        </p>
      )}
      {done && (
        <p role="status" className="font-mono text-[13px]">
          Password changed.
        </p>
      )}
      <button
        type="submit"
        disabled={sending}
        className="rounded-full bg-ink px-6 py-2 text-[13px] font-semibold tracking-wider text-paper uppercase hover:bg-signal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal disabled:opacity-60"
      >
        Change password
      </button>
    </form>
  )
}
