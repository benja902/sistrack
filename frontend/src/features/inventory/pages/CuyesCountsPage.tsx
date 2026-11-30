import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'

import type { AdminLayoutContext } from '@/components/layout/AdminLayout'
import { cn } from '@/utils/cn'

import { InventoryPageHeader } from '../components/InventoryPageHeader'
import { InventoryRequestState } from '../components/InventoryRequestState'
import { InventoryTabs } from '../components/InventoryTabs'
import {
  cuyCategoryLabels,
  cuyCountStateLabels,
  cuyCountStateTones,
  cuyQualityLabels,
  formatCuyDate,
} from '../data/cuyes-campo.labels'
import { formatSignedQuantity } from '../data/inventory.selectors'
import { useCuyCounts } from '../queries/inventory.queries'

const centerCodes = { Kotosh: 'KOTOSH', Canchán: 'CANCHAN' } as const

export function CuyesCountsPage() {
  const { selectedCenter } = useOutletContext<AdminLayoutContext>()
  const [onlyDifferences, setOnlyDifferences] = useState(false)

  const centerCode = selectedCenter === 'Todos los centros' ? undefined : centerCodes[selectedCenter]
  const countsQuery = useCuyCounts(centerCode, onlyDifferences)
  const counts = countsQuery.data ?? []
  const pendingWithDifference = counts.filter((count) => count.state === 'PENDIENTE' && count.difference !== 0).length

  return (
    <div className="mx-auto flex w-full max-w-[1360px] flex-col gap-6">
      <InventoryPageHeader description="Conteos físicos de campo: lo esperado frente a lo observado. Solo consulta." />
      <InventoryTabs />

      {countsQuery.isPending ? (
        <InventoryRequestState state="loading" />
      ) : countsQuery.isError ? (
        <InventoryRequestState state="error" onRetry={() => countsQuery.refetch()} />
      ) : (
        <section className="overflow-hidden rounded-xl border border-border-subtle bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-base font-semibold text-ink">Conteos físicos</h2>
              <p className="mt-0.5 text-xs text-slate">
                Una diferencia negativa significa animales faltantes. Los conteos pendientes los revisa el administrador en campo.
              </p>
              {pendingWithDifference > 0 ? (
                <p className="mt-2 text-xs font-semibold text-amber-700">
                  {pendingWithDifference} {pendingWithDifference === 1 ? 'línea pendiente' : 'líneas pendientes'} con diferencia.
                </p>
              ) : null}
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate">
              <input
                checked={onlyDifferences}
                className="size-4 rounded border-slate-300 text-primary focus:ring-primary"
                type="checkbox"
                onChange={(event) => setOnlyDifferences(event.target.checked)}
              />
              Solo con diferencia
            </label>
          </div>

          {counts.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1040px] text-left text-xs text-ink">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate">
                  <tr>
                    <th className="px-6 py-3">Fecha</th>
                    <th className="px-4 py-3">Centro</th>
                    <th className="px-4 py-3">Poza</th>
                    <th className="px-4 py-3">Categoría y calidad</th>
                    <th className="px-4 py-3 text-right">Esperado</th>
                    <th className="px-4 py-3 text-right">Observado</th>
                    <th className="px-4 py-3 text-right">Diferencia</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-6 py-3">Registrado por</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {counts.map((count) => (
                    <tr key={count.id} className="transition-colors hover:bg-slate-50/60">
                      <td className="whitespace-nowrap px-6 py-3.5 font-medium">{formatCuyDate(count.count_date)}</td>
                      <td className="px-4 py-3.5">{count.center.name}</td>
                      <td className="px-4 py-3.5 font-mono font-semibold">{count.pen_code}</td>
                      <td className="px-4 py-3.5">
                        <span className="font-medium text-slate-700">{cuyCategoryLabels[count.category]}</span>
                        <span className="block text-[11px] text-slate">{cuyQualityLabels[count.quality]}</span>
                      </td>
                      <td className="px-4 py-3.5 text-right">{count.expected}</td>
                      <td className="px-4 py-3.5 text-right">{count.observed}</td>
                      <td className={cn('px-4 py-3.5 text-right font-bold', count.difference < 0 ? 'text-red-700' : count.difference > 0 ? 'text-amber-700' : 'text-slate')}>
                        {count.difference === 0 ? '0' : formatSignedQuantity(count.difference)}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={cn('inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold', cuyCountStateTones[count.state])}>
                          {cuyCountStateLabels[count.state]}
                        </span>
                        {count.reviewed_by_name ? <span className="mt-1 block text-[11px] text-slate">Revisó {count.reviewed_by_name}</span> : null}
                      </td>
                      <td className="px-6 py-3.5">{count.author_name}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="px-6 py-12 text-center">
              <h3 className="text-sm font-semibold text-ink">Sin conteos</h3>
              <p className="mt-1 text-xs text-slate">Campo no registra conteos para el centro y el filtro seleccionados.</p>
            </div>
          )}
          <div className="border-t border-slate-100 px-6 py-3 text-xs text-slate">Mostrando {counts.length} líneas</div>
        </section>
      )}
    </div>
  )
}
