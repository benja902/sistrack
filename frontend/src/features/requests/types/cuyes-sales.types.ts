import type { CuyCategory, CuyCenterApi, CuyQuality } from '@/features/inventory/types/cuyes-campo.types'

export type SaleState =
  | 'SOLICITADO'
  | 'AJUSTE_PENDIENTE'
  | 'RESERVADO'
  | 'PAGADO'
  | 'EN_PREPARACION'
  | 'EN_RUTA'
  | 'EN_PUNTO'
  | 'ENTREGADO'
  | 'RECHAZADO'
  | 'CANCELADO'
  | 'VENCIDO'

export type SaleMode = 'DIRECTO' | 'PUNTO'
export type ReservationState = 'IMPAGA' | 'PAGADA' | 'VENCIDA' | 'LIBERADA' | 'CONSUMIDA'

export type CuySaleLineApi = {
  id: string
  kind: 'UNIDAD' | 'PESO' | 'MODULO'
  units: number
  animal_count: number
  category: CuyCategory | null
  quality: CuyQuality | null
  module_name: string | null
  billing_unit: string
  weight_kg: string | null
  unit_price: string
  total: string
}

// Decimales como texto: la API los serializa como cadenas para no perder precisión.
export type CuySaleApi = {
  id: string
  code: string
  state: SaleState
  mode: SaleMode
  center: CuyCenterApi
  point_name: string | null
  client_name: string
  manager_name: string
  driver_name: string | null
  currency: string
  total: string
  approved_total: string | null
  financial_hold: boolean
  shortage: boolean
  animal_count: number
  created_at: string
  updated_at: string
  reservation_state: ReservationState | null
  reservation_expires_at: string | null
  paid_amount: string | null
  payment_method: string | null
  paid_at: string | null
  dispatched_at: string | null
  picked_up_at: string | null
  arrived_at: string | null
  delivered_at: string | null
  version: number
}

export type CuySaleDetailApi = CuySaleApi & { lines: CuySaleLineApi[] }

export type CuyLocationOption = { id: string; code: string; name: string }

export type CuySaleOptions = {
  centers: CuyLocationOption[]
  points: CuyLocationOption[]
}

export type CuySaleItemCreate = {
  category: 'MACHO' | 'HEMBRA'
  quality: CuyQuality
  units: number
  unit_price: string
}

export type CuySaleCreate = {
  center_id: string
  mode: SaleMode
  point_id: string | null
  client_name: string
  client_reference: string
  client_contact: string
  currency: 'PEN' | 'USD'
  reason: string
  items: CuySaleItemCreate[]
}

export type CuyDriverOption = { id: string; name: string }

export type CuySaleDriverAssign = {
  driver_id: string
  reason: string
  expected_version: number
}

export type CuySaleCancel = {
  reason: string
  payment_treatment: string
  expected_version: number
}
