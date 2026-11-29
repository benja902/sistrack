import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AdminLayout } from '@/components/layout/AdminLayout'
import { AuthProvider } from '@/features/auth/AuthProvider'

import { RequestCreateRoute } from './pages/RequestCreateRoute'
import { RequestDetailRoute } from './pages/RequestDetailRoute'
import { RequestListRoute } from './pages/RequestListRoute'
import type { CuySaleApi, CuySaleDetailApi } from './types/cuyes-sales.types'

const saleId = '30000000-0000-0000-0000-000000000003'
const authenticatedUser = {
  id: '00000000-0000-0000-0000-000000000501',
  name: 'Abraham',
  email: 'abraham@example.test',
  role: { id: 'role-admin', code: 'ADMINISTRADOR', name: 'Administrador / Supervisor' },
}
const center = { id: '00000000-0000-0000-0000-000000000101', code: 'KOTOSH', name: 'Kotosh' }

const sale: CuySaleApi = {
  id: saleId,
  code: 'VTA-DEMO-003',
  state: 'PAGADO',
  mode: 'PUNTO',
  center,
  point_name: 'Punto de venta Huánuco',
  client_name: 'Cliente Tres',
  manager_name: 'Gladys Galponera',
  driver_name: 'Carlos Conductor',
  currency: 'PEN',
  total: '304.00',
  approved_total: null,
  financial_hold: false,
  shortage: false,
  animal_count: 8,
  created_at: '2026-10-02T15:00:00Z',
  updated_at: '2026-10-02T15:00:00Z',
  reservation_state: 'PAGADA',
  reservation_expires_at: '2026-10-04T15:00:00Z',
  paid_amount: '304.00',
  payment_method: 'Yape',
  paid_at: '2026-10-02T16:00:00Z',
  dispatched_at: null,
  picked_up_at: null,
  arrived_at: null,
  delivered_at: null,
}
const detail: CuySaleDetailApi = {
  ...sale,
  lines: [{
    id: 'line-1',
    kind: 'UNIDAD',
    units: 8,
    animal_count: 8,
    category: 'HEMBRA',
    quality: 'B',
    module_name: null,
    billing_unit: 'UN',
    weight_kg: null,
    unit_price: '38.00',
    total: '304.00',
  }],
}

function jsonResponse(body: unknown, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body } as Response
}

function installApiMock(dataSource: 'campo' | 'local') {
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    if (url.endsWith('/auth/me')) return jsonResponse(authenticatedUser)
    if (url.endsWith('/inventory/source')) return jsonResponse({ data_source: dataSource })
    if (url.includes(`/requests/cuyes/ventas/${saleId}`)) return jsonResponse(detail)
    if (url.includes('/requests/cuyes/ventas')) return jsonResponse([sale])
    if (url.includes('/requests/guinea-pigs')) return jsonResponse([])
    return jsonResponse({ detail: 'Ruta no simulada.' }, 404)
  }))
}

function renderRoute(initialEntry: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route element={<AdminLayout />}>
              <Route path="solicitudes" element={<RequestListRoute />} />
              <Route path="solicitudes/nueva" element={<RequestCreateRoute />} />
              <Route path="solicitudes/:requestId" element={<RequestDetailRoute />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  window.localStorage.setItem('sitrack.access_token', 'test-token')
})

afterEach(() => {
  window.localStorage.clear()
  vi.unstubAllGlobals()
})

describe('Ventas de cuyes con datos de campo', () => {
  it('lista las órdenes de campo sin ofrecer crear solicitudes', async () => {
    installApiMock('campo')
    renderRoute('/solicitudes')

    expect(await screen.findByText('VTA-DEMO-003')).toBeInTheDocument()
    const row = screen.getByText('VTA-DEMO-003').closest('tr')
    expect(row).not.toBeNull()
    expect(within(row!).getByText('Pagado')).toBeInTheDocument()
    expect(screen.getByText('S/ 304.00')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /nueva solicitud/i })).not.toBeInTheDocument()
  })

  it('muestra reserva, pago y entrega pendiente en el detalle, sin acciones de escritura', async () => {
    installApiMock('campo')
    renderRoute(`/solicitudes/${saleId}`)

    expect(await screen.findByRole('heading', { name: 'VTA-DEMO-003' })).toBeInTheDocument()
    expect(screen.getByText('Reservada y pagada')).toBeInTheDocument()
    expect(screen.getByText('Yape')).toBeInTheDocument()
    expect(screen.getByText('Hembra · Calidad B')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /confirmar|registrar|autorizar|crear/i }),
    ).not.toBeInTheDocument()
  })

  it('mantiene el flujo local cuando la fuente no es campo', async () => {
    installApiMock('local')
    renderRoute('/solicitudes')

    expect(await screen.findByRole('link', { name: /nueva solicitud/i })).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalledWith(
      expect.stringContaining('/requests/cuyes/ventas'),
      expect.any(Object),
    )
  })
})
