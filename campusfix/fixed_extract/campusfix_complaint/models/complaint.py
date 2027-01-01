from odoo import api, fields, models
from odoo.exceptions import AccessError, UserError, ValidationError

ADMIN = 'campusfix_complaint.group_admin'
STAFF = 'campusfix_complaint.group_staff'


class CampusComplaint(models.Model):
    _name = 'campusfix.complaint'
    _description = 'Campus Complaint'
    _inherit = ['mail.thread']
    _order = 'id desc'
    # Anyone who can read a complaint may comment on it
    _mail_post_access = 'read'

    name = fields.Char('Reference', readonly=True, copy=False, default='New')
    subject = fields.Char(required=True, tracking=True)
    description = fields.Text(required=True)
    category_id = fields.Many2one('campusfix.category', 'Category', required=True)
    location = fields.Char(required=True)
    requester_id = fields.Many2one(
        'res.users', 'Requester', required=True, readonly=True,
        default=lambda self: self.env.user)
    assigned_to = fields.Many2one(
        'res.users', 'Assigned To', tracking=True, copy=False,
        domain=lambda self: [('all_group_ids', 'in', self.env.ref(STAFF).ids)])
    priority = fields.Selection(
        [('0', 'Low'), ('1', 'Medium'), ('2', 'High')], default='1', required=True)
    state = fields.Selection(
        [('new', 'New'), ('assigned', 'Assigned'),
         ('in_progress', 'In Progress'), ('resolved', 'Resolved')],
        'Status', default='new', readonly=True,
        tracking=True, copy=False)
    resolution_note = fields.Text(copy=False, tracking=True)
    resolved_date = fields.Datetime(readonly=True, copy=False)
    is_admin = fields.Boolean(compute='_compute_is_admin')

    @api.depends_context('uid')
    def _compute_is_admin(self):
        self.is_admin = self.env.user.has_group(ADMIN)

    @api.constrains('subject')
    def _check_subject(self):
        for rec in self:
            if len((rec.subject or '').strip()) < 5:
                raise ValidationError('The subject must have at least 5 characters.')

    @api.constrains('assigned_to')
    def _check_assigned_to(self):
        for rec in self:
            if rec.assigned_to and not rec.assigned_to.has_group(STAFF):
                raise ValidationError('Complaints can only be assigned to staff.')

    @api.model_create_multi
    def create(self, vals_list):
        is_admin = self.env.su or self.env.user.has_group(ADMIN)
        for vals in vals_list:
            if not is_admin:
                # Never trust values sent by the client
                vals.update(requester_id=self.env.uid, state='new',
                            assigned_to=False, resolution_note=False,
                            resolved_date=False)
            vals['name'] = self.env['ir.sequence'].sudo().next_by_code(
                'campusfix.complaint')
        return super().create(vals_list)

    def write(self, vals):
        if not (self.env.su or self.env.user.has_group(ADMIN)):
            if set(vals) - {'resolution_note'}:
                raise AccessError('You can only edit the resolution note.')
            if any(rec.state != 'in_progress' for rec in self):
                raise UserError('A note can only be written while work is in progress.')
        return super().write(vals)

    def _move(self, source, target, **extra):
        self.check_access('write')
        for rec in self:
            if rec.state != source:
                raise UserError('This action is not allowed at this stage.')
        self.sudo().write({'state': target, **extra})
        return True

    def action_assign(self):
        # Hiding a button is not security, so check the role here too
        if not self.env.user.has_group(ADMIN):
            raise AccessError('Only an administrator can assign complaints.')
        if any(not rec.assigned_to for rec in self):
            raise UserError('Choose a staff member first.')
        return self._move('new', 'assigned')

    def action_start(self):
        return self._move('assigned', 'in_progress')

    def action_resolve(self):
        if any(not (rec.resolution_note or '').strip() for rec in self):
            raise UserError('Write a resolution note before resolving.')
        return self._move('in_progress', 'resolved',
                          resolved_date=fields.Datetime.now())