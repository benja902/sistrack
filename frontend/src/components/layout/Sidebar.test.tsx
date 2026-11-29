import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import { Sidebar } from './Sidebar'

function renderSidebar(initialEntry = '/') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Sidebar />
    </MemoryRouter>,
  )
}

describe('menú del portal administrativo', () => {
  it('agrupa Producción, Inventario, Solicitudes y Logística bajo Operación', () => {
    renderSidebar()

    const group = screen.getByRole('group', { name: 'Operación' })
    const labels = within(group).getAllByRole('link').map((link) => link.textContent)
    expect(labels).toEqual(['Producción', 'Inventario', 'Solicitudes', 'Logística'])
  })

  it('mantiene Inicio, Incidencias, Trazabilidad y Reportes fuera del grupo', () => {
    renderSidebar()

    const group = screen.getByRole('group', { name: 'Operación' })
    for (const label of ['Inicio', 'Incidencias', 'Trazabilidad', 'Reportes']) {
      const link = screen.getByRole('link', { name: label })
      expect(link).toBeInTheDocument()
      expect(group).not.toContainElement(link)
    }
  })

  it('no muestra Configuración mientras no exista más de un rol', () => {
    renderSidebar()

    expect(screen.queryByRole('link', { name: 'Configuración' })).not.toBeInTheDocument()
  })

  it('marca la sección activa dentro del grupo', () => {
    renderSidebar('/logistica/recepciones')

    expect(screen.getByRole('link', { name: 'Logística' })).toHaveAttribute('aria-current', 'page')
  })
})
