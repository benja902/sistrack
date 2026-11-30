import { apiFetch } from '@/services/http'

import type {
  CuyBalanceApi,
  CuyCountApi,
  CuyKardexApi,
  InventoryDataSource,
} from '../types/cuyes-campo.types'
import type {
  InventoryExistenceApi,
  InventoryExistenceDetailApi,
  InventoryMovementApi,
  InventoryMovementCreate,
} from '../types/inventory.types'

export function fetchInventorySource() {
  return apiFetch<{ data_source: InventoryDataSource }>('/inventory/source')
}

export function fetchCuyBalances(centerCode?: string) {
  return apiFetch<CuyBalanceApi[]>(`/inventory/cuyes/saldos${centerQuery(centerCode)}`)
}

export function fetchCuyCounts(centerCode?: string, onlyDifferences = false) {
  const params = new URLSearchParams()
  if (centerCode) params.set('center_code', centerCode)
  if (onlyDifferences) params.set('only_differences', 'true')
  const query = params.toString()
  return apiFetch<CuyCountApi[]>(`/inventory/cuyes/conteos${query ? `?${query}` : ''}`)
}

export function fetchCuyKardex(centerCode?: string) {
  return apiFetch<CuyKardexApi[]>(`/inventory/cuyes/kardex${centerQuery(centerCode)}`)
}

function centerQuery(centerCode?: string) {
  return centerCode ? `?center_code=${encodeURIComponent(centerCode)}` : ''
}

export function fetchInventoryExistences(centerCode?: string) {
  return apiFetch<InventoryExistenceApi[]>(`/inventory/existences${centerQuery(centerCode)}`)
}

export function fetchInventoryExistence(existenceId: string) {
  return apiFetch<InventoryExistenceDetailApi>(`/inventory/existences/${existenceId}`)
}

export function fetchInventoryMovements(centerCode?: string) {
  return apiFetch<InventoryMovementApi[]>(`/inventory/movements${centerQuery(centerCode)}`)
}

export function fetchInventoryMovement(movementId: string) {
  return apiFetch<InventoryMovementApi>(`/inventory/movements/${movementId}`)
}

export function createInventoryMovement(payload: InventoryMovementCreate) {
  return apiFetch<InventoryMovementApi>('/inventory/movements', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
}

