import { AiAssistantPanel } from '@/features/ai/components/AiAssistantPanel'
import { AlertCircle, ArrowRight, GitBranch, LoaderCircle, Search, Sparkles, UserRound } from 'lucide-react'
import { type FormEvent, useEffect, useMemo, useState } from 'react'
import { useOutletContext, useSearchParams } from 'react-router-dom'

import type { AdminLayoutContext } from '@/components/layout/AdminLayout'
import { useAuth } from '@/features/auth/useAuth'

import '@xyflow/react/dist/style.css'

import { TraceabilityMap } from '../components/TraceabilityMap'
import {
  areaStyles,
  eventArea,
  eventLabels,
} from '../components/traceability-map.config'
import { useTraceabilityEvents, useTraceabilityReferences } from '../queries/traceability.queries'
import type { TraceabilityEvent, TraceabilityReference } from '../types/traceability.types'

const centerCodes = { Kotosh: 'KOTOSH', Canchán: 'CANCHAN' } as const
const dateTime = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short' })

function metadataRows(event: TraceabilityEvent) {
  const ignored = new Set(['dispatch_id', 'reception_id'])
  return Object.entries(event.event_metadata ?? {}).filter(
    ([key, value]) => !ignored.has(key) && value !== null && typeof value !== 'object',
  )
}

