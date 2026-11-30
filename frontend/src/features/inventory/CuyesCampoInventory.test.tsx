import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AdminLayout } from '@/components/layout/AdminLayout'
import { AuthProvider } from '@/features/auth/AuthProvider'

import { InventoryCountsRoute } from './pages/InventoryCountsRoute'
import { InventoryExistenceRoute } from './pages/InventoryExistenceRoute'
import { InventoryMovementRoute } from './pages/InventoryMovementRoute'
import type { CuyBalanceApi, CuyCountApi, CuyKardexApi } from './types/cuyes-campo.types'

const authenticatedUser = {
  id: '00000000-0000-0000-0000-000000000501',
  name: 'Abraham',
  email: 'abraham@example.test',
  role: { id: 'role-admin', code: 'ADMINISTRADOR', name: 'Administrador / Supervisor' },
}
const center = { id: '00000000-0000-0000-0000-000000000101', code: 'KOTOSH', name: 'Kotosh' }

function balance(id: string, overrides: Partial<CuyBalanceApi>): CuyBalanceApi {
  return {
    id,
    center,
    shed_code: 'G1',
    shed_name: 'Galpón 1',
    pen_id: 'pen-1',
    pen_code: 'K-G1-P1',
    pen_purpose: 'MATERNIDAD',
    lot_id: 'lot-1',
    lot_provenance: 'Planta de reproductores',
    category: 'HEMBRA',
    quality: 'A',
    quantity: 40,
    ...overrides,
  }
}

const balances: CuyBalanceApi[] = [
  balance('1', {}),
  balance('2', { category: 'MACHO', quantity: 8 }),
  balance('3', { category: 'LACTANTE', quality: 'SIN_CLASIFICAR', quantity: 26 }),
]

const kardex: CuyKardexApi[] = [
  {
    id: 'l1',
    movement_id: 'm1',
    center,
    movement_date: '2026-09-08',
    registered_at: '2026-09-08T12:00:00Z',
    kind: 'DEATH',
    kind_label: 'Mortalidad',
    reason: 'Mortalidad de lactantes',
    actor_name: 'Gladys Galponera',
    shed_code: 'G1',
    pen_code: 'K-G1-P1',
    pen_purpose: 'MATERNIDAD',
    lot_id: 'lot-1',
    lot_provenance: 'Planta de reproductores',
    category: 'LACTANTE',
    quality: 'SIN_CLASIFICAR',
    delta: -4,
    balance_after: 56,
    compensates_movement_id: null,
  },
]

const counts: CuyCountApi[] = [
  {
    id: 'c1',
    count_id: 'count-1',
    center,
    count_date: '2026-10-01',
    registered_at: '2026-10-01T12:00:00Z',
    state: 'PENDIENTE',
    opening: false,
    reason: 'Conteo mensual',
    shed_code: 'G1',
    pen_id: 'pen-1',
    pen_code: 'K-G1-P1',
    pen_purpose: 'MATERNIDAD',
    lot_id: 'lot-1',
    lot_provenance: 'Planta de reproductores',
    category: 'HEMBRA',
    quality: 'A',
    expected: 40,
    observed: 37,
    difference: -3,
    author_name: 'Gladys Galponera',
    reviewed_by_name: null,
    reviewed_at: null,
  },
  {
    id: 'c2',
    count_id: 'count-2',
    center,
    count_date: '2026-09-30',
    registered_at: '2026-09-30T12:00:00Z',
    state: 'APLICADO',
    opening: false,
    reason: '',
    shed_code: 'G1',
    pen_id: 'pen-3',
    pen_code: 'K-G1-P3',
    pen_purpose: 'ACABADO',
    lot_id: 'lot-3',
    lot_provenance: 'Lote de acabado',
    category: 'MACHO',
    quality: 'A',
    expected: 35,
    observed: 35,
    difference: 0,
    author_name: 'Gladys Galponera',
    reviewed_by_name: 'Abraham',
    reviewed_at: '2026-10-01T08:00:00Z',
  },
]

function jsonResponse(body: unknown, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body } as Response
}

function installApiMock(dataSource: 'campo' | 'local') {
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    if (url.endsWith('/auth/me')) return jsonResponse(authenticatedUser)
    if (url.endsWith('/inventory/source')) return jsonResponse({ data_source: dataSource })
    if (url.includes('/inventory/cuyes/saldos')) return jsonResponse(balances)
    if (url.includes('/inventory/cuyes/kardex')) return jsonResponse(kardex)
    if (url.includes('/inventory/cuyes/conteos')) return jsonResponse(counts)
    if (url.includes('/inventory/existences')) return jsonResponse([])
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
              <Route path="inventario" element={<InventoryExistenceRoute />} />
              <Route path="inventario/movimientos" element={<InventoryMovementRoute />} />
              <Route path="inventario/conteos" element={<InventoryCountsRoute />} />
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

describe('Inventario de cuyes con datos de campo', () => {
  it('muestra las existencias con la clasificación de campo y sin acciones de escritura', async () => {
    installApiMock('campo')
    renderRoute('/inventario')

    const summary = await screen.findByRole('region', { name: 'Resumen de existencias' })
    expect(within(summary).getByText('40')).toBeInTheDocument()
    expect(within(summary).getByText('8')).toBeInTheDocument()
    expect(within(summary).getByText('26')).toBeInTheDocument()

    expect(screen.getAllByText('Maternidad').length).toBeGreaterThan(0)
    expect(screen.getByText('Sin clasificar', { selector: 'td' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /registrar|editar|ajustar|nuevo/i })).not.toBeInTheDocument()
  })

  it('muestra el Kardex con variación y saldo posterior', async () => {
    installApiMock('campo')
    renderRoute('/inventario/movimientos')

    expect(await screen.findByText('Mortalidad de lactantes')).toBeInTheDocument()
    expect(screen.getByText('-4')).toBeInTheDocument()
    expect(screen.getByText('56')).toBeInTheDocument()
    expect(screen.getByText('08/09/2026')).toBeInTheDocument()
  })

  it('muestra los conteos con su diferencia y avisa de lo pendiente de revisión', async () => {
    installApiMock('campo')
    renderRoute('/inventario/conteos')

    const row = (await screen.findByText('K-G1-P1')).closest('tr')
    expect(row).not.toBeNull()
    expect(within(row!).getByText('-3')).toBeInTheDocument()
    expect(within(row!).getByText('Pendiente de revisión')).toBeInTheDocument()
    expect(screen.getByText('1 línea pendiente con diferencia.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Conteos' })).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /aprobar|rechazar|registrar|aplicar/i }),
    ).not.toBeInTheDocument()
  })

  it('devuelve a Existencias si se abre Conteos con el flujo local', async () => {
    installApiMock('local')
    renderRoute('/inventario/conteos')

    expect(await screen.findByText('Sin existencias')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Conteos' })).not.toBeInTheDocument()
  })

  it('mantiene el flujo local cuando la fuente no es campo', async () => {
    installApiMock('local')
    renderRoute('/inventario')

    expect(await screen.findByText('Sin existencias')).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalledWith(
      expect.stringContaining('/inventory/cuyes/saldos'),
      expect.any(Object),
    )
  })
})
