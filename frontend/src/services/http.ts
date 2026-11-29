import { getAccessToken } from '@/features/auth/auth-token'

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? '/api/v1'

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly body?: unknown,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

let unauthorizedHandler: (() => void) | null = null

/** Registers what happens when the API rejects a request made with a stored session token. */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers)
  const accessToken = getAccessToken()
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)

  const response = await fetch(`${apiBaseUrl}${path}`, { ...init, headers })

  if (response.status === 401 && accessToken && path !== '/auth/login') {
    unauthorizedHandler?.()
  }

  if (!response.ok) {
    let message = `La solicitud a la API falló con estado ${response.status}.`
    let body: unknown
    try {
      body = await response.json()
      if (typeof body === 'object' && body && 'detail' in body && typeof body.detail === 'string') {
        message = body.detail
      }
    } catch {
      // Keep the status-based message when the API does not return JSON.
    }
    throw new ApiError(response.status, message, body)
  }

  return response.json() as Promise<T>
}