export function TraceabilityPage() {
  const { user } = useAuth()
  const canUseAi = user?.role.code === 'ADMINISTRADOR'
  const { selectedCenter } = useOutletContext<AdminLayoutContext>()
  const [params, setParams] = useSearchParams()
  const initialSearch = params.get('lote') ?? params.get('referencia') ?? ''
  const [input, setInput] = useState(initialSearch)
  const [search, setSearch] = useState(initialSearch)
  const [pickerOpen, setPickerOpen] = useState(!initialSearch)
  const [referenceFilter, setReferenceFilter] = useState(initialSearch.trim())
  const [selected, setSelected] = useState<TraceabilityEvent | null>(null)
  const [sideView, setSideView] = useState<'detail' | 'assistant'>('detail')
  const centerCode = selectedCenter === 'Todos los centros' ? undefined : centerCodes[selectedCenter]
  const query = useTraceabilityEvents(centerCode, search || undefined)
  const references = useTraceabilityReferences(centerCode, referenceFilter, pickerOpen)

  useEffect(() => {
    const timer = window.setTimeout(() => setReferenceFilter(input.trim()), 300)
    return () => window.clearTimeout(timer)
  }, [input])

  useEffect(() => {
    if (!query.data?.length) {
      setSelected(null)
      return
    }
    setSelected((current) => query.data.find((item) => item.id === current?.id) ?? query.data[0])
  }, [query.data])

  const areas = useMemo(() => [...new Set((query.data ?? []).map(eventArea))], [query.data])

  function submit(event: FormEvent) {
    event.preventDefault()
    const value = input.trim()
    if (!value) {
      setSearch('')
      setPickerOpen(true)
      setParams({})
      return
    }
    const exactMatch = references.data?.find((item) => item.code.toUpperCase() === value.toUpperCase())
    if (exactMatch) {
      selectReference(exactMatch.code)
      return
    }
    if (references.data?.length && referenceFilter.toUpperCase() === value.toUpperCase()) {
      setPickerOpen(true)
      return
    }
    setSearch(value)
    setPickerOpen(false)
    setParams(value ? { referencia: value } : {})
  }

  function selectReference(value: string) {
    setInput(value)
    setSearch(value)
    setPickerOpen(false)
    setParams({ referencia: value })
  }

  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-6">
      <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">Historial operativo</p>
          <h1 className="mt-1 text-2xl font-bold">Trazabilidad transdisciplinaria</h1>
          <p className="mt-1 max-w-3xl text-sm text-slate">Busca una referencia o un producto y sigue su recorrido entre las áreas de la operación.</p>
        </div>
        {query.data?.length ? <div className="flex flex-wrap gap-2">{areas.map((area) => <span className="rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider" key={area} style={{ background: areaStyles[area].soft, color: areaStyles[area].color }}>{areaStyles[area].label}</span>)}</div> : null}
      </header>

      <section className="rounded-2xl border border-border-subtle bg-white p-4 shadow-sm">
        <form className="flex flex-col gap-2 sm:flex-row" onSubmit={submit}>
          <label className="relative flex-1"><span className="sr-only">Buscar referencia o producto</span><Search className="absolute left-3 top-2.5 size-4 text-slate" aria-hidden="true" /><input className="h-9 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" placeholder="Busca por código de lote, despacho, incidencia o producto" value={input} onChange={(event) => { setInput(event.target.value); setPickerOpen(true) }} onFocus={() => setPickerOpen(true)} /></label>
          <button className="h-9 rounded-lg bg-primary px-5 text-xs font-semibold text-white shadow-sm transition hover:bg-primary-container" type="submit">Ver recorrido</button>
        </form>
        {pickerOpen ? <ReferencePicker references={references.data ?? []} isPending={references.isPending} isError={references.isError} filter={referenceFilter} onSelect={selectReference} onRetry={() => references.refetch()} /> : <button className="mt-3 text-xs font-semibold text-primary hover:underline" onClick={() => setPickerOpen(true)} type="button">Explorar otras referencias</button>}
      </section>

      {!search ? (
        <section className="grid min-h-[250px] place-items-center rounded-2xl border border-border-subtle bg-white p-8 text-center shadow-sm">
          <div className="max-w-xl">
            <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-blue-50 text-primary"><GitBranch className="size-7" /></span>
            <h2 className="mt-4 text-lg font-bold">Elige una referencia para ver su recorrido</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate">Busca por producto o código, o selecciona una de las referencias recientes que aparecen arriba.</p>
          </div>
        </section>
      ) : query.isPending ? (
        <section className="grid min-h-[500px] place-items-center rounded-2xl border border-border-subtle bg-white"><div className="text-center"><LoaderCircle className="mx-auto size-8 animate-spin text-primary" /><p className="mt-3 text-sm text-slate">Construyendo el mapa del recorrido...</p></div></section>
      ) : query.isError ? (
        <section className="grid min-h-[500px] place-items-center rounded-2xl border border-red-200 bg-white text-center"><div><AlertCircle className="mx-auto size-8 text-red-500" /><p className="mt-3 text-sm font-semibold">No se pudo consultar la trazabilidad.</p><button className="mt-4 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white" onClick={() => query.refetch()} type="button">Reintentar</button></div></section>
      ) : query.data.length === 0 ? (
        <section className="grid min-h-[300px] place-items-center rounded-2xl border border-border-subtle bg-white p-6 text-center"><div><GitBranch className="mx-auto size-10 text-slate-400" /><h2 className="mt-3 font-semibold">Sin eventos relacionados</h2><p className="mt-1 text-sm text-slate">Prueba con una referencia de la lista o busca otro producto.</p><button className="mt-4 text-xs font-semibold text-primary hover:underline" onClick={() => setPickerOpen(true)} type="button">Ver referencias</button></div></section>
      ) : (
        <>
          <section className="grid gap-4 rounded-2xl border border-border-subtle bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
            <Summary label="Referencia consultada" value={search || 'Actividad reciente'} mono />
            <Summary label="Producto y centro" value={`${query.data[0].product?.name ?? 'Operación'} · ${query.data[0].center.name}`} />
            <Summary label="Eventos encontrados" value={`${query.data.length} eventos históricos`} />
            <Summary label="Áreas participantes" value={`${areas.length} disciplinas/áreas`} />
          </section>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_390px]">
            <TraceabilityMap events={query.data} selectedId={selected?.id ?? null} onSelect={setSelected} />
            <aside className="min-w-0 overflow-hidden rounded-2xl border border-border-subtle bg-white shadow-sm xl:h-[590px]" aria-label="Panel del evento seleccionado">
              <div className="flex gap-1 border-b border-border-subtle bg-white p-2">
                <button aria-pressed={sideView === 'detail'} className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${sideView === 'detail' ? 'bg-blue-50 text-primary' : 'text-slate hover:bg-slate-50'}`} onClick={() => setSideView('detail')} type="button">Detalle del evento</button>
                {canUseAi ? <button aria-pressed={sideView === 'assistant'} className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${sideView === 'assistant' ? 'bg-blue-50 text-primary' : 'text-slate hover:bg-slate-50'}`} onClick={() => setSideView('assistant')} type="button"><Sparkles className="size-3.5" aria-hidden="true" />Asistente</button> : null}
              </div>
              <div className={`${sideView === 'detail' || !canUseAi ? '' : 'hidden'} xl:h-[536px] xl:overflow-y-auto`}><EventDetail event={selected} /></div>
              {canUseAi && selected ? <div className={`${sideView === 'assistant' ? '' : 'hidden'} xl:h-[536px] xl:overflow-y-auto`}><AiAssistantPanel contextType="traceability" contextId={selected.id} contextLabel={`${search} · ${eventLabels[selected.event_type] ?? selected.event_type}`} revision={query.dataUpdatedAt} explain explainLabel="Explicar recorrido" embedded /></div> : null}
            </aside>
          </div>
          <p className="text-center text-xs text-slate">Arrastra el mapa, utiliza el zoom y selecciona cualquier evento para inspeccionar su evidencia.</p>
        </>
      )}
    </div>
  )
}

