import { cn } from '@/utils/cn'

function Bar({ className }: { className?: string }) {
  return <div className={cn('rounded-md bg-slate-200/80', className)} aria-hidden="true" />
}

const navigationRows = [1, 2, 3, 4, 5, 6, 7]
const metricCards = [1, 2, 3, 4]
const tableRows = [1, 2, 3, 4, 5]

/**
 * Placeholder with the same structure as the administration portal.
 * It stays on screen while the session is verified so the layout does not jump when the real portal appears.
 */
export function AppSkeleton() {
  return (
    <div
      className="min-h-screen bg-canvas text-ink lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]"
      role="status"
      aria-live="polite"
    >
      <span className="sr-only">Verificando sesión...</span>

      <aside className="hidden h-screen flex-col bg-nav lg:flex">
        <div className="flex items-center gap-2.5 border-b border-white/10 px-5 pb-4 pt-6">
          <div className="grid size-8 place-items-center rounded-lg bg-white p-0.5">
            <img src="/brand/sitrap-icon.svg" alt="" className="size-7" aria-hidden="true" />
          </div>
          <div className="space-y-1.5 motion-safe:animate-pulse">
            <div className="h-3.5 w-32 rounded bg-white/20" />
            <div className="h-2 w-24 rounded bg-white/10" />
          </div>
        </div>
        <div className="space-y-2 px-3 py-4 motion-safe:animate-pulse">
          {navigationRows.map((row) => (
            <div key={row} className="flex items-center gap-3 px-3 py-2">
              <div className="size-[19px] rounded bg-white/15" />
              <div className="h-3 flex-1 rounded bg-white/10" />
            </div>
          ))}
        </div>
      </aside>

      <div className="flex min-h-screen min-w-0 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-border-subtle bg-white px-4 shadow-sm md:px-6 lg:px-8">
          <div className="flex items-center gap-3 motion-safe:animate-pulse">
            <div className="size-9 rounded-md bg-slate-200/80 lg:hidden" />
            <Bar className="h-9 w-40" />
          </div>
          <div className="flex items-center gap-3 motion-safe:animate-pulse">
            <Bar className="hidden h-4 w-28 sm:block" />
            <div className="size-9 rounded-full bg-slate-200/80" />
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-[1360px] flex-1 flex-col gap-6 px-4 py-6 motion-safe:animate-pulse md:px-6 lg:px-8">
          <div className="space-y-2.5">
            <Bar className="h-6 w-56" />
            <Bar className="h-3.5 w-80 max-w-full" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {metricCards.map((card) => (
              <div key={card} className="space-y-3 rounded-xl border border-border-subtle bg-white p-5 shadow-sm">
                <Bar className="h-3 w-24" />
                <Bar className="h-7 w-20" />
                <Bar className="h-2.5 w-32" />
              </div>
            ))}
          </div>

          <div className="space-y-3 rounded-xl border border-border-subtle bg-white p-5 shadow-sm">
            <Bar className="h-4 w-40" />
            {tableRows.map((row) => (
              <Bar key={row} className="h-9 w-full" />
            ))}
          </div>
        </main>
      </div>
    </div>
  )
}
