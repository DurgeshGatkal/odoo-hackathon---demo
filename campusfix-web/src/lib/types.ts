export type State = 'new' | 'assigned' | 'in_progress' | 'resolved'
export type Priority = '0' | '1' | '2'
export type Role = 'student' | 'staff' | 'admin'
/** Odoo sends a linked record as [id, name], or false when empty. */
export type Link = [number, string] | false
export type Domain = unknown[]

export interface User {
  uid: number
  name: string
  login: string
  role: Role | null
}

export interface Complaint {
  id: number
  name: string
  subject: string
  description: string
  category_id: Link
  location: string
  requester_id: Link
  assigned_to: Link
  priority: Priority
  state: State
  resolution_note: string | false
  resolved_date: string | false
  create_date: string
}

export interface Category { id: number; name: string }
export interface Staff { id: number; name: string }
export interface Comment { id: number; body: string; author_id: Link; date: string }

export const STATES: State[] = ['new', 'assigned', 'in_progress', 'resolved']
export const STATE_LABEL: Record<State, string> = {
  new: 'New', assigned: 'Assigned', in_progress: 'In progress', resolved: 'Resolved',
}
export const STATE_COLOR: Record<State, string> = {
  new: 'var(--st-new)', assigned: 'var(--st-assigned)', in_progress: 'var(--st-progress)', resolved: 'var(--st-resolved)',
}
export const PRIORITY_LABEL: Record<Priority, string> = { '0': 'Low', '1': 'Medium', '2': 'High' }
