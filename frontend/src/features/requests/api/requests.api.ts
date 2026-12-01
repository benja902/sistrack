import { apiFetch } from '@/services/http'

import type {
  CuyDriverOption,
  CuySaleApi,
  CuySaleCancel,
  CuySaleCreate,
  CuySaleDetailApi,
  CuySaleDriverAssign,
  CuySaleOptions,
} from '../types/cuyes-sales.types'
import type { GuineaPigRequest, GuineaPigRequestCreate, RequestStatus } from '../types/request.types'

function listQuery(centerCode?: string, status?: RequestStatus) {
  const params = new URLSearchParams()
  if (centerCode) params.set('center_code', centerCode)
  if (status) params.set('request_status', status)
  const query = params.toString()
  return query ? `?${query}` : ''
}

export function fetchGuineaPigRequests(centerCode?: string, status?: RequestStatus) {
  return apiFetch<GuineaPigRequest[]>(`/requests/guinea-pigs${listQuery(centerCode, status)}`)
}

export function fetchGuineaPigRequest(requestId: string) {
  return apiFetch<GuineaPigRequest>(`/requests/guinea-pigs/${requestId}`)
}

export function createGuineaPigRequest(payload: GuineaPigRequestCreate) {
  return apiFetch<GuineaPigRequest>('/requests/guinea-pigs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
}

export function confirmGuineaPigRequest(requestId: string) {
  return apiFetch<GuineaPigRequest>(`/requests/guinea-pigs/${requestId}/confirm-availability`, {
    method: 'POST',
  })
}

export function registerGuineaPigRequestPayment(requestId: string, receiptReference: string) {
  return apiFetch<GuineaPigRequest>(`/requests/guinea-pigs/${requestId}/register-payment`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ receipt_reference: receiptReference }),
  })
}

export function authorizeGuineaPigRequest(requestId: string) {
  return apiFetch<GuineaPigRequest>(`/requests/guinea-pigs/${requestId}/authorize`, {
    method: 'POST',
  })
}

export function fetchCuySales(centerCode?: string) {
  const query = centerCode ? `?center_code=${encodeURIComponent(centerCode)}` : ''
  return apiFetch<CuySaleApi[]>(`/requests/cuyes/ventas${query}`)
}

export function fetchCuySale(saleId: string) {
  return apiFetch<CuySaleDetailApi>(`/requests/cuyes/ventas/${saleId}`)
}

export function fetchCuySaleOptions() {
  return apiFetch<CuySaleOptions>('/requests/cuyes/ventas/opciones')
}

export function createCuySale(payload: CuySaleCreate) {
  return apiFetch<CuySaleDetailApi>('/requests/cuyes/ventas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
}

export function fetchCuySaleDrivers(saleId: string) {
  return apiFetch<CuyDriverOption[]>(`/requests/cuyes/ventas/${saleId}/conductores`)
}

export function assignCuySaleDriver(saleId: string, payload: CuySaleDriverAssign) {
  return apiFetch<CuySaleDetailApi>(`/requests/cuyes/ventas/${saleId}/conductor`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
}

export function cancelCuySale(saleId: string, payload: CuySaleCancel) {
  return apiFetch<CuySaleDetailApi>(`/requests/cuyes/ventas/${saleId}/cancelar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
}
