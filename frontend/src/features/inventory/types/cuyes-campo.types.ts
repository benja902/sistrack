// Inventario de cuyes leído de campo (D-32): categoría, calidad y propósito de la poza son los de campo.

export const cuyCategories = ['MACHO', 'HEMBRA', 'LACTANTE'] as const
export const cuyQualities = ['A', 'B', 'C', 'SIN_CLASIFICAR'] as const
export const cuyPurposes = [
  'MATERNIDAD',
  'RECRIA_MACHOS',
  'RECRIA_HEMBRAS',
  'ACABADO',
  'ENFERMERIA',
] as const

export type CuyCategory = (typeof cuyCategories)[number]
export type CuyQuality = (typeof cuyQualities)[number]
export type CuyPurpose = (typeof cuyPurposes)[number]

export type CuyCountState = 'PENDIENTE' | 'APLICADO' | 'RECHAZADO'

export type CuyCountApi = {
  id: string
  count_id: string
  center: CuyCenterApi
  count_date: string
  registered_at: string
  state: CuyCountState
  opening: boolean
  reason: string
  shed_code: string
  pen_id: string
  pen_code: string
  pen_purpose: CuyPurpose
  lot_id: string
  lot_provenance: string
  category: CuyCategory
  quality: CuyQuality
  expected: number
  observed: number
  difference: number
  author_name: string
  reviewed_by_name: string | null
  reviewed_at: string | null
}

export type InventoryDataSource = 'local' | 'campo'

export type CuyCenterApi = {
  id: string
  code: string
  name: string
}

export type CuyBalanceApi = {
  id: string
  center: CuyCenterApi
  shed_code: string
  shed_name: string
  pen_id: string
  pen_code: string
  pen_purpose: CuyPurpose
  lot_id: string
  lot_provenance: string
  category: CuyCategory
  quality: CuyQuality
  quantity: number
}

export type CuyKardexApi = {
  id: string
  movement_id: string
  center: CuyCenterApi
  movement_date: string
  registered_at: string
  kind: string
  kind_label: string
  reason: string
  actor_name: string
  shed_code: string
  pen_code: string
  pen_purpose: CuyPurpose
  lot_id: string
  lot_provenance: string
  category: CuyCategory
  quality: CuyQuality
  delta: number
  balance_after: number
  compensates_movement_id: string | null
}
