import type { ReservationState, SaleMode, SaleState } from '../types/cuyes-sales.types'

export const saleStateLabels: Record<SaleState, string> = {
  SOLICITADO: 'Solicitado',
  AJUSTE_PENDIENTE: 'Ajuste pendiente',
  RESERVADO: 'Reservado',
  PAGADO: 'Pagado',
  EN_PREPARACION: 'En preparación',
  EN_RUTA: 'En ruta',
  EN_PUNTO: 'En el punto de venta',
  ENTREGADO: 'Entregado',
  RECHAZADO: 'Rechazado',
  CANCELADO: 'Cancelado',
  VENCIDO: 'Vencido',
}

export const saleStateTones: Record<SaleState, string> = {
  SOLICITADO: 'border-slate-200 bg-slate-50 text-slate-700',
  AJUSTE_PENDIENTE: 'border-amber-200 bg-amber-50 text-amber-700',
  RESERVADO: 'border-blue-200 bg-blue-50 text-blue-700',
  PAGADO: 'border-blue-200 bg-blue-50 text-blue-700',
  EN_PREPARACION: 'border-blue-200 bg-blue-50 text-blue-700',
  EN_RUTA: 'border-blue-200 bg-blue-50 text-blue-700',
  EN_PUNTO: 'border-blue-200 bg-blue-50 text-blue-700',
  ENTREGADO: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  RECHAZADO: 'border-red-200 bg-red-50 text-red-700',
  CANCELADO: 'border-red-200 bg-red-50 text-red-700',
  VENCIDO: 'border-red-200 bg-red-50 text-red-700',
}

export const saleModeLabels: Record<SaleMode, string> = {
  DIRECTO: 'Recojo directo',
  PUNTO: 'Punto de venta',
}

export const reservationLabels: Record<ReservationState, string> = {
  IMPAGA: 'Reservada, sin pago',
  PAGADA: 'Reservada y pagada',
  VENCIDA: 'Vencida',
  LIBERADA: 'Liberada',
  CONSUMIDA: 'Consumida por la entrega',
}

export function formatMoney(value: string | null, currency: string) {
  if (value === null) return '—'
  const symbol = currency === 'USD' ? 'US$' : 'S/'
  return `${symbol} ${Number(value).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function formatSaleDateTime(value: string | null) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('es-PE', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'America/Lima',
  }).format(new Date(value))
}
