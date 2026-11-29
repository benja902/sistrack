import { AlertCircle, LoaderCircle, RefreshCw } from 'lucide-react'

import { Button } from '@/components/ui/Button'
import { StatePanel } from '@/components/ui/StatePanel'

type ProductionRequestStateProps = {
  state: 'loading' | 'error'
  onRetry?: () => void
}

export function ProductionRequestState({ state, onRetry }: ProductionRequestStateProps) {
  const loading = state === 'loading'
  const Icon = loading ? LoaderCircle : AlertCircle

  return <StatePanel
    title={loading ? 'Cargando producción' : 'No se pudo cargar la producción'}
    description={loading ? 'Consultando los registros disponibles.' : 'Comprueba la conexión con la API e inténtalo nuevamente.'}
    icon={Icon}
    tone={loading ? 'brand' : 'danger'}
    loading={loading}
    className="min-h-[360px]"
    action={!loading && onRetry ? <Button variant="brand" size="md" onClick={onRetry}><RefreshCw className="size-4" aria-hidden="true" />Reintentar</Button> : undefined}
  />
}
