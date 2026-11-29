import { Baby, Mars, Venus } from 'lucide-react'
import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'

import type { AdminLayoutContext } from '@/components/layout/AdminLayout'

import { InventoryPageHeader } from '../components/InventoryPageHeader'
import { InventoryRequestState } from '../components/InventoryRequestState'
import { InventorySummaryCard } from '../components/InventorySummaryCard'
import { InventoryTabs } from '../components/InventoryTabs'
import {
  cuyCategoryLabels,
  cuyPurposeLabels,
  cuyQualityLabels,
  totalByCategory,
} from '../data/cuyes-campo.labels'
import { useCuyBalances } from '../queries/inventory.queries'
import {
  cuyCategories,
  cuyQualities,
  type CuyCategory,
  type CuyQuality,
} from '../types/cuyes-campo.types'

const centerCodes = { Kotosh: 'KOTOSH', Canchán: 'CANCHAN' } as const
const selectClass = 'h-8 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium normal-case tracking-normal text-ink outline-none focus:border-primary focus:ring-1 focus:ring-primary'

export function CuyesBalancesPage() {
  const { selectedCenter } = useOutletContext<AdminLayoutContext>()
  const [categoryFilter, setCategoryFilter] = useState<CuyCategory | 'ALL'>('ALL')
  const [qualityFilter, setQualityFilter] = useState<CuyQuality | 'ALL'>('ALL')

  const centerCode = selectedCenter === 'Todos los centros' ? undefined : centerCodes[selectedCenter]
  const balancesQuery = useCuyBalances(centerCode)
  const balances = balancesQuery.data ?? []
  const visible = balances.filter((balance) => (
    (categoryFilter === 'ALL' || balance.category === categoryFilter)
    && (qualityFilter === 'ALL' || balance.quality === qualityFilter)
  ))
  const totals = totalByCategory(balances)

  return (
    <div className="mx-auto flex w-full max-w-[1360px] flex-col gap-6">
      <InventoryPageHeader description="Existencias registradas en campo por galpón, poza y lote. Solo consulta." />
      <InventoryTabs />

      {balancesQuery.isPending ? (
        <InventoryRequestState state="loading" />
      ) : balancesQuery.isError ? (
        <InventoryRequestState state="error" onRetry={() => balancesQuery.refetch()} />
      ) : balances.length === 0 ? (
        <section className="rounded-xl border border-border-subtle bg-white px-6 py-12 text-center shadow-sm">
          <h2 className="text-sm font-semibold text-ink">Sin existencias</h2>
          <p className="mt-1 text-xs text-slate">Campo no registra cuyes para el centro seleccionado.</p>
        </section>
      ) : (
        <>
          <section className="grid gap-4 md:grid-cols-3" aria-label="Resumen de existencias">
            <InventorySummaryCard eyebrow="Machos" title="Existencia de machos" value={totals.MACHO} icon={Mars} />
            <InventorySummaryCard eyebrow="Hembras" title="Existencia de hembras" value={totals.HEMBRA} icon={Venus} tone="success" />
            <InventorySummaryCard eyebrow="Lactantes" title="Existencia de lactantes" value={totals.LACTANTE} icon={Baby} tone="warning" />
          </section>

          <section className="overflow-hidden rounded-xl border border-border-subtle bg-white shadow-sm">
            <div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-base font-semibold text-ink">Existencias por poza y lote</h2>
                <p className="mt-0.5 text-xs text-slate">Solo se muestran cubetas con ejemplares. Los datos los registra campo.</p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate">
                  Categoría
                  <select className={selectClass} value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value as CuyCategory | 'ALL')}>
                    <option value="ALL">Todas las categorías</option>
                    {cuyCategories.map((category) => (
                      <option key={category} value={category}>{cuyCategoryLabels[category]}</option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate">
                  Calidad
                  <select className={selectClass} value={qualityFilter} onChange={(event) => setQualityFilter(event.target.value as CuyQuality | 'ALL')}>
                    <option value="ALL">Todas las calidades</option>
                    {cuyQualities.map((quality) => (
                      <option key={quality} value={quality}>{cuyQualityLabels[quality]}</option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] text-left text-xs text-ink">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate">
                  <tr>
                    <th className="px-6 py-3">Centro</th>
                    <th className="px-4 py-3">Galpón</th>
                    <th className="px-4 py-3">Poza</th>
                    <th className="px-4 py-3">Propósito</th>
                    <th className="px-4 py-3">Lote</th>
                    <th className="px-4 py-3">Categoría</th>
                    <th className="px-4 py-3">Calidad</th>
                    <th className="px-6 py-3 text-right">Cantidad</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visible.map((balance) => (
                    <tr key={balance.id} className="transition-colors hover:bg-slate-50/60">
                      <td className="px-6 py-3.5 font-medium">{balance.center.name}</td>
                      <td className="px-4 py-3.5">{balance.shed_name}</td>
                      <td className="px-4 py-3.5 font-mono font-semibold">{balance.pen_code}</td>
                      <td className="px-4 py-3.5">{cuyPurposeLabels[balance.pen_purpose]}</td>
                      <td className="px-4 py-3.5 text-slate-700">{balance.lot_provenance}</td>
                      <td className="px-4 py-3.5 font-medium text-slate-700">{cuyCategoryLabels[balance.category]}</td>
                      <td className="px-4 py-3.5">{cuyQualityLabels[balance.quality]}</td>
                      <td className="px-6 py-3.5 text-right font-bold">{balance.quantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="border-t border-slate-100 px-6 py-3 text-xs text-slate">
              Mostrando {visible.length} registros
            </div>
          </section>
        </>
      )}
    </div>
  )
}
