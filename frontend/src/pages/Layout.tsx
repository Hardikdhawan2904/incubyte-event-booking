import { NavLink, Outlet } from 'react-router'
import { AccountMenu } from '../components/AccountMenu'
import { useAuth } from '../auth'

const link = ({ isActive }: { isActive: boolean }) =>
  `whitespace-nowrap font-mono text-[12px] tracking-wider uppercase max-[360px]:tracking-tight sm:text-[13px] sm:tracking-widest underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-signal ${
    isActive ? 'underline decoration-signal decoration-2' : ''
  }`

export function Layout() {
  const { token, user } = useAuth()

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-ink">
        <div className="mx-auto flex max-w-6xl items-center gap-x-3 px-4 py-3 max-[360px]:gap-x-2 sm:gap-x-6 sm:px-6 sm:py-4">
          <NavLink to="/" className="mr-auto font-display text-xl font-extrabold sm:text-2xl tracking-tight uppercase [font-stretch:75%]">
            Box<span className="text-signal">office</span>
          </NavLink>
          {token && (
            <nav className="flex items-center gap-x-3 max-[360px]:gap-x-1.5 sm:gap-x-6">
              <NavLink to="/" end className={link}>
                What's on
              </NavLink>
              <NavLink to="/tickets" className={link}>
                {/* Shorter labels on phones keep the header on one row. */}
                <span className="max-sm:hidden">Your </span>tickets
              </NavLink>
              {user?.is_admin && (
                <NavLink to="/admin" className={link}>
                  <span className="max-sm:hidden">Box office</span>
                  <span className="sm:hidden">Admin</span>
                </NavLink>
              )}
              <AccountMenu />
            </nav>
          )}
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-10">
        <Outlet />
      </main>
      <footer className="mx-auto w-full max-w-6xl px-4 pb-6 font-mono text-[12px] text-ink/60 sm:px-6">
        Built by Hardik Dhawan ·{' '}
        <a
          href="https://github.com/Hardikdhawan2904/incubyte-event-booking"
          className="underline underline-offset-4 hover:text-ink focus-visible:outline-2 focus-visible:outline-signal"
        >
          GitHub
        </a>
      </footer>
    </div>
  )
}
