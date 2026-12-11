import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '../auth'

export function RequireLogin() {
  const { token } = useAuth()
  const { pathname, search } = useLocation()
  if (!token) return <Navigate to={`/login?next=${encodeURIComponent(pathname + search)}`} replace />
  return <Outlet />
}

export function RequireAdmin() {
  const { user } = useAuth()
  if (!user) return null // still finding out who this is
  return user.is_admin ? <Outlet /> : <Navigate to="/" replace />
}
