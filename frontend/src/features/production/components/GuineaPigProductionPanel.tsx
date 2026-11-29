import { ArrowRight, ClipboardX, PawPrint, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import type { Center } from '@/components/layout/TopBar'
import { DataTable, DataTableCell, DataTableHead } from '@/components/ui/DataTable'
import { StatePanel } from '@/components/ui/StatePanel'
import { Surface } from '@/components/ui/Surface'
import { TextField } from '@/components/ui/TextField'

import { toGuineaPigProductionData } from '../data/production.mapper'
import { useGuineaPigProductions } from '../queries/production.queries'
import { ProductionRequestState } from './ProductionRequestState'
import { ProductionSummaryCard } from './ProductionSummaryCard'

const centerCodes = {
  Kotosh: 'KOTOSH',
  Canchán: 'CANCHAN',
} as const

export function GuineaPigProductionPanel({ selectedCenter }: { selectedCenter: Center }) {
  const centerCode = selectedCenter === 'Todos los centros' ? undefined : centerCodes[selectedCenter]
  const productionQuery = useGuineaPigProductions(centerCode)
  const [query, setQuery] = useState('')

  const data = useMemo(
    () => (productionQuery.data ? toGuineaPigProductionData(productionQuery.data) : undefined),
    [productionQuery.data],
  )
  const visibleRecords = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase('es')
    return (data?.records ?? []).filter(
      (record) => !normalizedQuery || record.code.toLocaleLowerCase('es').includes(normalizedQuery),
    )
  }, [data, query])

  if (productionQuery.isPending) return <ProductionRequestState state="loading" />
  if (productionQuery.isError) {
    return <ProductionRequestState state="error" onRetry={() => productionQuery.refetch()} />
  }
  if (!data || data.records.length === 0) {
    return (
      <StatePanel
        title="Sin registros de producción"
        description="Aún no existen registros de producción de cuyes para el centro seleccionado."
        icon={ClipboardX}
        className="min-h-[420px]"
      />
    )
  }

  return (
    <>
      <section className="grid gap-4 sm:grid-cols-3" aria-label="Resumen de producción de cuyes">
        <ProductionSummaryCard
          eyebrow="Producción diaria"
          title="Cuyes producidos hoy"
          value={String(data.summary.todayQuantity)}
          unit="ejemplares"
          detail="Registrado hoy"
          icon={PawPrint}
          featured
        />
        <ProductionSummaryCard
          eyebrow="Acumulado reciente"
          title="Producción últimos 7 días"
          value={String(data.summary.weeklyQuantity)}
          unit="ejemplares"
          detail="Suman a la existencia del inventario"
          icon={PawPrint}
        />
        <ProductionSummaryCard
          eyebrow="Historial"
          title="Registros de producción"
          value={String(data.summary.registrations)}
          unit="registros"
          detail="Cada uno genera una entrada de inventario"
          icon={PawPrint}
          tone="success"
        />
      </section>

      <Surface className="overflow-hidden" aria-labelledby="guinea-pig-records-title">
        <div className="flex flex-col justify-between gap-3 border-b border-ui-border px-5 py-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <h2 id="guinea-pig-records-title" className="text-base font-semibold tracking-tight text-ui-ink">
              Registros de producción de cuyes
            </h2>
            <p className="mt-0.5 text-sm text-ui-muted">Cada registro suma ejemplares a la existencia de su categoría</p>
          </div>
          <label className="relative w-full sm:w-72">
            <span className="sr-only">Buscar por código de producción</span>
            <Search className="pointer-events-none absolute left-3 top-3 size-4 text-ui-muted" aria-hidden="true" />
            <TextField
              className="pl-9"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar por código..."
            />
          </label>
        </div>

        <div className="overflow-x-auto">
          <DataTable className="min-w-[860px]">
            <thead className="border-b border-ui-border bg-ui-canvas/60">
              <tr>
                <DataTableHead>Código</DataTableHead>
                <DataTableHead>Fecha</DataTableHead>
                <DataTableHead>Centro</DataTableHead>
                <DataTableHead>Categoría</DataTableHead>
                <DataTableHead>Cantidad</DataTableHead>
                <DataTableHead>Responsable de producción</DataTableHead>
                <DataTableHead className="text-right">Inventario</DataTableHead>
              </tr>
            </thead>
            <tbody className="divide-y divide-ui-border">
              {visibleRecords.map((record) => (
                <tr key={record.id} className="transition-colors hover:bg-ui-canvas/70">
                  <DataTableCell className="whitespace-nowrap font-mono text-xs font-semibold text-ui-brand">{record.code}</DataTableCell>
                  <DataTableCell className="whitespace-nowrap font-medium">{record.date}</DataTableCell>
                  <DataTableCell>{record.center}</DataTableCell>
                  <DataTableCell>{record.category}</DataTableCell>
                  <DataTableCell className="whitespace-nowrap font-semibold tabular-nums">{record.quantity} ejemplares</DataTableCell>
                  <DataTableCell>{record.responsible}</DataTableCell>
                  <DataTableCell className="text-right">
                    <Link
                      className="inline-flex items-center gap-1 font-semibold text-ui-brand hover:underline focus-visible:rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-brand"
                      to={`/inventario/movimientos/${record.inventoryMovementId}`}
                    >
                      Ver entrada
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </DataTableCell>
                </tr>
              ))}
            </tbody>
          </DataTable>
        </div>

        {visibleRecords.length === 0 ? <p className="p-8 text-center text-sm text-ui-muted">No se encontraron registros.</p> : null}
        <div className="border-t border-ui-border px-5 py-3 text-sm text-ui-muted sm:px-6">
          Mostrando {visibleRecords.length} de {data.records.length} registros
        </div>
      </Surface>
    </>
  )
}
