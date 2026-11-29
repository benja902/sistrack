import { InventoryPageHeader } from '../components/InventoryPageHeader'
import { InventoryRequestState } from '../components/InventoryRequestState'
import { useInventorySource } from '../queries/inventory.queries'

import { CuyesBalancesPage } from './CuyesBalancesPage'
import { InventoryExistencePage } from './InventoryExistencePage'

/** Chooses the field (read-only) or the local flow according to the API's data source. */
export function InventoryExistenceRoute() {
  const sourceQuery = useInventorySource()

  if (sourceQuery.isPending) {
    return (
      <div className="mx-auto flex w-full max-w-[1360px] flex-col gap-6">
        <InventoryPageHeader description="Consulta de existencias." />
        <InventoryRequestState state="loading" />
      </div>
    )
  }
  if (sourceQuery.isError) {
    return (
      <div className="mx-auto flex w-full max-w-[1360px] flex-col gap-6">
        <InventoryPageHeader description="Consulta de existencias." />
        <InventoryRequestState state="error" onRetry={() => sourceQuery.refetch()} />
      </div>
    )
  }

  return sourceQuery.data.data_source === 'campo' ? <CuyesBalancesPage /> : <InventoryExistencePage />
}
