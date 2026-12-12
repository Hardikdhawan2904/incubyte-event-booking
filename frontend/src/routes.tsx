import type { RouteObject } from 'react-router'
import { Account } from './pages/Account'
import { AuthPage } from './pages/AuthPage'
import { BoxOfficeAdmin } from './pages/BoxOfficeAdmin'
import { CheckIn } from './pages/CheckIn'
import { RequireAdmin, RequireLogin } from './pages/guards'
import { Layout } from './pages/Layout'
import { WhatsOn } from './pages/WhatsOn'
import { YourTickets } from './pages/YourTickets'

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { path: '/login', element: <AuthPage mode="login" /> },
      { path: '/register', element: <AuthPage mode="register" /> },
      {
        element: <RequireLogin />,
        children: [
          { path: '/', element: <WhatsOn /> },
          { path: '/tickets', element: <YourTickets /> },
          { path: '/account', element: <Account /> },
          {
            element: <RequireAdmin />,
            children: [
              { path: '/admin', element: <BoxOfficeAdmin /> },
              { path: '/admin/check-in/:code', element: <CheckIn /> },
            ],
          },
        ],
      },
    ],
  },
]
