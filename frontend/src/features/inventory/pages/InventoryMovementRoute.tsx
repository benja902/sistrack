import { InventoryPageHeader } from '../components/InventoryPageHeader'
import { InventoryRequestState } from '../components/InventoryRequestState'
import { useInventorySource } from '../queries/inventory.queries'

import { CuyesKardexPage } from './CuyesKardexPage'
import { InventoryMovementPage } from './InventoryMovementPage'

/** Chooses the field Kardex (read-only) or the local flow according to the API's data source. */
export function InventoryMovementRoute() {
  const sourceQuery = useInventorySource()

  if (sourceQuery.isPending) {
    return (
      <div className="mx-auto flex w-full max-w-[1360px] flex-col gap-6">
        <InventoryPageHeader description="Consulta de movimientos." />
        <InventoryRequestState state="loading" />
      </div>
    )
  }
  if (sourceQuery.isError) {
    return (
      <div className="mx-auto flex w-full max-w-[1360px] flex-col gap-6">
        <InventoryPageHeader description="Consulta de movimientos." />
        <InventoryRequestState state="error" onRetry={() => sourceQuery.refetch()} />
      </div>
    )
  }

  return sourceQuery.data.data_source === 'campo' ? <CuyesKardexPage /> : <InventoryMovementPage />
}
