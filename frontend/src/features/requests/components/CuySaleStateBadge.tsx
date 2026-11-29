import { cn } from '@/utils/cn'

import { saleStateLabels, saleStateTones } from '../data/cuyes-sales.labels'
import type { SaleState } from '../types/cuyes-sales.types'

export function CuySaleStateBadge({ state }: { state: SaleState }) {
  return (
    <span className={cn('inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold', saleStateTones[state])}>
      {saleStateLabels[state]}
    </span>
  )
}
