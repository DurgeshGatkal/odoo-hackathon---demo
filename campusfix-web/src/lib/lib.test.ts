import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildDomain } from './api'
import { formatDuration, parseOdooDate, timeAgo } from './format'
import { hasSession, rpc, setSessionExpiredHandler } from './odoo'

const reply = (body: unknown, ok = true) => vi.stubGlobal('fetch', vi.fn(async () => ({ ok, status: ok ? 200 : 502, json: async () => body })))
afterEach(() => vi.unstubAllGlobals())

describe('rpc', () => {
  it('returns the result', async () => {
    reply({ result: [1] })
    expect(await rpc('/x')).toEqual([1])
  })
  it('shows messages Odoo wrote for users', async () => {
    reply({ error: { code: 0, message: 'Odoo Server Error', data: { name: 'odoo.exceptions.UserError', message: 'Choose a staff member first.' } } })
    await expect(rpc('/x')).rejects.toThrow('Choose a staff member first.')
  })
  it('hides internal errors', async () => {
    reply({ error: { code: 0, message: 'Odoo Server Error', data: { name: 'psycopg2.Error', message: 'secret table' } } })
    await expect(rpc('/x')).rejects.toThrow('Something went wrong on the server')
  })
  it('explains a wrong password', async () => {
    reply({ error: { code: 0, message: '', data: { name: 'odoo.exceptions.AccessDenied', message: 'Access Denied' } } })
    await expect(rpc('/x')).rejects.toThrow('Wrong email or password.')
  })
  it('reports an ended session', async () => {
    const ended = vi.fn()
    setSessionExpiredHandler(ended)
    reply({ error: { code: 100, message: 'Odoo Session Expired' } })
    await expect(rpc('/x')).rejects.toMatchObject({ type: 'session' })
    expect(ended).toHaveBeenCalledOnce()
  })
  it('reports an unreachable server', async () => {
    reply({}, false)
    await expect(rpc('/x')).rejects.toMatchObject({ type: 'network' })
  })
})

describe('hasSession', () => {
  const answer = (type: string, status: number) => vi.stubGlobal('fetch', vi.fn(async () => ({ type, status })))
  it('is false when Odoo redirects to its login page', async () => {
    answer('opaqueredirect', 0)
    expect(await hasSession()).toBe(false)
  })
  it('is true when Odoo answers', async () => {
    answer('basic', 200)
    expect(await hasSession()).toBe(true)
  })
  it('fails when Odoo is down', async () => {
    answer('basic', 502)
    await expect(hasSession()).rejects.toMatchObject({ type: 'network' })
  })
})

describe('buildDomain', () => {
  it('is empty without filters', () => expect(buildDomain({})).toEqual([]))
  it('combines filters with search', () => {
    expect(buildDomain({ state: 'open', category: '3', priority: '2', q: ' tap ' })).toEqual([
      ['state', '!=', 'resolved'], ['category_id', '=', 3], ['priority', '=', '2'],
      '|', '|', ['name', 'ilike', 'tap'], ['subject', 'ilike', 'tap'], ['location', 'ilike', 'tap'],
    ])
  })
})

describe('dates', () => {
  it('reads Odoo dates as UTC', () => expect(parseOdooDate('2027-01-01 06:30:00').toISOString()).toBe('2027-01-01T06:30:00.000Z'))
  it('describes recent times', () => {
    const now = Date.parse('2027-01-02T06:30:00Z')
    expect(timeAgo('2027-01-02 06:30:10', now)).toBe('just now')
    expect(timeAgo('2027-01-02 06:25:00', now)).toBe('5 minutes ago')
    expect(timeAgo('2027-01-01 06:30:00', now)).toBe('yesterday')
  })
  it('formats durations', () => expect([0.5, 5, 72].map(formatDuration)).toEqual(['30 min', '5 h', '3 days']))
})
