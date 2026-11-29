import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'

import { AuthContext, type AuthContextValue } from '@/features/auth/auth-context'

import { nodeConnection } from './components/traceability-map.layout'
import { TraceabilityPage } from './pages/TraceabilityPage'
import type { TraceabilityEvent } from './types/traceability.types'

vi.mock('@/features/ai/components/AiAssistantPanel', () => ({
  AiAssistantPanel: ({ contextId, explainLabel }: { contextId: string; explainLabel: string }) =>
    <div aria-label="Asistente de IA">{explainLabel} · {contextId}<input aria-label="Borrador de consulta" /></div>,
}))
vi.mock('./components/TraceabilityMap', () => ({
  TraceabilityMap: ({ events, onSelect }: { events: TraceabilityEvent[]; onSelect: (event: TraceabilityEvent) => void }) =>
    <div aria-label="Mapa de trazabilidad">{events.map((event) => <button key={event.id} onClick={() => onSelect(event)} type="button">{event.description}</button>)}</div>,
}))

const center = { id: 'center-1', code: 'KOTOSH', name: 'Kotosh' }
const product = { id: 'product-1', sku: 'LEC', name: 'Leche', unit_of_measure: 'L' }
const reference = {
  kind: 'production', code: 'LEC-KOT-001', product_name: 'Leche',
  center_name: 'Kotosh', created_at: '2026-09-15T08:00:00-05:00',
}
const events: TraceabilityEvent[] = [
  {
    id: 'event-2', event_type: 'dispatch_created', occurred_at: '2026-09-15T10:00:00-05:00',
    recorded_at: '2026-09-15T10:00:00-05:00', reference_type: 'dispatch', reference_id: 'dispatch-1',
    description: 'Despacho preparado.', event_metadata: null, recorded_by_user: { id: 'user-1', full_name: 'Admin' },
    operational_actor: null, center, product,
  },
  {
    id: 'event-1', event_type: 'production_registered', occurred_at: '2026-09-15T08:00:00-05:00',
    recorded_at: '2026-09-15T08:00:00-05:00', reference_type: 'milk_production', reference_id: 'lot-1',
    description: 'Leche registrada.', event_metadata: null, recorded_by_user: { id: 'user-1', full_name: 'Admin' },
    operational_actor: null, center, product,
  },
]

function auth(role: 'ADMINISTRADOR' | 'OPERADOR'): AuthContextValue {
  return {
    status: 'authenticated',
    user: { id: 'user-1', name: 'Usuario', email: 'user@example.test', role: { id: 'role-1', code: role, name: role } },
    login: vi.fn(), logout: vi.fn(),
  }
}

function response(body: unknown) {
  return { ok: true, status: 200, json: async () => body } as Response
}

afterEach(() => vi.unstubAllGlobals())

it('permite abrir una referencia real desde la misma página', async () => {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) =>
    response(String(input).includes('/traceability/references') ? [reference] : events))
  vi.stubGlobal('fetch', fetchMock)
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  render(<AuthContext.Provider value={auth('ADMINISTRADOR')}><QueryClientProvider client={queryClient}>
    <MemoryRouter initialEntries={['/trazabilidad']}>
      <Routes><Route element={<Outlet context={{ selectedCenter: 'Todos los centros' }} />}>
        <Route path="trazabilidad" element={<TraceabilityPage />} />
      </Route></Routes>
    </MemoryRouter>
  </QueryClientProvider></AuthContext.Provider>)

  const lot = await screen.findByRole('button', { name: /LEC-KOT-001/ })
  fireEvent.click(lot)

  expect(await screen.findByLabelText('Mapa de trazabilidad')).toHaveTextContent('Leche registrada.')
  expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('search=LEC-KOT-001'), expect.anything())
  fireEvent.click(screen.getByRole('button', { name: 'Asistente' }))
  expect(screen.getByLabelText('Asistente de IA')).toHaveTextContent('Explicar recorrido · event-2')
  expect(screen.getByLabelText('Mapa de trazabilidad')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Leche registrada.' }))
  expect(screen.getByLabelText('Asistente de IA')).toHaveTextContent('Explicar recorrido · event-1')
  fireEvent.change(screen.getByLabelText('Borrador de consulta'), { target: { value: '¿Qué ocurrió?' } })
  fireEvent.click(screen.getByRole('button', { name: 'Detalle del evento' }))
  expect(screen.getByText('Usuario registrador')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Asistente' }))
  expect(screen.getByLabelText('Borrador de consulta')).toHaveValue('¿Qué ocurrió?')
})

it('no ofrece el asistente a un rol sin acceso a IA', async () => {
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) =>
    response(String(input).includes('/traceability/references') ? [reference] : events)))
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<AuthContext.Provider value={auth('OPERADOR')}><QueryClientProvider client={queryClient}>
    <MemoryRouter initialEntries={['/trazabilidad?referencia=LEC-KOT-001']}>
      <Routes><Route element={<Outlet context={{ selectedCenter: 'Todos los centros' }} />}>
        <Route path="trazabilidad" element={<TraceabilityPage />} />
      </Route></Routes>
    </MemoryRouter>
  </QueryClientProvider></AuthContext.Provider>)
  expect(await screen.findByLabelText('Mapa de trazabilidad')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Asistente' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Detalle del evento' })).toBeInTheDocument()
})

it('dirige las conexiones a la izquierda en filas inversas y hacia abajo al cambiar de fila', () => {
  expect(nodeConnection(2, 8).sourcePosition).toBe('right')
  expect(nodeConnection(3, 8).sourcePosition).toBe('bottom')
  expect(nodeConnection(4, 8).targetPosition).toBe('top')
  expect(nodeConnection(4, 8).sourcePosition).toBe('left')
  expect(nodeConnection(5, 8).targetPosition).toBe('right')
})
