import type { ComponentType } from 'react'
import { createBrowserRouter } from 'react-router-dom'

import { AdminLayout } from '@/components/layout/AdminLayout'
import { ProtectedRoute, PublicOnlyRoute } from '@/features/auth/components/AuthRoute'
import { LoginPage } from '@/features/auth/pages/LoginPage'
import { EmptyModulePage } from '@/pages/EmptyModulePage'
import { NotFoundPage } from '@/pages/NotFoundPage'

function lazyPage(load: () => Promise<ComponentType>) {
  return async () => ({ Component: await load() })
}

const administrationRoutes = [
  'reportes',
  'configuracion',
]

export const router = createBrowserRouter([
  {
    element: <ProtectedRoute />,
    children: [
      {
        path: '/',
        element: <AdminLayout />,
        children: [
          { index: true, lazy: lazyPage(async () => (await import('@/features/dashboard/DashboardPage')).DashboardPage) },
          { path: 'produccion', lazy: lazyPage(async () => (await import('@/features/production/pages/ProductionListPage')).ProductionListPage) },
          { path: 'produccion/:productionId', lazy: lazyPage(async () => (await import('@/features/production/pages/ProductionDetailPage')).ProductionDetailPage) },
          { path: 'inventario', lazy: lazyPage(async () => (await import('@/features/inventory/pages/InventoryExistencePage')).InventoryExistencePage) },
          { path: 'inventario/existencias/:existenceId', lazy: lazyPage(async () => (await import('@/features/inventory/pages/InventoryExistenceDetailPage')).InventoryExistenceDetailPage) },
          { path: 'inventario/movimientos', lazy: lazyPage(async () => (await import('@/features/inventory/pages/InventoryMovementPage')).InventoryMovementPage) },
          { path: 'inventario/movimientos/:movementId', lazy: lazyPage(async () => (await import('@/features/inventory/pages/InventoryMovementDetailPage')).InventoryMovementDetailPage) },
          { path: 'solicitudes', lazy: lazyPage(async () => (await import('@/features/requests/pages/RequestListPage')).RequestListPage) },
          { path: 'solicitudes/nueva', lazy: lazyPage(async () => (await import('@/features/requests/pages/RequestCreatePage')).RequestCreatePage) },
          { path: 'solicitudes/:requestId', lazy: lazyPage(async () => (await import('@/features/requests/pages/RequestDetailPage')).RequestDetailPage) },
          { path: 'logistica', lazy: lazyPage(async () => (await import('@/features/logistics/pages/DispatchListPage')).DispatchListPage) },
          { path: 'logistica/despachos/:dispatchId', lazy: lazyPage(async () => (await import('@/features/logistics/pages/DispatchDetailPage')).DispatchDetailPage) },
          { path: 'logistica/recepciones', lazy: lazyPage(async () => (await import('@/features/logistics/pages/ReceptionListPage')).ReceptionListPage) },
          { path: 'logistica/recepciones/:dispatchId', lazy: lazyPage(async () => (await import('@/features/logistics/pages/ReceptionDetailPage')).ReceptionDetailPage) },
          { path: 'incidencias', lazy: lazyPage(async () => (await import('@/features/incidents/pages/IncidentListPage')).IncidentListPage) },
          { path: 'incidencias/:incidentId', lazy: lazyPage(async () => (await import('@/features/incidents/pages/IncidentDetailPage')).IncidentDetailPage) },
          {
            path: 'trazabilidad',
            lazy: async () => {
              const { TraceabilityPage } = await import(
                '@/features/traceability/pages/TraceabilityPage'
              )
              return { Component: TraceabilityPage }
            },
          },
          ...administrationRoutes.map((path) => ({ path, element: <EmptyModulePage /> })),
        ],
      },
    ],
  },
  {
    element: <PublicOnlyRoute />,
    children: [
      { path: '/login', element: <LoginPage /> },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
])
