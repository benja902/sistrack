import { useInventorySource } from '@/features/inventory/queries/inventory.queries'

import { RequestState } from '../components/RequestState'

import { CuySaleDetailPage } from './CuySaleDetailPage'
import { RequestDetailPage } from './RequestDetailPage'

export function RequestDetailRoute() {
  const sourceQuery = useInventorySource()

  if (sourceQuery.isPending) return <RequestState />
  if (sourceQuery.isError) return <RequestState onRetry={() => sourceQuery.refetch()} />
  return sourceQuery.data.data_source === 'campo' ? <CuySaleDetailPage /> : <RequestDetailPage />
}
