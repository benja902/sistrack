import type { InputHTMLAttributes } from 'react'

import { cn } from '@/utils/cn'

export function TextField({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn('h-10 w-full rounded-ui-sm border border-ui-border bg-ui-surface px-3 text-sm text-ui-ink outline-none placeholder:text-ui-muted/80 focus-visible:border-ui-brand focus-visible:ring-2 focus-visible:ring-ui-brand/15 disabled:cursor-not-allowed disabled:bg-ui-canvas', className)} {...props} />
}
