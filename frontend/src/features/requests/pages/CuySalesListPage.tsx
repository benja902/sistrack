import { ClipboardList, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'

import type { AdminLayoutContext } from '@/components/layout/AdminLayout'

import { CuySaleStateBadge } from '../components/CuySaleStateBadge'
import { RequestState } from '../components/RequestState'
import { formatMoney, saleModeLabels, saleStateLabels } from '../data/cuyes-sales.labels'
import { useCuySales } from '../queries/requests.queries'
import type { SaleState } from '../types/cuyes-sales.types'

const centerCodes = { Kotosh: 'KOTOSH', Canchán: 'CANCHAN' } as const
const dateFormatter = new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'America/Lima' })

export function CuySalesListPage() {
  const { selectedCenter } = useOutletContext<AdminLayoutContext>()
  const [stateFilter, setStateFilter] = useState<SaleState | 'ALL'>('ALL')
  const centerCode = selectedCenter === 'Todos los centros' ? undefined : centerCodes[selectedCenter]
  const salesQuery = useCuySales(centerCode)

  if (salesQuery.isPending) return <RequestState />
  if (salesQuery.isError) return <RequestState onRetry={() => salesQuery.refetch()} />

  const sales = salesQuery.data
  const visible = stateFilter === 'ALL' ? sales : sales.filter((sale) => sale.state === stateFilter)

  return (
    <div className="mx-auto flex w-full max-w-[1180px] flex-col gap-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">Cuyes</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">Ventas y solicitudes</h1>
          <p className="mt-1 text-sm text-slate">Órdenes registradas en campo para {selectedCenter.toLowerCase()}. Solo consulta.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
        <Link className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white shadow-sm hover:bg-primary/90" to="/solicitudes/nueva">
          <Plus className="size-4" aria-hidden="true" /> Nueva venta
        </Link>
        <label className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate">
          Estado
          <select
            className="h-8 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium normal-case tracking-normal text-ink outline-none focus:border-primary"
            value={stateFilter}
            onChange={(event) => setStateFilter(event.target.value as SaleState | 'ALL')}
          >
            <option value="ALL">Todos los estados</option>
            {(Object.keys(saleStateLabels) as SaleState[]).map((state) => (
              <option key={state} value={state}>{saleStateLabels[state]}</option>
            ))}
          </select>
        </label>
        </div>
      </header>

      {visible.length === 0 ? (
        <section className="grid min-h-64 place-items-center rounded-xl border border-border-subtle bg-white p-8 text-center shadow-sm">
          <div>
            <ClipboardList className="mx-auto size-8 text-slate-400" aria-hidden="true" />
            <h2 className="mt-3 text-base font-semibold text-ink">Sin ventas</h2>
            <p className="mt-1 text-sm text-slate">Campo no registra ventas para el centro y el estado seleccionados.</p>
          </div>
        </section>
      ) : (
        <section className="overflow-hidden rounded-xl border border-border-subtle bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate">
                <tr>
                  <th className="px-5 py-3">Venta</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Centro / modalidad</th>
                  <th className="px-4 py-3 text-right">Ejemplares</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3">Fecha</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-5 py-3 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((sale) => (
                  <tr key={sale.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-4 font-mono font-semibold text-primary">{sale.code}</td>
                    <td className="px-4 py-4 font-semibold text-ink">{sale.client_name}</td>
                    <td className="px-4 py-4"><span className="block font-medium text-ink">{sale.center.name}</span><span className="text-slate">{saleModeLabels[sale.mode]}</span></td>
                    <td className="px-4 py-4 text-right font-bold">{sale.animal_count}</td>
                    <td className="px-4 py-4 text-right font-semibold">{formatMoney(sale.total, sale.currency)}</td>
                    <td className="px-4 py-4 text-slate">{dateFormatter.format(new Date(sale.created_at))}</td>
                    <td className="px-4 py-4"><CuySaleStateBadge state={sale.state} /></td>
                    <td className="px-5 py-4 text-right"><Link className="font-semibold text-primary hover:underline" to={`/solicitudes/${sale.id}`}>Ver detalle</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate">Mostrando {visible.length} ventas</div>
        </section>
      )}
    </div>
  )
}
