import { NavLink, Outlet } from 'react-router'
import { useAuth } from '../auth'

const link = ({ isActive }: { isActive: boolean }) =>
  `font-mono text-[13px] tracking-widest uppercase underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-signal ${
    isActive ? 'underline decoration-signal decoration-2' : ''
  }`

export function Layout() {
  const { token, user, logOut } = useAuth()

  return (
    <div className="min-h-screen">
      <header className="border-b border-ink">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-4 sm:px-6">
          <NavLink to="/" className="mr-auto font-display text-2xl font-extrabold tracking-tight uppercase [font-stretch:75%]">
            Box<span className="text-signal">office</span>
          </NavLink>
          {token && (
            <nav className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <NavLink to="/" end className={link}>
                What's on
              </NavLink>
              <NavLink to="/tickets" className={link}>
                Your tickets
              </NavLink>
              {user?.is_admin && (
                <NavLink to="/admin" className={link}>
                  Box office
                </NavLink>
              )}
              <button type="button" onClick={logOut} className={link({ isActive: false })}>
                Log out
              </button>
            </nav>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
        <Outlet />
      </main>
    </div>
  )
}
