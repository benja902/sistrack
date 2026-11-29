import { BarChart3, Droplets, GitBranch, PackageCheck } from 'lucide-react'
import { Link, useOutletContext } from 'react-router-dom'

import type { AdminLayoutContext } from '@/components/layout/AdminLayout'
import { buttonStyles } from '@/components/ui/button.styles'
import { PageHeader } from '@/components/ui/PageHeader'
import { cn } from '@/utils/cn'

import { ProductionChart } from '../components/ProductionChart'
import { ProductionEmptyState } from '../components/ProductionEmptyState'
import { ProductionRecords } from '../components/ProductionRecords'
import { ProductionRequestState } from '../components/ProductionRequestState'
import { ProductionSummaryCard } from '../components/ProductionSummaryCard'
import { toProductionListData } from '../data/production.mapper'
import { useMilkProductions } from '../queries/production.queries'

const centerCodes = {
  Kotosh: 'KOTOSH',
  Canchán: 'CANCHAN',
} as const

export function ProductionListPage() {
  const { selectedCenter } = useOutletContext<AdminLayoutContext>()
  const centerCode = selectedCenter === 'Todos los centros' ? undefined : centerCodes[selectedCenter]
  const productionQuery = useMilkProductions(centerCode)
  const data = productionQuery.data
    ? toProductionListData(productionQuery.data, selectedCenter)
    : undefined

  return (
    <div className="-mx-4 -my-6 min-h-[calc(100vh-4rem)] bg-ui-canvas px-4 py-6 font-ui text-ui-ink sm:-mx-6 sm:px-6 lg:-mx-8 lg:-my-8 lg:px-8 lg:py-8">
      <div className="mx-auto flex w-full max-w-[1360px] flex-col gap-6 lg:gap-7">
        <PageHeader
          title="Producción"
          description="Consulta y seguimiento de la producción registrada."
          action={data && data.records.length > 0 ? (
            <Link className={cn(buttonStyles({ variant: 'secondary', size: 'md' }), 'w-fit')} to="/trazabilidad">
              <GitBranch className="size-4 text-ui-brand" aria-hidden="true" />
              Consultar trazabilidad
            </Link>
          ) : undefined}
        />

        {productionQuery.isPending ? (
          <ProductionRequestState state="loading" />
        ) : productionQuery.isError ? (
          <ProductionRequestState state="error" onRetry={() => productionQuery.refetch()} />
        ) : !data || data.records.length === 0 ? (
          <ProductionEmptyState center={selectedCenter} />
        ) : (
          <>
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Resumen de producción">
              <div className="sm:col-span-2">
                <ProductionSummaryCard
                  eyebrow="Producción diaria"
                  title="Producción de leche hoy"
                  value={data.summary.todayQuantity.toFixed(1)}
                  unit="L"
                  detail="Registrado hoy"
                  status="Al día"
                  icon={Droplets}
                  featured
                />
              </div>
              <ProductionSummaryCard
                eyebrow="Acumulado reciente"
                title="Producción últimos 7 días"
                value={data.summary.weeklyQuantity.toFixed(1)}
                unit="L"
                detail={`Promedio diario: ${data.summary.dailyAverage.toFixed(1)} L`}
                icon={BarChart3}
              />
              <ProductionSummaryCard
                eyebrow="Control de lotes"
                title="Lotes generados"
                value={String(data.summary.generatedLots)}
                unit="lotes trazables"
                detail="Últimos 7 días"
                icon={PackageCheck}
                tone="success"
              />
            </section>

            <ProductionChart centerLabel={data.centerLabel} data={data.chart} total={data.summary.weeklyQuantity} />
            <ProductionRecords records={data.records} />
          </>
        )}
      </div>
    </div>
  )
}
