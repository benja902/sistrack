import type { ReactNode } from 'react'

type PageHeaderProps = {
  title: string
  description: string
  action?: ReactNode
}

export function PageHeader({ title, description, action }: PageHeaderProps) {
  return (
    <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div className="min-w-0">
        <h1 className="text-[clamp(1.65rem,2.4vw,2.1rem)] font-semibold leading-tight tracking-[-0.035em] text-ui-ink">{title}</h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-6 text-ui-muted">{description}</p>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  )
}
