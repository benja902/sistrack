import { useInventorySource } from '@/features/inventory/queries/inventory.queries'

import { RequestState } from '../components/RequestState'

import { CuySaleCreatePage } from './CuySaleCreatePage'
import { RequestCreatePage } from './RequestCreatePage'

/** Local flow, or with field data a sale created through field's API (it validates and notifies). */
export function RequestCreateRoute() {
  const sourceQuery = useInventorySource()

  if (sourceQuery.isPending) return <RequestState />
  if (sourceQuery.isError) return <RequestState onRetry={() => sourceQuery.refetch()} />
  return sourceQuery.data.data_source === 'campo' ? <CuySaleCreatePage /> : <RequestCreatePage />
}
