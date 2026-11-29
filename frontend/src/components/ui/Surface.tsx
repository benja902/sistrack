import type { HTMLAttributes } from 'react'

import { cn } from '@/utils/cn'

import { surfaceStyles } from './surface.styles'

export function Surface({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return <section className={cn(surfaceStyles, className)} {...props} />
}
