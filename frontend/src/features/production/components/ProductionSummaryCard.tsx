import type { LucideIcon } from 'lucide-react'

import { MetricCard } from '@/components/ui/MetricCard'

type ProductionSummaryCardProps = {
  eyebrow: string
  title: string
  value: string
  unit?: string
  detail: string
  status?: string
  icon: LucideIcon
  tone?: 'primary' | 'success'
  featured?: boolean
}

export function ProductionSummaryCard({
  eyebrow,
  title,
  value,
  unit,
  detail,
  status,
  icon: Icon,
  tone = 'primary',
  featured = false,
}: ProductionSummaryCardProps) {
  return <MetricCard label={eyebrow} title={title} value={value} unit={unit} detail={detail} status={status} icon={Icon} tone={tone === 'success' ? 'success' : 'brand'} featured={featured} />
}
