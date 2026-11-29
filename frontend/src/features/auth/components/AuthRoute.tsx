import { Navigate, Outlet, useLocation } from 'react-router-dom'

import { AppSkeleton } from '@/components/layout/AppSkeleton'

import { useAuth } from '../useAuth'

export function ProtectedRoute() {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') return <AppSkeleton />
  if (status === 'unauthenticated') {
    return <Navigate replace to="/login" state={{ from: `${location.pathname}${location.search}` }} />
  }
  return <Outlet />
}

export function PublicOnlyRoute() {
  const { status } = useAuth()

  if (status === 'loading') return <AppSkeleton />
  if (status === 'authenticated') return <Navigate replace to="/" />
  return <Outlet />
}
