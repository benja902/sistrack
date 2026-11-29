import type { LucideIcon } from 'lucide-react'

import { cn } from '@/utils/cn'

import { surfaceStyles } from './surface.styles'

type MetricCardProps = {
  label: string
  title: string
  value: string
  unit?: string
  detail: string
  status?: string
  icon: LucideIcon
  tone?: 'brand' | 'success' | 'neutral'
  featured?: boolean
}

const toneStyles = {
  brand: 'bg-ui-brand-soft text-ui-brand',
  success: 'bg-emerald-50 text-emerald-700',
  neutral: 'bg-slate-100 text-slate-700',
}

export function MetricCard({ label, title, value, unit, detail, status, icon: Icon, tone = 'neutral', featured = false }: MetricCardProps) {
  return (
    <article className={cn(surfaceStyles, 'flex h-full min-h-48 flex-col justify-between p-5 sm:p-6', featured && 'min-h-52')}>
      <div>
        <div className="flex items-start justify-between gap-4">
          <p className="text-xs font-medium text-ui-muted">{label}</p>
          <span className={cn('grid size-10 shrink-0 place-items-center rounded-ui-sm', toneStyles[tone])}>
            <Icon className="size-[19px]" aria-hidden="true" />
          </span>
        </div>
        <h2 className="mt-3 text-sm font-medium text-ui-ink">{title}</h2>
        <p className="mt-1.5 flex flex-wrap items-baseline gap-1.5">
          <strong className={cn('font-semibold leading-none tracking-[-0.045em] text-ui-ink', featured ? 'text-4xl' : 'text-[2rem]')}>{value}</strong>
          {unit ? <span className="text-sm text-ui-muted">{unit}</span> : null}
        </p>
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-ui-border pt-3 text-xs text-ui-muted">
        <span>{detail}</span>
        {status ? <span className="font-medium text-emerald-700">{status}</span> : null}
      </div>
    </article>
  )
}
