import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'

import type { AdminLayoutContext } from '@/components/layout/AdminLayout'

import { InventoryPageHeader } from '../components/InventoryPageHeader'
import { InventoryRequestState } from '../components/InventoryRequestState'
import { InventoryTabs } from '../components/InventoryTabs'
import {
  cuyCategoryLabels,
  cuyQualityLabels,
  formatCuyDate,
} from '../data/cuyes-campo.labels'
import { formatSignedQuantity } from '../data/inventory.selectors'
import { useCuyKardex } from '../queries/inventory.queries'

const centerCodes = { Kotosh: 'KOTOSH', Canchán: 'CANCHAN' } as const

export function CuyesKardexPage() {
  const { selectedCenter } = useOutletContext<AdminLayoutContext>()
  const [kindFilter, setKindFilter] = useState('ALL')

  const centerCode = selectedCenter === 'Todos los centros' ? undefined : centerCodes[selectedCenter]
  const kardexQuery = useCuyKardex(centerCode)
  const lines = kardexQuery.data ?? []
  const kinds = Array.from(new Map(lines.map((line) => [line.kind, line.kind_label])))
  const visible = kindFilter === 'ALL' ? lines : lines.filter((line) => line.kind === kindFilter)

  return (
    <div className="mx-auto flex w-full max-w-[1360px] flex-col gap-6">
      <InventoryPageHeader description="Kardex de campo: cada hecho que modificó las existencias. Solo consulta." />
      <InventoryTabs />

      {kardexQuery.isPending ? (
        <InventoryRequestState state="loading" />
      ) : kardexQuery.isError ? (
        <InventoryRequestState state="error" onRetry={() => kardexQuery.refetch()} />
      ) : (
        <section className="overflow-hidden rounded-xl border border-border-subtle bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-base font-semibold text-ink">Historial de movimientos</h2>
              <p className="mt-0.5 text-xs text-slate">Las más recientes primero. El saldo es el de la poza, categoría y calidad tras el movimiento.</p>
            </div>
            <label className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate">
              Tipo
              <select
                className="h-8 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium normal-case tracking-normal text-ink outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                value={kindFilter}
                onChange={(event) => setKindFilter(event.target.value)}
              >
                <option value="ALL">Todos los tipos</option>
                {kinds.map(([kind, label]) => <option key={kind} value={kind}>{label}</option>)}
              </select>
            </label>
          </div>

          {visible.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1040px] text-left text-xs text-ink">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate">
                  <tr>
                    <th className="px-6 py-3">Fecha</th>
                    <th className="px-4 py-3">Centro</th>
                    <th className="px-4 py-3">Poza</th>
                    <th className="px-4 py-3">Categoría y calidad</th>
                    <th className="px-4 py-3">Tipo</th>
                    <th className="px-4 py-3 text-right">Variación</th>
                    <th className="px-4 py-3 text-right">Saldo</th>
                    <th className="px-4 py-3">Motivo</th>
                    <th className="px-6 py-3">Registrado por</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visible.map((line) => (
                    <tr key={line.id} className="transition-colors hover:bg-slate-50/60">
                      <td className="whitespace-nowrap px-6 py-3.5 font-medium">{formatCuyDate(line.movement_date)}</td>
                      <td className="px-4 py-3.5">{line.center.name}</td>
                      <td className="px-4 py-3.5 font-mono font-semibold">{line.pen_code}</td>
                      <td className="px-4 py-3.5">
                        <span className="font-medium text-slate-700">{cuyCategoryLabels[line.category]}</span>
                        <span className="block text-[11px] text-slate">{cuyQualityLabels[line.quality]}</span>
                      </td>
                      <td className="px-4 py-3.5">{line.kind_label}</td>
                      <td className={`px-4 py-3.5 text-right font-bold ${line.delta < 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                        {formatSignedQuantity(line.delta)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-bold">{line.balance_after}</td>
                      <td className="px-4 py-3.5 text-slate-700">{line.reason}</td>
                      <td className="px-6 py-3.5">{line.actor_name}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="px-6 py-12 text-center">
              <h3 className="text-sm font-semibold text-ink">Sin movimientos</h3>
              <p className="mt-1 text-xs text-slate">Campo no registra movimientos para el centro y el filtro seleccionados.</p>
            </div>
          )}
          <div className="border-t border-slate-100 px-6 py-3 text-xs text-slate">Mostrando {visible.length} movimientos</div>
        </section>
      )}
    </div>
  )
}
