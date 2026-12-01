/**
 * Thin server-side HTTP helpers for Externa Public CMS API.
 *
 * Auth: optional `Authorization: Bearer ek_…`. Omit the key to use the `public` role.
 * Lives under `server/` so the API key never reaches the browser bundle.
 */

import { createError, type H3Event } from 'h3'

/**
 * Thin server-side HTTP helpers for Externa Public CMS API.
 *
 * Auth: optional `Authorization: Bearer ek_…`. Omit the key to use the `public` role.
 * Lives under `server/` so the API key never reaches the browser bundle.
 *
 * Failures are thrown as h3 `createError` so Nuxt surfaces the status code and
 * message in production (Nuxt 4.6.4+ hides errors not created with `createError`).
 */

/**
 * Prefer short API `message`; never dump framework exception bodies.
 *
 * @param body - Raw response body text
 * @param status - HTTP status used when no usable message is present
 * @returns Concise detail suitable for UI and thrown errors
 */
export function shortApiDetail(body: string, status: number): string {
  const trimmed = body.trim()
  if (!trimmed) {
    return `HTTP ${status}`
  }
  try {
    const parsed = JSON.parse(trimmed) as { message?: unknown }
    if (typeof parsed.message === 'string' && parsed.message.trim() !== '') {
      return parsed.message.trim()
    }
    if (
      parsed
      && typeof parsed === 'object'
      && Object.prototype.hasOwnProperty.call(parsed, 'message')
    ) {
      return `HTTP ${status}`
    }
  }
  catch {
    // non-JSON
  }
  if (trimmed.includes('NotFoundHttpException') || trimmed.includes('exception')) {
    return `HTTP ${status}`
  }
  return trimmed.slice(0, 120)
}

type ExternaConfig = {
  externaApiUrl: string
  externaApiKey: string
  externaCollection: string
}

/**
 * Resolve private runtimeConfig for the current request.
 */
export function externaConfig(event: H3Event): ExternaConfig {
  return useRuntimeConfig(event) as unknown as ExternaConfig
}

/**
 * Resolve the Externa API base URL (trailing slash stripped).
 *
 * @throws {Error} When `EXTERNA_API_URL` / runtimeConfig is unset or empty
 */
export function baseUrl(event: H3Event): string {
  const url = externaConfig(event).externaApiUrl?.replace(/\/$/, '')
  if (!url) {
    throw new Error('Set EXTERNA_API_URL (e.g. http://externa-core.test)')
  }
  return url
}

function headers(event: H3Event): HeadersInit {
  const h: Record<string, string> = { Accept: 'application/json' }
  const key = externaConfig(event).externaApiKey?.trim()
  if (key) {
    h.Authorization = `Bearer ${key}`
  }
  return h
}

/**
 * Authenticated JSON GET against the Public CMS API (`cache: 'no-store'`).
 *
 * @typeParam T - Expected JSON response shape
 * @param event - Nitro event (for runtimeConfig)
 * @param path - Path beginning with `/api/v1/…`, relative to {@link baseUrl}
 * @returns Parsed JSON body as `T`
 * @throws {Error} A h3 `createError` when the response is not OK, so Nuxt
 * surfaces the status code and message in production (errors not created with
 * `createError` are hidden in production since Nuxt 4.6.4).
 */
export async function externaFetch<T>(event: H3Event, path: string): Promise<T> {
  const res = await fetch(`${baseUrl(event)}${path}`, {
    headers: headers(event),
    cache: 'no-store',
  })

  if (!res.ok) {
    const body = await res.text()
    throw createError({
      statusCode: res.status,
      statusMessage: shortApiDetail(body, res.status),
      fatal: true,
    })
  }

  return res.json() as Promise<T>
}
