import { Ban, Truck } from 'lucide-react'
import { FormEvent, useState } from 'react'

import { useAssignCuySaleDriver, useCancelCuySale, useCuySaleDrivers } from '../queries/requests.queries'
import type { CuySaleDetailApi, SaleState } from '../types/cuyes-sales.types'

// Same rules field applies: it rejects anything else, but offering only valid actions avoids errors.
const DRIVER_STATES: SaleState[] = ['PAGADO', 'EN_PREPARACION']
const NOT_CANCELLABLE: SaleState[] = ['EN_RUTA', 'EN_PUNTO', 'ENTREGADO', 'CANCELADO', 'RECHAZADO']

const inputClass = 'h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary'
const labelClass = 'mb-1.5 block text-xs font-semibold text-ink'

function DriverForm({ sale }: { sale: CuySaleDetailApi }) {
  const driversQuery = useCuySaleDrivers(sale.id, true)
  const assignMutation = useAssignCuySaleDriver(sale.id)
  const [driverId, setDriverId] = useState('')
  const [reason, setReason] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    assignMutation.mutate(
      { driver_id: driverId, reason, expected_version: sale.version },
      { onSuccess: () => setReason('') },
    )
  }

  return (
    <form className="rounded-xl border border-border-subtle bg-white p-5 shadow-sm" onSubmit={submit}>
      <div className="flex items-center gap-2"><Truck className="size-4 text-primary" aria-hidden="true" /><h2 className="text-sm font-semibold text-ink">Conductor del traslado</h2></div>
      <p className="mt-1 text-xs text-slate">
        {sale.driver_name ? `Asignado: ${sale.driver_name}. Puedes cambiarlo antes de la salida.` : 'La venta está pagada y va a un punto de venta: asigna quién la lleva.'}
      </p>
      {driversQuery.isSuccess && driversQuery.data.length === 0 ? (
        <p className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate">Campo no tiene conductores con rol de transporte vigente en este centro.</p>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label><span className={labelClass}>Conductor</span>
            <select aria-label="Conductor" className={inputClass} required value={driverId} onChange={(event) => setDriverId(event.target.value)}>
              <option value="">Seleccionar conductor</option>
              {driversQuery.data?.map((driver) => <option key={driver.id} value={driver.id}>{driver.name}</option>)}
            </select>
          </label>
          <label><span className={labelClass}>Motivo</span><input aria-label="Motivo de la asignación" className={inputClass} maxLength={500} minLength={3} required value={reason} onChange={(event) => setReason(event.target.value)} /></label>
        </div>
      )}
      {assignMutation.isError ? <p className="mt-3 text-sm font-medium text-red-600">{assignMutation.error.message}</p> : null}
      {assignMutation.isSuccess ? <p className="mt-3 text-sm font-medium text-emerald-700">Conductor asignado en campo.</p> : null}
      <div className="mt-4 flex justify-end"><button className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-white disabled:opacity-60" disabled={assignMutation.isPending || !driversQuery.data?.length} type="submit">{assignMutation.isPending ? 'Enviando a campo...' : 'Asignar conductor'}</button></div>
    </form>
  )
}

function CancelForm({ sale }: { sale: CuySaleDetailApi }) {
  const cancelMutation = useCancelCuySale(sale.id)
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [treatment, setTreatment] = useState('')
  const paid = sale.paid_amount !== null

  function submit(event: FormEvent) {
    event.preventDefault()
    cancelMutation.mutate({ reason, payment_treatment: treatment, expected_version: sale.version })
  }

  if (!open) {
    return (
      <div className="flex justify-end">
        <button className="inline-flex h-10 items-center gap-2 rounded-lg border border-red-200 px-4 text-sm font-semibold text-red-700 hover:bg-red-50" type="button" onClick={() => setOpen(true)}>
          <Ban className="size-4" aria-hidden="true" /> Cancelar venta
        </button>
      </div>
    )
  }

  return (
    <form className="rounded-xl border border-red-200 bg-red-50/40 p-5" onSubmit={submit}>
      <h2 className="text-sm font-semibold text-red-800">Cancelar la venta</h2>
      <p className="mt-1 text-xs text-red-900">Campo libera la reserva. Esta acción no se puede deshacer y no repone animales de una venta que ya salió.</p>
      <div className="mt-4 grid gap-4">
        <label><span className={labelClass}>Motivo de la cancelación</span><input aria-label="Motivo de la cancelación" className={inputClass} maxLength={500} minLength={3} required value={reason} onChange={(event) => setReason(event.target.value)} /></label>
        {paid ? (
          <label><span className={labelClass}>Qué se hará con el pago ya validado</span><input aria-label="Tratamiento del pago" className={inputClass} maxLength={500} placeholder="Ej.: devolución por Yape el 02/10" required value={treatment} onChange={(event) => setTreatment(event.target.value)} /></label>
        ) : null}
      </div>
      {cancelMutation.isError ? <p className="mt-3 text-sm font-medium text-red-600">{cancelMutation.error.message}</p> : null}
      <div className="mt-4 flex justify-end gap-3">
        <button className="h-10 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700" type="button" onClick={() => setOpen(false)}>Volver</button>
        <button className="h-10 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white disabled:opacity-60" disabled={cancelMutation.isPending} type="submit">{cancelMutation.isPending ? 'Enviando a campo...' : 'Confirmar cancelación'}</button>
      </div>
    </form>
  )
}

export function CuySaleActions({ sale }: { sale: CuySaleDetailApi }) {
  const canAssignDriver = sale.mode === 'PUNTO' && DRIVER_STATES.includes(sale.state)
  const canCancel = !NOT_CANCELLABLE.includes(sale.state)

  if (!canAssignDriver && !canCancel) return null

  return (
    <section aria-label="Acciones de administración" className="flex flex-col gap-4">
      {canAssignDriver ? <DriverForm key={`${sale.id}-${sale.version}`} sale={sale} /> : null}
      {canCancel ? <CancelForm sale={sale} /> : null}
    </section>
  )
}
