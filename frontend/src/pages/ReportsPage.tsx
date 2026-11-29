import { FileBarChart } from 'lucide-react'

import { PageHeader } from '@/components/ui/PageHeader'
import { StatePanel } from '@/components/ui/StatePanel'

export function ReportsPage() {
  return (
    <div className="mx-auto flex w-full max-w-[1360px] flex-col gap-6">
      <PageHeader
        title="Reportes"
        description="Análisis por periodo y centro de la producción, los despachos, las incidencias y el inventario."
      />
      <StatePanel
        icon={FileBarChart}
        title="Reportes estará disponible pronto"
        description="Se construirá después de integrar el sistema de campo, para reutilizar sus métricas y sus informes en PDF."
      />
    </div>
  )
}
