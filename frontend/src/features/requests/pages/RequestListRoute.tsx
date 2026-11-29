import { useInventorySource } from '@/features/inventory/queries/inventory.queries'

import { RequestState } from '../components/RequestState'

import { CuySalesListPage } from './CuySalesListPage'
import { RequestListPage } from './RequestListPage'

/** Shows field sales (read-only) or the legacy local requests according to the API data source. */
export function RequestListRoute() {
  const sourceQuery = useInventorySource()

  if (sourceQuery.isPending) return <RequestState />
  if (sourceQuery.isError) return <RequestState onRetry={() => sourceQuery.refetch()} />
  return sourceQuery.data.data_source === 'campo' ? <CuySalesListPage /> : <RequestListPage />
}
