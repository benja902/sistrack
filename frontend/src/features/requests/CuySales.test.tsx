import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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
  version: 4,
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

const saleOptions = {
  centers: [{ id: 'center-kotosh', code: 'KOTOSH', name: 'Kotosh' }],
  points: [{ id: 'point-1', code: 'P1', name: 'Punto de venta Huánuco' }],
}

const drivers = [{ id: 'driver-1', name: 'Carlos Conductor' }]

function jsonResponse(body: unknown, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body } as Response
}

function installApiMock(dataSource: 'campo' | 'local') {
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (url.endsWith('/auth/me')) return jsonResponse(authenticatedUser)
    if (url.endsWith('/inventory/source')) return jsonResponse({ data_source: dataSource })
    if (url.endsWith('/requests/cuyes/ventas/opciones')) return jsonResponse(saleOptions)
    if (url.endsWith(`/${saleId}/conductores`)) return jsonResponse(drivers)
    if (url.endsWith(`/${saleId}/conductor`) || url.endsWith(`/${saleId}/cancelar`)) {
      return init?.method === 'POST' ? jsonResponse(detail) : jsonResponse({ detail: 'x' }, 405)
    }
    if (url.endsWith('/requests/cuyes/ventas') && init?.method === 'POST') {
      return jsonResponse(detail, 201)
    }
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
  it('lista las órdenes de campo y ofrece crear una venta, no una solicitud local', async () => {
    installApiMock('campo')
    renderRoute('/solicitudes')

    expect(await screen.findByText('VTA-DEMO-003')).toBeInTheDocument()
    const row = screen.getByText('VTA-DEMO-003').closest('tr')
    expect(row).not.toBeNull()
    expect(within(row!).getByText('Pagado')).toBeInTheDocument()
    expect(screen.getByText('S/ 304.00')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /nueva solicitud/i })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /nueva venta/i })).toBeInTheDocument()
  })

  it('muestra reserva, pago y entrega pendiente en el detalle, sin acciones de otros roles', async () => {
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

  it('crea una venta enviando a campo los precios, las líneas y el punto de venta', async () => {
    installApiMock('campo')
    renderRoute('/solicitudes/nueva')

    expect(await screen.findByRole('heading', { name: 'Nueva venta' })).toBeInTheDocument()
    fireEvent.change(screen.getByRole('textbox', { name: /^Cliente$/ }), { target: { value: 'Cliente Tres' } })
    fireEvent.change(screen.getByRole('combobox', { name: 'Centro' }), { target: { value: 'center-kotosh' } })
    fireEvent.change(screen.getByLabelText('Modalidad'), { target: { value: 'PUNTO' } })
    fireEvent.change(screen.getByLabelText('Punto de venta'), { target: { value: 'point-1' } })
    fireEvent.change(screen.getByLabelText('Cantidad'), { target: { value: '8' } })
    fireEvent.change(screen.getByLabelText('Precio unitario'), { target: { value: '38' } })
    fireEvent.change(screen.getByRole('textbox', { name: /Motivo/ }), { target: { value: 'Pedido por teléfono' } })

    expect(screen.getByText('S/ 304.00')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Crear venta' }))

    await waitFor(() => {
      const post = vi.mocked(fetch).mock.calls.find(([, init]) => init?.method === 'POST')
      expect(post).toBeDefined()
      expect(JSON.parse(String(post![1]!.body))).toEqual({
        center_id: 'center-kotosh',
        mode: 'PUNTO',
        point_id: 'point-1',
        client_name: 'Cliente Tres',
        client_reference: '',
        client_contact: '',
        currency: 'PEN',
        reason: 'Pedido por teléfono',
        items: [{ category: 'HEMBRA', quality: 'A', units: 8, unit_price: '38.00' }],
      })
    })
  })

  it('asigna conductor enviando la versión que se está viendo', async () => {
    installApiMock('campo')
    renderRoute(`/solicitudes/${saleId}`)

    expect(await screen.findByRole('heading', { name: 'VTA-DEMO-003' })).toBeInTheDocument()
    await screen.findByRole('option', { name: 'Carlos Conductor' })
    fireEvent.change(screen.getByRole('combobox', { name: 'Conductor' }), { target: { value: 'driver-1' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'Motivo de la asignación' }), { target: { value: 'Ruta de la mañana' } })
    fireEvent.click(screen.getByRole('button', { name: 'Asignar conductor' }))

    await waitFor(() => {
      const post = vi.mocked(fetch).mock.calls.find(([url]) => String(url).endsWith('/conductor'))
      expect(post).toBeDefined()
      expect(JSON.parse(String(post![1]!.body))).toEqual({
        driver_id: 'driver-1',
        reason: 'Ruta de la mañana',
        expected_version: 4,
      })
    })
  })

  it('cancelar una venta pagada exige explicar qué se hará con el pago', async () => {
    installApiMock('campo')
    renderRoute(`/solicitudes/${saleId}`)

    expect(await screen.findByRole('heading', { name: 'VTA-DEMO-003' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar venta' }))
    expect(screen.getByRole('textbox', { name: 'Tratamiento del pago' })).toBeRequired()

    fireEvent.change(screen.getByRole('textbox', { name: 'Motivo de la cancelación' }), { target: { value: 'Cliente desistió' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'Tratamiento del pago' }), { target: { value: 'Devolución por Yape' } })
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar cancelación' }))

    await waitFor(() => {
      const post = vi.mocked(fetch).mock.calls.find(([url]) => String(url).endsWith('/cancelar'))
      expect(post).toBeDefined()
      expect(JSON.parse(String(post![1]!.body))).toEqual({
        reason: 'Cliente desistió',
        payment_treatment: 'Devolución por Yape',
        expected_version: 4,
      })
    })
  })

  it('una venta sin pago se cancela sin pedir tratamiento y una entregada no ofrece acciones', async () => {
    installApiMock('campo')
    const unpaid = { ...detail, state: 'SOLICITADO' as const, paid_amount: null, mode: 'DIRECTO' as const }
    const base = vi.mocked(fetch).getMockImplementation()!
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => (
      String(input).endsWith(`/ventas/${saleId}`) ? jsonResponse(unpaid) : base(input, init)
    )))
    const { unmount } = renderRoute(`/solicitudes/${saleId}`)

    expect(await screen.findByRole('heading', { name: 'VTA-DEMO-003' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Asignar conductor' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar venta' }))
    expect(screen.queryByRole('textbox', { name: 'Tratamiento del pago' })).not.toBeInTheDocument()
    unmount()

    const delivered = { ...detail, state: 'ENTREGADO' as const }
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => (
      String(input).endsWith(`/ventas/${saleId}`) ? jsonResponse(delivered) : base(input, init)
    )))
    renderRoute(`/solicitudes/${saleId}`)

    expect(await screen.findByRole('heading', { name: 'VTA-DEMO-003' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancelar venta' })).not.toBeInTheDocument()
  })

  it('no ofrece punto de venta en el recojo directo y no envía punto', async () => {
    installApiMock('campo')
    renderRoute('/solicitudes/nueva')

    expect(await screen.findByRole('heading', { name: 'Nueva venta' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Punto de venta')).not.toBeInTheDocument()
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
