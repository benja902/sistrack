import { ArrowLeft, LockKeyhole, ReceiptText, Truck } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'

import { cuyCategoryLabels, cuyQualityLabels } from '@/features/inventory/data/cuyes-campo.labels'

import { CuySaleActions } from '../components/CuySaleActions'
import { CuySaleStateBadge } from '../components/CuySaleStateBadge'
import { RequestState } from '../components/RequestState'
import {
  formatMoney,
  formatSaleDateTime,
  reservationLabels,
  saleModeLabels,
} from '../data/cuyes-sales.labels'
import { useCuySale } from '../queries/requests.queries'

function Field({ label, value }: { label: string; value: string | number }) {
  return <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3"><span className="block text-[10px] font-semibold uppercase tracking-wider text-slate">{label}</span><strong className="mt-1 block text-sm text-ink">{value}</strong></div>
}

export function CuySaleDetailPage() {
  const { requestId = '' } = useParams()
  const saleQuery = useCuySale(requestId)

  if (saleQuery.isPending) return <RequestState />
  if (saleQuery.isError) return <RequestState onRetry={() => saleQuery.refetch()} />
  const sale = saleQuery.data

  return (
    <div className="mx-auto flex w-full max-w-[1000px] flex-col gap-6">
      <div className="flex items-center justify-between text-xs text-slate">
        <p>Ventas / <span className="font-semibold text-ink">{sale.code}</span></p>
        <Link className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline" to="/solicitudes"><ArrowLeft className="size-4" aria-hidden="true" /> Volver</Link>
      </div>

      <section className="rounded-xl border border-border-subtle bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">Venta de cuyes · registrada en campo</p>
            <h1 className="mt-1 text-2xl font-bold text-ink">{sale.code}</h1>
            <p className="mt-1 text-sm text-slate">Creada por {sale.manager_name} el {formatSaleDateTime(sale.created_at)}</p>
          </div>
          <CuySaleStateBadge state={sale.state} />
        </div>
        {sale.shortage ? <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">Campo marca faltante de existencias para esta orden.</p> : null}
        {sale.financial_hold ? <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">La orden tiene una retención financiera pendiente en campo.</p> : null}
      </section>

      <section className="grid gap-4 rounded-xl border border-border-subtle bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Cliente" value={sale.client_name} />
        <Field label="Centro" value={sale.center.name} />
        <Field label="Modalidad" value={saleModeLabels[sale.mode]} />
        <Field label="Punto de venta" value={sale.point_name ?? 'No aplica'} />
        <Field label="Ejemplares" value={sale.animal_count} />
        <Field label="Total" value={formatMoney(sale.total, sale.currency)} />
        <Field label="Total aprobado" value={formatMoney(sale.approved_total, sale.currency)} />
        <Field label="Conductor" value={sale.driver_name ?? 'No aplica'} />
      </section>

      <section className="overflow-hidden rounded-xl border border-border-subtle bg-white shadow-sm">
        <div className="border-b border-slate-100 p-5"><h2 className="text-sm font-semibold text-ink">Líneas de la orden</h2></div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs text-ink">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate">
              <tr><th className="px-5 py-3">Detalle</th><th className="px-4 py-3 text-right">Ejemplares</th><th className="px-4 py-3 text-right">Precio</th><th className="px-5 py-3 text-right">Subtotal</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sale.lines.map((line) => (
                <tr key={line.id}>
                  <td className="px-5 py-3.5 font-medium">
                    {line.module_name ?? `${line.category ? cuyCategoryLabels[line.category] : ''} · ${line.quality ? cuyQualityLabels[line.quality] : ''}`}
                    {line.kind === 'PESO' && line.weight_kg ? <span className="block text-[11px] text-slate">{line.weight_kg} kg</span> : null}
                  </td>
                  <td className="px-4 py-3.5 text-right font-bold">{line.animal_count}</td>
                  <td className="px-4 py-3.5 text-right">{formatMoney(line.unit_price, sale.currency)} / {line.billing_unit === 'KG' ? 'kg' : 'un.'}</td>
                  <td className="px-5 py-3.5 text-right font-semibold">{formatMoney(line.total, sale.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <CuySaleActions sale={sale} />

      <section className="grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-border-subtle bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2"><LockKeyhole className="size-4 text-amber-600" aria-hidden="true" /><h2 className="text-sm font-semibold text-ink">Reserva</h2></div>
          <div className="mt-4 grid gap-3">
            <Field label="Estado" value={sale.reservation_state ? reservationLabels[sale.reservation_state] : 'Sin reserva'} />
            <Field label="Vence" value={formatSaleDateTime(sale.reservation_expires_at)} />
          </div>
        </div>
        <div className="rounded-xl border border-border-subtle bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2"><ReceiptText className="size-4 text-primary" aria-hidden="true" /><h2 className="text-sm font-semibold text-ink">Pago</h2></div>
          <div className="mt-4 grid gap-3">
            <Field label="Monto validado" value={formatMoney(sale.paid_amount, sale.currency)} />
            <Field label="Medio" value={sale.payment_method ?? 'Pendiente'} />
            <Field label="Validado el" value={formatSaleDateTime(sale.paid_at)} />
          </div>
        </div>
        <div className="rounded-xl border border-border-subtle bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2"><Truck className="size-4 text-emerald-600" aria-hidden="true" /><h2 className="text-sm font-semibold text-ink">Despacho y entrega</h2></div>
          <div className="mt-4 grid gap-3">
            <Field label="Salida" value={formatSaleDateTime(sale.dispatched_at)} />
            <Field label="Llegada al punto" value={formatSaleDateTime(sale.arrived_at)} />
            <Field label="Entrega al cliente" value={formatSaleDateTime(sale.delivered_at)} />
          </div>
        </div>
      </section>
    </div>
  )
}
