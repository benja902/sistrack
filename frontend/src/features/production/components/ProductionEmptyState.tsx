import { ClipboardX } from 'lucide-react'

import type { Center } from '@/components/layout/TopBar'
import { StatePanel } from '@/components/ui/StatePanel'

export function ProductionEmptyState({ center }: { center: Center }) {
  const message = center === 'Canchán'
    ? 'No existen registros de producción de leche para el centro Canchán.'
    : 'Aún no existen registros de producción de leche para el centro seleccionado.'

  return <StatePanel title="Sin registros de producción" description={message} icon={ClipboardX} className="min-h-[420px]" />
}