const referenceLabels: Record<TraceabilityReference['kind'], string> = {
  production: 'Lote de producción',
  request: 'Solicitud',
  dispatch: 'Despacho',
  incident: 'Incidencia',
}

function ReferencePicker({ references, isPending, isError, filter, onSelect, onRetry }: {
  references: TraceabilityReference[]
  isPending: boolean
  isError: boolean
  filter: string
  onSelect: (code: string) => void
  onRetry: () => void
}) {
  return <div className="mt-4 border-t border-slate-100 pt-4">
    <div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-xs font-bold uppercase tracking-wider text-slate">{filter ? 'Resultados de búsqueda' : 'Referencias recientes'}</h2><span className="text-xs text-slate">{references.length} referencias</span></div>
    {isPending ? <p className="flex items-center gap-2 text-xs text-slate"><LoaderCircle className="size-4 animate-spin" />Cargando referencias...</p>
      : isError ? <p className="text-xs text-red-600">No se pudieron cargar las referencias. <button className="font-semibold underline" onClick={onRetry} type="button">Reintentar</button></p>
      : references.length === 0 ? <p className="text-xs text-slate">No hay referencias para esta búsqueda y centro. Prueba otro producto o código.</p>
        : <ul className="grid max-h-64 gap-2 overflow-y-auto sm:grid-cols-2 xl:grid-cols-3">{references.map((reference) => <li key={`${reference.kind}-${reference.code}`}><button className="flex h-full w-full items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 py-2 text-left transition hover:border-primary hover:bg-blue-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary" onClick={() => onSelect(reference.code)} type="button"><span className="min-w-0"><span className="block truncate font-mono text-xs font-bold text-primary">{reference.code}</span><span className="mt-0.5 block truncate text-xs text-ink">{reference.product_name} · {reference.center_name}</span><span className="mt-0.5 block text-[10px] text-slate">{referenceLabels[reference.kind]}</span></span><ArrowRight className="size-4 shrink-0 text-slate" aria-hidden="true" /></button></li>)}</ul>}
  </div>
}

function Summary({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return <div><p className="text-[10px] font-bold uppercase tracking-wider text-slate">{label}</p><p className={`mt-1 text-sm font-bold ${mono ? 'font-mono text-primary' : 'text-ink'}`}>{value}</p></div>
}

function EventDetail({ event }: { event: TraceabilityEvent | null }) {
  if (!event) return <div className="p-5" />
  const area = eventArea(event)
  return (
    <div className="p-5">
      <div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: areaStyles[area].color }}>{areaStyles[area].label}</p><h2 className="mt-1 text-lg font-bold">{eventLabels[event.event_type] ?? event.event_type}</h2></div><span className="size-3 shrink-0 rounded-full" style={{ background: areaStyles[area].color }} /></div>
      <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm leading-relaxed text-slate-700">{event.description}</p>
      <dl className="mt-5 space-y-4 text-xs">
        <Detail label="Fecha y hora" value={dateTime.format(new Date(event.occurred_at))} />
        <Detail label="Módulo fuente" value={areaStyles[area].label} />
        <div><dt className="font-bold uppercase tracking-wider text-slate">Usuario registrador</dt><dd className="mt-1 inline-flex items-center gap-2 text-sm text-ink"><UserRound className="size-4 text-primary" />{event.recorded_by_user.full_name}</dd></div>
        <Detail label="Actor físico / custodia" value={event.operational_actor?.full_name ?? 'No corresponde a este evento'} />
        <Detail label="Centro y producto" value={`${event.center.name} · ${event.product?.name ?? 'Sin producto asociado'}`} />
      </dl>
      {metadataRows(event).length ? <div className="mt-5 border-t border-slate-100 pt-4"><h3 className="text-xs font-bold uppercase tracking-wider text-slate">Datos del evento</h3><div className="mt-3 grid gap-2">{metadataRows(event).map(([key, value]) => <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 text-xs" key={key}><span className="text-slate">{key.replaceAll('_', ' ')}</span><strong className="text-right text-ink">{String(value)}</strong></div>)}</div></div> : null}
    </div>
  )
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div><dt className="font-bold uppercase tracking-wider text-slate">{label}</dt><dd className="mt-1 text-sm text-ink">{value}</dd></div>
}
