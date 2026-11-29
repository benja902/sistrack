import type { LucideIcon } from 'lucide-react'
import {
  Boxes,
  ClipboardList,
  FileBarChart,
  GitBranch,
  LayoutDashboard,
  PackageSearch,
  Truck,
  Warehouse,
} from 'lucide-react'

export type NavigationItem = {
  label: string
  path: string
  icon: LucideIcon
}

export type NavigationGroup = {
  label: string
  items: NavigationItem[]
}

export type NavigationEntry = NavigationItem | NavigationGroup

export function isNavigationGroup(entry: NavigationEntry): entry is NavigationGroup {
  return 'items' in entry
}

/**
 * Portal menu (decisions D-19 and D-20). Configuración is intentionally absent until
 * administration has more than one role; its route is not registered either.
 */
export const administrationNavigation: NavigationEntry[] = [
  { label: 'Inicio', path: '/', icon: LayoutDashboard },
  {
    label: 'Operación',
    items: [
      { label: 'Producción', path: '/produccion', icon: PackageSearch },
      { label: 'Inventario', path: '/inventario', icon: Warehouse },
      { label: 'Solicitudes', path: '/solicitudes', icon: ClipboardList },
      { label: 'Logística', path: '/logistica', icon: Truck },
    ],
  },
  { label: 'Incidencias', path: '/incidencias', icon: Boxes },
  { label: 'Trazabilidad', path: '/trazabilidad', icon: GitBranch },
  { label: 'Reportes', path: '/reportes', icon: FileBarChart },
]
