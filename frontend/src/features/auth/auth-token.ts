const accessTokenKey = 'sitrack.access_token'
const sessionExpiredKey = 'sitrack.session_expired'

export function getAccessToken() {
  return window.localStorage.getItem(accessTokenKey)
}

export function saveAccessToken(token: string) {
  window.localStorage.setItem(accessTokenKey, token)
}

export function removeAccessToken() {
  window.localStorage.removeItem(accessTokenKey)
}

export function markSessionExpired() {
  window.sessionStorage.setItem(sessionExpiredKey, '1')
}

export function consumeSessionExpired() {
  const expired = window.sessionStorage.getItem(sessionExpiredKey) === '1'
  window.sessionStorage.removeItem(sessionExpiredKey)
  return expired
}

type TokenTimes = { issuedAt: number; expiresAt: number }

/** Reads iat/exp (in milliseconds) from a JWT without validating it. Returns null for any other string. */
export function readTokenTimes(token: string): TokenTimes | null {
  try {
    const payload = token.split('.')[1]
    if (!payload) return null
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
    const { iat, exp } = JSON.parse(json) as { iat?: unknown; exp?: unknown }
    if (typeof iat !== 'number' || typeof exp !== 'number') return null
    return { issuedAt: iat * 1000, expiresAt: exp * 1000 }
  } catch {
    return null
  }
}

/** True once more than half of the token lifetime has elapsed, so it is time to renew it. */
export function shouldRenewToken(token: string, now = Date.now()) {
  const times = readTokenTimes(token)
  if (!times) return false
  const lifetime = times.expiresAt - times.issuedAt
  return lifetime > 0 && now >= times.issuedAt + lifetime / 2
}
