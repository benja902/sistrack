import { ArrowLeft, Info, Plus, Trash2 } from 'lucide-react'
import { FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { cuyCategoryLabels, cuyQualityLabels } from '@/features/inventory/data/cuyes-campo.labels'
import { cuyQualities } from '@/features/inventory/types/cuyes-campo.types'

import { RequestState } from '../components/RequestState'
import { formatMoney, saleModeLabels } from '../data/cuyes-sales.labels'
import { useCreateCuySale, useCuySaleOptions } from '../queries/requests.queries'
import type { CuySaleItemCreate, SaleMode } from '../types/cuyes-sales.types'

type Line = { key: number; category: CuySaleItemCreate['category']; quality: CuySaleItemCreate['quality']; units: string; unitPrice: string }

const inputClass = 'h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary'
const labelClass = 'mb-1.5 block text-xs font-semibold text-ink'

function emptyLine(key: number): Line {
  return { key, category: 'HEMBRA', quality: 'A', units: '', unitPrice: '' }
}

export function CuySaleCreatePage() {
  const navigate = useNavigate()
  const optionsQuery = useCuySaleOptions()
  const createMutation = useCreateCuySale()
  const [centerId, setCenterId] = useState('')
  const [mode, setMode] = useState<SaleMode>('DIRECTO')
  const [pointId, setPointId] = useState('')
  const [clientName, setClientName] = useState('')
  const [clientReference, setClientReference] = useState('')
  const [clientContact, setClientContact] = useState('')
  const [currency, setCurrency] = useState<'PEN' | 'USD'>('PEN')
  const [reason, setReason] = useState('')
  const [lines, setLines] = useState<Line[]>([emptyLine(1)])

  if (optionsQuery.isPending) return <RequestState />
  if (optionsQuery.isError) return <RequestState onRetry={() => optionsQuery.refetch()} />
  const { centers, points } = optionsQuery.data

  const total = lines.reduce((sum, line) => sum + (Number(line.units) || 0) * (Number(line.unitPrice) || 0), 0)
  const animals = lines.reduce((sum, line) => sum + (Number(line.units) || 0), 0)

  function updateLine(key: number, patch: Partial<Line>) {
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)))
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    createMutation.mutate({
      center_id: centerId,
      mode,
      point_id: mode === 'PUNTO' ? pointId : null,
      client_name: clientName,
      client_reference: clientReference,
      client_contact: clientContact,
      currency,
      reason,
      items: lines.map((line) => ({
        category: line.category,
        quality: line.quality,
        units: Number(line.units),
        unit_price: Number(line.unitPrice).toFixed(2),
      })),
    }, { onSuccess: (sale) => navigate(`/solicitudes/${sale.id}`) })
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <Link className="inline-flex w-fit items-center gap-1.5 text-xs font-semibold text-primary hover:underline" to="/solicitudes"><ArrowLeft className="size-4" aria-hidden="true" /> Volver a ventas</Link>
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">Cuyes</p>
        <h1 className="mt-1 text-2xl font-bold text-ink">Nueva venta</h1>
        <p className="mt-1 text-sm text-slate">Se registra en campo. Campo valida la orden y avisa a los galponeros del centro.</p>
      </header>

      <form className="flex flex-col gap-6 rounded-xl border border-border-subtle bg-white p-6 shadow-sm" onSubmit={submit}>
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="sm:col-span-2"><span className={labelClass}>Cliente</span><input className={inputClass} maxLength={150} minLength={2} required value={clientName} onChange={(event) => setClientName(event.target.value)} /></label>
          <label><span className={labelClass}>Documento o referencia (opcional)</span><input className={inputClass} maxLength={100} value={clientReference} onChange={(event) => setClientReference(event.target.value)} /></label>
          <label><span className={labelClass}>Contacto (opcional)</span><input className={inputClass} maxLength={100} value={clientContact} onChange={(event) => setClientContact(event.target.value)} /></label>
          <label><span className={labelClass}>Centro</span>
            <select aria-label="Centro" className={inputClass} required value={centerId} onChange={(event) => setCenterId(event.target.value)}>
              <option value="">Seleccionar centro</option>
              {centers.map((center) => <option key={center.id} value={center.id}>{center.name}</option>)}
            </select>
          </label>
          <label><span className={labelClass}>Moneda</span>
            <select aria-label="Moneda" className={inputClass} value={currency} onChange={(event) => setCurrency(event.target.value as 'PEN' | 'USD')}>
              <option value="PEN">Soles (PEN)</option>
              <option value="USD">Dólares (USD)</option>
            </select>
          </label>
          <label><span className={labelClass}>Modalidad</span>
            <select aria-label="Modalidad" className={inputClass} value={mode} onChange={(event) => setMode(event.target.value as SaleMode)}>
              <option value="DIRECTO">{saleModeLabels.DIRECTO}</option>
              <option value="PUNTO">{saleModeLabels.PUNTO}</option>
            </select>
          </label>
          {mode === 'PUNTO' ? (
            <label><span className={labelClass}>Punto de venta</span>
              <select aria-label="Punto de venta" className={inputClass} required value={pointId} onChange={(event) => setPointId(event.target.value)}>
                <option value="">Seleccionar punto</option>
                {points.map((point) => <option key={point.id} value={point.id}>{point.name}</option>)}
              </select>
            </label>
          ) : null}
        </div>

        <fieldset className="rounded-lg border border-slate-200 p-4">
          <legend className="px-1 text-xs font-semibold text-ink">Ejemplares y precios</legend>
          <div className="flex flex-col gap-3">
            {lines.map((line) => (
              <div key={line.key} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_90px_110px_auto]">
                <label><span className={labelClass}>Categoría</span>
                  <select aria-label="Categoría" className={inputClass} value={line.category} onChange={(event) => updateLine(line.key, { category: event.target.value as Line['category'] })}>
                    <option value="HEMBRA">{cuyCategoryLabels.HEMBRA}</option>
                    <option value="MACHO">{cuyCategoryLabels.MACHO}</option>
                  </select>
                </label>
                <label><span className={labelClass}>Calidad</span>
                  <select aria-label="Calidad" className={inputClass} value={line.quality} onChange={(event) => updateLine(line.key, { quality: event.target.value as Line['quality'] })}>
                    {cuyQualities.map((quality) => <option key={quality} value={quality}>{cuyQualityLabels[quality]}</option>)}
                  </select>
                </label>
                <label><span className={labelClass}>Cantidad</span><input aria-label="Cantidad" className={inputClass} min="1" required step="1" type="number" value={line.units} onChange={(event) => updateLine(line.key, { units: event.target.value })} /></label>
                <label><span className={labelClass}>Precio unitario</span><input aria-label="Precio unitario" className={inputClass} min="0.01" required step="0.01" type="number" value={line.unitPrice} onChange={(event) => updateLine(line.key, { unitPrice: event.target.value })} /></label>
                <button aria-label="Quitar línea" className="grid size-10 place-items-center rounded-lg border border-slate-200 text-slate hover:bg-slate-50 disabled:opacity-40" disabled={lines.length === 1} type="button" onClick={() => setLines((current) => current.filter((item) => item.key !== line.key))}><Trash2 className="size-4" aria-hidden="true" /></button>
              </div>
            ))}
          </div>
          <button className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline" type="button" onClick={() => setLines((current) => [...current, emptyLine(Math.max(...current.map((line) => line.key)) + 1)])}><Plus className="size-4" aria-hidden="true" /> Agregar línea</button>
          <p className="mt-4 text-sm text-slate">{animals} ejemplares · Total <strong className="text-ink">{formatMoney(total.toFixed(2), currency)}</strong></p>
        </fieldset>

        <label><span className={labelClass}>Motivo de la venta</span><input className={inputClass} maxLength={500} minLength={3} placeholder="Ej.: pedido por teléfono" required value={reason} onChange={(event) => setReason(event.target.value)} /></label>

        <div className="flex gap-2 rounded-lg border border-blue-100 bg-blue-50 p-3 text-xs text-blue-900"><Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" /><p>Crear la venta no reserva ni descuenta animales. El galponero confirma la disponibilidad en campo; después se registran el pago y la entrega.</p></div>
        {createMutation.isError ? <p className="text-sm font-medium text-red-600">{createMutation.error.message}</p> : null}
        <div className="flex justify-end gap-3"><Link className="inline-flex h-10 items-center rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-700" to="/solicitudes">Cancelar</Link><button className="h-10 rounded-lg bg-primary px-5 text-sm font-semibold text-white disabled:opacity-60" disabled={createMutation.isPending} type="submit">{createMutation.isPending ? 'Enviando a campo...' : 'Crear venta'}</button></div>
      </form>
    </div>
  )
}
