import { call, hasSession, rpc } from './odoo'
import type { Category, Comment, Complaint, Domain, Priority, Role, Staff, State, User } from './types'

const COMPLAINT = 'campusfix.complaint'
const CATEGORY = 'campusfix.category'
const DB = import.meta.env.VITE_ODOO_DB || 'campus'

const LIST_FIELDS = ['name', 'subject', 'category_id', 'location', 'requester_id', 'assigned_to', 'priority', 'state', 'create_date']
const DETAIL_FIELDS = [...LIST_FIELDS, 'description', 'resolution_note', 'resolved_date']

// ---- Session ----

interface SessionInfo { uid: number | null; name: string; username: string }

async function toUser(info: SessionInfo): Promise<User> {
  const uid = info.uid!
  const roles: Role[] = ['admin', 'staff', 'student']
  const has = await Promise.all(roles.map((role) =>
    call<boolean>('res.users', 'has_group', [[uid], `campusfix_complaint.group_${role}`])))
  return { uid, name: info.name, login: info.username, role: roles.find((_, i) => has[i]) ?? null }
}

export async function login(email: string, password: string): Promise<User> {
  const info = await rpc<SessionInfo>('/web/session/authenticate', { db: DB, login: email, password })
  if (!info.uid) throw new Error('This account uses two-step login, which is only available in Odoo.')
  return toUser(info)
}
export async function currentUser(): Promise<User | null> {
  return (await hasSession()) ? toUser(await rpc<SessionInfo>('/web/session/get_session_info')) : null
}
export const logout = () => rpc<null>('/web/session/destroy')

// ---- Complaints ----

export interface Filters { q?: string; state?: string; category?: string; priority?: string }

export function buildDomain({ q, state, category, priority }: Filters): Domain {
  const domain: Domain = []
  if (state === 'open') domain.push(['state', '!=', 'resolved'])
  else if (state) domain.push(['state', '=', state])
  if (category) domain.push(['category_id', '=', Number(category)])
  if (priority) domain.push(['priority', '=', priority])
  if (q?.trim()) {
    const text = q.trim()
    domain.push('|', '|', ['name', 'ilike', text], ['subject', 'ilike', text], ['location', 'ilike', text])
  }
  return domain
}

export async function listComplaints(filters: Filters, limit: number) {
  const domain = buildDomain(filters)
  const [items, total] = await Promise.all([
    call<Complaint[]>(COMPLAINT, 'search_read', [domain], { fields: LIST_FIELDS, limit }),
    call<number>(COMPLAINT, 'search_count', [domain]),
  ])
  return { items, total }
}

export async function getComplaint(id: number): Promise<Complaint | null> {
  // A search returns nothing when the record is missing or not allowed
  const found = await call<Complaint[]>(COMPLAINT, 'search_read', [[['id', '=', id]]], { fields: DETAIL_FIELDS })
  return found[0] ?? null
}

export interface NewComplaint { subject: string; description: string; category_id: number; location: string; priority: Priority }
export async function createComplaint(values: NewComplaint): Promise<number> {
  return (await call<number[]>(COMPLAINT, 'create', [[values]]))[0]
}

export async function assignComplaint(complaint: Complaint, staffId: number) {
  await call(COMPLAINT, 'write', [[complaint.id], { assigned_to: staffId }])
  if (complaint.state === 'new') await call(COMPLAINT, 'action_assign', [[complaint.id]])
}
export const startComplaint = (id: number) => call(COMPLAINT, 'action_start', [[id]])
export async function resolveComplaint(id: number, note: string) {
  await call(COMPLAINT, 'write', [[id], { resolution_note: note }])
  await call(COMPLAINT, 'action_resolve', [[id]])
}

export async function listStaff(): Promise<Staff[]> {
  // The backend already says who can be assigned, so its rule is reused here
  const info = await call<{ assigned_to: { domain: Domain } }>(COMPLAINT, 'fields_get', [['assigned_to']], { attributes: ['domain'] })
  return call<Staff[]>('res.users', 'search_read', [info.assigned_to.domain], { fields: ['name'], order: 'name' })
}

// ---- Comments ----

export const listComments = (id: number) =>
  call<Comment[]>('mail.message', 'search_read',
    [[['model', '=', COMPLAINT], ['res_id', '=', id], ['message_type', '=', 'comment']]],
    { fields: ['body', 'author_id', 'date'], order: 'id asc' })
export const addComment = (id: number, body: string) =>
  call(COMPLAINT, 'message_post', [[id]], { body, message_type: 'comment', subtype_xmlid: 'mail.mt_comment' })

// ---- Categories ----

export const listCategories = () => call<Category[]>(CATEGORY, 'search_read', [[]], { fields: ['name'] })
export const createCategory = (name: string) => call(CATEGORY, 'create', [[{ name }]])
export const renameCategory = (id: number, name: string) => call(CATEGORY, 'write', [[id], { name }])
export const deleteCategory = (id: number) => call(CATEGORY, 'unlink', [[id]])

// ---- Dashboard ----

export interface StatRow { category: Category; state: State; count: number }
export async function getStats() {
  const [groups, resolved] = await Promise.all([
    call<{ category_id: [number, string]; state: State; __count: number }[]>(
      COMPLAINT, 'formatted_read_group', [[]], { groupby: ['category_id', 'state'], aggregates: ['__count'] }),
    call<{ create_date: string; resolved_date: string }[]>(
      COMPLAINT, 'search_read', [[['resolved_date', '!=', false]]],
      { fields: ['create_date', 'resolved_date'], limit: 100, order: 'resolved_date desc' }),
  ])
  const rows: StatRow[] = groups.map((g) => ({
    category: { id: g.category_id[0], name: g.category_id[1] }, state: g.state, count: g.__count,
  }))
  return { rows, resolved }
}

// ---- Public page ----

export interface PublicComplaint { id: number; subject: string; category: string; location: string }
export async function listPublicResolved(): Promise<PublicComplaint[]> {
  const response = await fetch('/campusfix/api/complaints')
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return (await response.json()).complaints
}
