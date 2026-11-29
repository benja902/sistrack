import { ArrowRight, Package, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { Button } from '@/components/ui/Button'
import { DataTable, DataTableCell, DataTableHead } from '@/components/ui/DataTable'
import { Surface } from '@/components/ui/Surface'
import { TextField } from '@/components/ui/TextField'

import type { ProductionRecord } from '../types/production.types'
import { ProductionStatusBadge } from './ProductionStatusBadge'

const pageSize = 5

export function ProductionRecords({ records }: { records: ProductionRecord[] }) {
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)

  const filteredRecords = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase('es')
    return records.filter((record) => {
      const matchesQuery = !normalizedQuery || record.lotCode.toLocaleLowerCase('es').includes(normalizedQuery)
      return matchesQuery
    })
  }, [query, records])

  const maxPage = Math.max(0, Math.ceil(filteredRecords.length / pageSize) - 1)
  const currentPage = Math.min(page, maxPage)
  const visibleRecords = filteredRecords.slice(currentPage * pageSize, (currentPage + 1) * pageSize)

  const updateQuery = (value: string) => {
    setQuery(value)
    setPage(0)
  }

  return (
    <Surface className="overflow-hidden" aria-labelledby="production-records-title">
      <div className="flex items-center gap-3 border-b border-ui-border px-5 py-4 sm:px-6">
        <span className="grid size-9 place-items-center rounded-ui-sm bg-ui-brand-soft text-ui-brand">
          <Package className="size-[18px]" aria-hidden="true" />
        </span>
        <div>
          <h2 id="production-records-title" className="text-base font-semibold tracking-tight text-ui-ink">Registros de producción</h2>
          <p className="mt-0.5 text-sm text-ui-muted">Historial auditable de lotes generados</p>
        </div>
      </div>

      <div className="flex justify-end border-b border-ui-border px-5 py-3 sm:px-6">
        <label className="relative w-full sm:w-72">
          <span className="sr-only">Buscar por código de lote</span>
          <Search className="pointer-events-none absolute left-3 top-3 size-4 text-ui-muted" aria-hidden="true" />
          <TextField
            className="pl-9"
            type="search"
            value={query}
            onChange={(event) => updateQuery(event.target.value)}
            placeholder="Buscar por código de lote..."
          />
        </label>
      </div>

      <div className="hidden overflow-x-auto md:block">
        <DataTable className="min-w-[850px]">
          <thead className="border-b border-ui-border bg-ui-canvas/60">
            <tr>
              <DataTableHead>Fecha</DataTableHead>
              <DataTableHead>Centro</DataTableHead>
              <DataTableHead>Producto</DataTableHead>
              <DataTableHead>Cantidad</DataTableHead>
              <DataTableHead>Responsable de producción</DataTableHead>
              <DataTableHead>Estado / evento</DataTableHead>
              <DataTableHead className="text-right">Acción</DataTableHead>
            </tr>
          </thead>
          <tbody className="divide-y divide-ui-border">
            {visibleRecords.map((record) => (
              <tr key={record.id} className="transition-colors hover:bg-ui-canvas/70">
                <DataTableCell className="whitespace-nowrap font-medium">{record.date}</DataTableCell>
                <DataTableCell>{record.center}</DataTableCell>
                <DataTableCell>{record.product}</DataTableCell>
                <DataTableCell className="whitespace-nowrap font-semibold tabular-nums">{record.quantity.toFixed(1)} {record.unit}</DataTableCell>
                <DataTableCell>{record.responsible}</DataTableCell>
                <DataTableCell>
                  <div className="flex flex-col items-start gap-1">
                    <ProductionStatusBadge status={record.status} />
                    <span className="text-xs text-ui-muted">{record.event}</span>
                  </div>
                </DataTableCell>
                <DataTableCell className="text-right">
                  <Link className="inline-flex items-center gap-1 font-semibold text-ui-brand hover:underline focus-visible:rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-brand" to={`/produccion/${record.id}`}>
                    Ver detalle
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </DataTableCell>
              </tr>
            ))}
          </tbody>
        </DataTable>
      </div>

      <div className="divide-y divide-ui-border md:hidden">
        {visibleRecords.map((record) => (
          <article className="space-y-3 p-4" key={record.id}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="break-all font-mono text-xs font-semibold text-ui-brand">{record.lotCode}</p>
                <p className="mt-1 text-xs text-ui-muted">{record.date} · {record.center}</p>
              </div>
              <ProductionStatusBadge status={record.status} />
            </div>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-xs text-ui-muted">Producto</dt><dd className="mt-0.5 font-medium text-ui-ink">{record.product}</dd></div>
              <div><dt className="text-xs text-ui-muted">Cantidad</dt><dd className="mt-0.5 font-semibold text-ui-ink">{record.quantity.toFixed(1)} {record.unit}</dd></div>
              <div><dt className="text-xs text-ui-muted">Responsable de producción</dt><dd className="mt-0.5 text-ui-ink">{record.responsible}</dd></div>
              <div><dt className="text-xs text-ui-muted">Evento</dt><dd className="mt-0.5 text-ui-ink">{record.event}</dd></div>
            </dl>
            <Link className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-ui-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-ui-brand" to={`/produccion/${record.id}`}>
              Ver detalle <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </article>
        ))}
      </div>

      {visibleRecords.length === 0 ? <p className="p-8 text-center text-sm text-ui-muted">No se encontraron registros.</p> : null}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ui-border px-5 py-3 text-sm text-ui-muted sm:px-6">
        <span>Mostrando {visibleRecords.length} de {filteredRecords.length} registros</span>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={currentPage === 0}
            onClick={() => setPage((value) => Math.max(0, value - 1))}
          >Anterior</Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={currentPage >= maxPage}
            onClick={() => setPage((value) => Math.min(maxPage, value + 1))}
          >Siguiente</Button>
        </div>
      </div>
    </Surface>
  )
}
