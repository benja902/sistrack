import { BarChart3, CalendarDays } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import { Badge } from '@/components/ui/Badge'
import { Surface } from '@/components/ui/Surface'

import type { ProductionChartPoint } from '../types/production.types'

type ProductionChartProps = {
  centerLabel: string
  data: ProductionChartPoint[]
  total: number
}

export function ProductionChart({ centerLabel, data, total }: ProductionChartProps) {
  return (
    <Surface className="p-5 sm:p-6" aria-labelledby="production-chart-title">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 id="production-chart-title" className="text-base font-semibold tracking-tight text-ui-ink">Producción de leche — últimos 7 días</h2>
          <p className="mt-1 text-sm text-ui-muted">Litros por día ({centerLabel})</p>
        </div>
        <div className="flex items-center gap-3 text-sm text-ui-muted">
          <span>Total: <strong className="font-semibold text-ui-ink">{total.toFixed(1)} L</strong></span>
          <Badge>
            <CalendarDays className="size-3.5" aria-hidden="true" />
            Semanal
          </Badge>
        </div>
      </div>

      <div className="h-60 w-full sm:h-64" aria-label={`Gráfico de producción de ${centerLabel}`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 18, right: 4, left: -24, bottom: 0 }}>
            <CartesianGrid stroke="#E2E7EC" strokeDasharray="3 6" vertical={false} />
            <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#566371', fontSize: 12 }} />
            <YAxis hide domain={[0, 'dataMax + 8']} />
            <Tooltip
              cursor={{ fill: '#F5F6F8' }}
              formatter={(value) => [`${Number(value).toFixed(1)} L`, 'Producción']}
              contentStyle={{ border: '1px solid #E2E7EC', borderRadius: 12, fontSize: 12, boxShadow: '0 10px 30px rgba(23,33,43,.08)' }}
            />
            <Bar dataKey="quantity" radius={[8, 8, 0, 0]} maxBarSize={46}>
              {data.map((point) => (
                <Cell key={point.day} fill={point.isCurrent ? '#2457A7' : '#D5E1F1'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <span className="sr-only"><BarChart3 />Producción semanal expresada en litros</span>
    </Surface>
  )
}
