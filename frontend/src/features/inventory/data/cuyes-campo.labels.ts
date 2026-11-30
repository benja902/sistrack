import type { CuyBalanceApi, CuyCategory, CuyPurpose, CuyQuality } from '../types/cuyes-campo.types'

export const cuyCategoryLabels: Record<CuyCategory, string> = {
  MACHO: 'Macho',
  HEMBRA: 'Hembra',
  LACTANTE: 'Lactante',
}

export const cuyQualityLabels: Record<CuyQuality, string> = {
  A: 'Calidad A',
  B: 'Calidad B',
  C: 'Calidad C',
  SIN_CLASIFICAR: 'Sin clasificar',
}

export const cuyPurposeLabels: Record<CuyPurpose, string> = {
  MATERNIDAD: 'Maternidad',
  RECRIA_MACHOS: 'Recría de machos',
  RECRIA_HEMBRAS: 'Recría de hembras',
  ACABADO: 'Acabado',
  ENFERMERIA: 'Enfermería',
}

export const cuyCountStateLabels = {
  PENDIENTE: 'Pendiente de revisión',
  APLICADO: 'Aplicado',
  RECHAZADO: 'Rechazado',
} as const

export const cuyCountStateTones = {
  PENDIENTE: 'border-amber-200 bg-amber-50 text-amber-700',
  APLICADO: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  RECHAZADO: 'border-red-200 bg-red-50 text-red-700',
} as const

export function totalByCategory(balances: CuyBalanceApi[]): Record<CuyCategory, number> {
  const totals: Record<CuyCategory, number> = { MACHO: 0, HEMBRA: 0, LACTANTE: 0 }
  balances.forEach((balance) => {
    totals[balance.category] += balance.quantity
  })
  return totals
}

export function formatCuyDate(value: string) {
  const [year, month, day] = value.split('-')
  return `${day}/${month}/${year}`
}
