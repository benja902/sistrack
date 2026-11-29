import { Navigate } from 'react-router-dom'

import { useInventorySource } from '@/features/inventory/queries/inventory.queries'

import { RequestState } from '../components/RequestState'

import { RequestCreatePage } from './RequestCreatePage'

/** Creating requests is a local flow: with field data the sales are registered in field. */
export function RequestCreateRoute() {
  const sourceQuery = useInventorySource()

  if (sourceQuery.isPending) return <RequestState />
  if (sourceQuery.isError) return <RequestState onRetry={() => sourceQuery.refetch()} />
  if (sourceQuery.data.data_source === 'campo') return <Navigate to="/solicitudes" replace />
  return <RequestCreatePage />
}
