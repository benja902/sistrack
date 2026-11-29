import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AdminLayout } from '@/components/layout/AdminLayout'

import { AuthProvider } from './AuthProvider'
import { ProtectedRoute, PublicOnlyRoute } from './components/AuthRoute'
import { LoginPage } from './pages/LoginPage'

const authenticatedUser = {
  id: '00000000-0000-0000-0000-000000000501',
  name: 'Abraham',
  email: 'abraham@example.test',
  role: {
    id: '00000000-0000-0000-0000-000000000001',
    code: 'ADMINISTRADOR',
    name: 'Administrador / Supervisor',
  },
}

function response(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response
}

function renderAuth(initialEntry: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemoryRouter initialEntries={[initialEntry]}>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route element={<AdminLayout />}>
                <Route index element={<h1>Portal protegido</h1>} />
              </Route>
            </Route>
            <Route element={<PublicOnlyRoute />}>
              <Route path="login" element={<LoginPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => window.localStorage.clear())
afterEach(() => {
  window.localStorage.clear()
  vi.unstubAllGlobals()
})

describe('autenticación administrativa', () => {
  it('renderiza el formulario de login y protege el portal', async () => {
    renderAuth('/')

    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(screen.getByLabelText('Correo')).toBeInTheDocument()
    expect(screen.getByLabelText('Contraseña')).toBeInTheDocument()
  })

  it('inicia sesión, restaura el perfil y envía Bearer', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      expect(String(input)).toMatch(/\/auth\/login$/)
      return response({ access_token: 'valid-token', token_type: 'bearer', user: authenticatedUser })
    })
    vi.stubGlobal('fetch', fetchMock)
    renderAuth('/login')

    fireEvent.change(screen.getByLabelText('Correo'), { target: { value: authenticatedUser.email } })
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'secure-password' } })
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }))

    expect(await screen.findByRole('heading', { name: 'Portal protegido' })).toBeInTheDocument()
    expect(screen.getByText('Abraham')).toBeInTheDocument()
    expect(screen.getByText('Administrador · Supervisión')).toBeInTheDocument()
    expect(window.localStorage.getItem('sitrack.access_token')).toBe('valid-token')
    // El login ya devuelve el usuario: no se pide /auth/me otra vez.
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('muestra un error para credenciales incorrectas', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => response(
      { detail: 'Correo o contraseña incorrectos.' },
      401,
    )))
    renderAuth('/login')

    fireEvent.change(screen.getByLabelText('Correo'), { target: { value: 'wrong@example.test' } })
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'wrong-password' } })
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Correo o contraseña incorrectos.')
  })

  it('restaura la sesión desde auth/me y cierra la sesión local', async () => {
    window.localStorage.setItem('sitrack.access_token', 'restored-token')
    vi.stubGlobal('fetch', vi.fn(async () => response(authenticatedUser)))
    renderAuth('/')

    expect(await screen.findByText('Abraham')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }))

    await waitFor(() => expect(window.localStorage.getItem('sitrack.access_token')).toBeNull())
    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument()
  })

  it('muestra un esqueleto del portal mientras verifica la sesión', async () => {
    window.localStorage.setItem('sitrack.access_token', 'restored-token')
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})))
    renderAuth('/')

    expect(screen.getByRole('status')).toHaveTextContent('Verificando sesión...')
    expect(screen.queryByRole('heading', { name: 'Iniciar sesión' })).not.toBeInTheDocument()
  })

  it('vuelve a login con un aviso cuando la sesión venció', async () => {
    window.localStorage.setItem('sitrack.access_token', 'expired-token')
    vi.stubGlobal('fetch', vi.fn(async () => response({ detail: 'No autenticado.' }, 401)))
    renderAuth('/')

    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Tu sesión venció')
    expect(window.localStorage.getItem('sitrack.access_token')).toBeNull()
  })

  it('renueva el token en silencio cuando ya pasó la mitad de su duración', async () => {
    const nowSeconds = Math.floor(Date.now() / 1000)
    const payload = btoa(JSON.stringify({ iat: nowSeconds - 7 * 3600, exp: nowSeconds + 5 * 3600 }))
    window.localStorage.setItem('sitrack.access_token', `header.${payload}.signature`)
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => (
      String(input).endsWith('/auth/refresh')
        ? response({ access_token: 'renewed-token', token_type: 'bearer', user: authenticatedUser })
        : response(authenticatedUser)
    ))
    vi.stubGlobal('fetch', fetchMock)
    renderAuth('/')

    expect(await screen.findByText('Abraham')).toBeInTheDocument()
    await waitFor(() => expect(window.localStorage.getItem('sitrack.access_token')).toBe('renewed-token'))
  })

  it('no renueva un token que apenas comenzó', async () => {
    const nowSeconds = Math.floor(Date.now() / 1000)
    const payload = btoa(JSON.stringify({ iat: nowSeconds - 60, exp: nowSeconds + 12 * 3600 }))
    const token = `header.${payload}.signature`
    window.localStorage.setItem('sitrack.access_token', token)
    const fetchMock = vi.fn(async () => response(authenticatedUser))
    vi.stubGlobal('fetch', fetchMock)
    renderAuth('/')

    expect(await screen.findByText('Abraham')).toBeInTheDocument()
    expect(window.localStorage.getItem('sitrack.access_token')).toBe(token)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('redirige al portal cuando un usuario autenticado visita login', async () => {
    window.localStorage.setItem('sitrack.access_token', 'restored-token')
    vi.stubGlobal('fetch', vi.fn(async () => response(authenticatedUser)))
    renderAuth('/login')

    expect(await screen.findByRole('heading', { name: 'Portal protegido' })).toBeInTheDocument()
  })
})
