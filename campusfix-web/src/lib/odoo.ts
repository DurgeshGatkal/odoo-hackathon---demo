/**
 * The only file that talks to Odoo.
 * It uses Odoo's built-in JSON-RPC endpoints, so every call runs as the
 * logged-in user and Odoo applies its own access rules and validation.
 */

export class OdooError extends Error {
  readonly type: string
  constructor(message: string, type: string) {
    super(message)
    this.name = 'OdooError'
    this.type = type
  }
}

const SESSION_EXPIRED = 100
let onSessionExpired: () => void = () => {}
export function setSessionExpiredHandler(handler: () => void) {
  onSessionExpired = handler
}

interface RpcReply<T> {
  result?: T
  error?: { code: number; message: string; data?: { name?: string; message?: string } }
}

const unreachable = () =>
  new OdooError('Cannot reach the server. Check that Odoo is running, then try again.', 'network')

/**
 * Whether this browser has a live Odoo session. Uses a GET for logged-in users,
 * which Odoo answers with a redirect to its login page for everyone else.
 * A POST is not reliable here: Odoo refuses it before reading the body, and
 * closing the connection that way can lose the reply.
 */
export async function hasSession(): Promise<boolean> {
  const response = await fetch('/campusfix/api/stats', { redirect: 'manual' }).catch(() => null)
  if (!response || response.status >= 500) throw unreachable()
  return response.type !== 'opaqueredirect'
}

export async function rpc<T>(url: string, params: Record<string, unknown> = {}): Promise<T> {
  let reply: RpcReply<T>
  try {
    const response = await fetch(url, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', method: 'call', params }),
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    reply = await response.json()
  } catch {
    throw unreachable()
  }
  if (reply.error) {
    const { code, data } = reply.error
    const type = data?.name ?? 'unknown'
    if (code === SESSION_EXPIRED) {
      onSessionExpired()
      throw new OdooError('Your session has ended. Please log in again.', 'session')
    }
    if (type === 'odoo.exceptions.AccessDenied') {
      throw new OdooError('Wrong email or password.', type)
    }
    // Odoo writes these messages for users. Anything else is an internal fault.
    const readable = type.startsWith('odoo.exceptions.') && data?.message
    throw new OdooError(readable || 'Something went wrong on the server. Please try again.', type)
  }
  return reply.result as T
}

export function call<T>(model: string, method: string, args: unknown[] = [], kwargs: Record<string, unknown> = {}) {
  return rpc<T>(`/web/dataset/call_kw/${model}/${method}`, { model, method, args, kwargs })
}
