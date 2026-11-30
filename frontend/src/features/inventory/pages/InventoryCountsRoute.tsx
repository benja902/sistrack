import { Navigate } from 'react-router-dom'

import { InventoryPageHeader } from '../components/InventoryPageHeader'
import { InventoryRequestState } from '../components/InventoryRequestState'
import { useInventorySource } from '../queries/inventory.queries'

import { CuyesCountsPage } from './CuyesCountsPage'

/** Physical counts only exist with field data; with the local flow this goes back to Existencias. */
export function InventoryCountsRoute() {
  const sourceQuery = useInventorySource()

  if (sourceQuery.isPending || sourceQuery.isError) {
    return (
      <div className="mx-auto flex w-full max-w-[1360px] flex-col gap-6">
        <InventoryPageHeader description="Consulta de conteos físicos." />
        <InventoryRequestState
          state={sourceQuery.isPending ? 'loading' : 'error'}
          onRetry={() => sourceQuery.refetch()}
        />
      </div>
    )
  }
  if (sourceQuery.data.data_source !== 'campo') return <Navigate to="/inventario" replace />
  return <CuyesCountsPage />
}
