import type { HTMLAttributes } from 'react'

import { cn } from '@/utils/cn'

type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  tone?: 'neutral' | 'brand' | 'success' | 'warning' | 'danger'
}

const tones = {
  neutral: 'border-ui-border bg-ui-canvas text-ui-muted',
  brand: 'border-blue-200 bg-ui-brand-soft text-ui-brand',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  warning: 'border-amber-200 bg-amber-50 text-amber-800',
  danger: 'border-rose-200 bg-rose-50 text-rose-800',
}

export function Badge({ className, tone = 'neutral', ...props }: BadgeProps) {
  return <span className={cn('inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium leading-none', tones[tone], className)} {...props} />
}
