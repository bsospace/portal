function getCookieValue(name: string) {
  if (typeof document === "undefined") {
    return null
  }

  const entries = document.cookie.split(";")
  for (const entry of entries) {
    const [rawKey, ...rawValue] = entry.trim().split("=")
    if (rawKey === name) {
      return decodeURIComponent(rawValue.join("="))
    }
  }

  return null
}

function shouldAttachCsrf(method?: string) {
  if (!method) {
    return false
  }

  const normalized = method.toUpperCase()
  return normalized !== "GET" && normalized !== "HEAD" && normalized !== "OPTIONS"
}

export async function apiFetch(input: RequestInfo | URL, init: RequestInit = {}) {
  const headers = new Headers(init.headers ?? {})

  if (shouldAttachCsrf(init.method)) {
    const csrfToken = getCookieValue("portal_csrf")
    if (csrfToken) {
      headers.set("x-csrf-token", csrfToken)
    }
  }

  return fetch(input, {
    ...init,
    headers,
    credentials: "include",
  })
}
