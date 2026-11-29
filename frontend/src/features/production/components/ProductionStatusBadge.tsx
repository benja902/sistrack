import { CheckCircle2 } from 'lucide-react'

import { Badge } from '@/components/ui/Badge'

import type { ProductionStatus } from '../types/production.types'

export function ProductionStatusBadge({ status }: { status: ProductionStatus }) {
  return (
    <Badge tone="success">
      <CheckCircle2 className="size-3" aria-hidden="true" />
      {status}
    </Badge>
  )
}
