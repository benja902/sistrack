import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { cn } from '@/utils/cn'

import { Surface } from './Surface'

type StatePanelProps = {
  title: string
  description: string
  icon: LucideIcon
  tone?: 'brand' | 'danger'
  loading?: boolean
  action?: ReactNode
  className?: string
}

export function StatePanel({ title, description, icon: Icon, tone = 'brand', loading = false, action, className }: StatePanelProps) {
  return (
    <Surface className={cn('grid min-h-80 place-items-center px-6 py-12 text-center', className)} role={loading ? 'status' : undefined}>
      <div className="flex max-w-sm flex-col items-center">
        <span className={cn('grid size-12 place-items-center rounded-ui-sm', tone === 'danger' ? 'bg-rose-50 text-rose-700' : 'bg-ui-brand-soft text-ui-brand')}>
          <Icon className={cn('size-6', loading && 'animate-spin motion-reduce:animate-none')} aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-base font-semibold text-ui-ink">{title}</h2>
        <p className="mt-1.5 text-sm leading-6 text-ui-muted">{description}</p>
        {action ? <div className="mt-5">{action}</div> : null}
      </div>
    </Surface>
  )
}
