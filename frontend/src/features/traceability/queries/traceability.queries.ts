import { useQuery } from '@tanstack/react-query'

import { fetchTraceabilityEvents, fetchTraceabilityReferences } from '../api/traceability.api'

export function useTraceabilityEvents(centerCode?: string, search?: string) {
  return useQuery({
    queryKey: ['traceability', centerCode ?? 'all', search ?? ''],
    queryFn: () => fetchTraceabilityEvents(centerCode, search),
    enabled: Boolean(search),
  })
}

export function useTraceabilityReferences(centerCode?: string, search?: string, enabled = true) {
  return useQuery({
    queryKey: ['traceability-references', centerCode ?? 'all', search ?? ''],
    queryFn: () => fetchTraceabilityReferences(centerCode, search),
    enabled,
    staleTime: 30_000,
  })
}
