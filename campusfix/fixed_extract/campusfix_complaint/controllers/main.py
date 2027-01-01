from odoo import http
from odoo.exceptions import UserError
from odoo.http import request


class CampusFixApi(http.Controller):

    @http.route('/campusfix/api/stats', type='http', auth='user',
                methods=['GET'], readonly=True)
    def stats(self):
        groups = request.env['campusfix.complaint']._read_group([], ['state'], ['__count'])
        return request.make_json_response({state: count for state, count in groups})

    # ---- NEW: WEBSITE ROUTES ----

    @http.route('/campusfix', type='http', auth='public', website=True)
    def website_index(self, **kw):
        """Public homepage - show complaint overview"""
        return request.render('campusfix_complaint.website_index', self._website_index_context())

    @http.route('/campusfix/complaint/<int:complaint_id>', type='http', auth='public', website=True)
    def website_complaint_detail(self, complaint_id, **kw):
        """Public detail page for single complaint"""
        complaint = request.env['campusfix.complaint'].sudo().browse(complaint_id)

        # Check if user has access
        has_access = (
            complaint.state == 'resolved' or
            request.env.user.has_group('campusfix_complaint.group_admin') or
            request.env.user.id == complaint.requester_id.id or
            request.env.user.has_group('campusfix_complaint.group_staff')
        )

        if not has_access:
            return request.redirect('/web/login')

        categories = request.env['campusfix.category'].search([], order='name')
        return request.render('campusfix_complaint.website_complaint_detail', {
            'complaint': complaint,
            'categories': categories,
        })

    def _website_index_context(self, error=False):
        """Shared context for website_index so every render (success or
        validation error) passes the same keys the template expects."""
        stats = request.env['campusfix.complaint'].sudo()._read_group([], ['state'], ['__count'])
        complaints = request.env['campusfix.complaint'].sudo().search(
            [('state', '=', 'resolved')], limit=10, order='id desc')
        return {
            'stats': {state: count for state, count in stats},
            'complaints': complaints,
            'complaints_count': request.env['campusfix.complaint'].sudo().search_count(
                [('state', '=', 'resolved')]),
            'categories': request.env['campusfix.category'].sudo().search([], order='name'),
            'error': error,
        }

    @http.route('/campusfix/create_complaint', type='http', auth='public', website=True, methods=['POST'])
    def website_create_complaint(self, **post):
        """Create complaint via website form"""
        # Validate subject (min 5 chars - same as model constraint)
        subject = post.get('subject', '').strip()
        if len(subject) < 5:
            # Return error
            return request.render('campusfix_complaint.website_index',
                                   self._website_index_context('Subject must be at least 5 characters.'))

        # Validate category
        try:
            category_id = int(post.get('category_id', 0))
        except (ValueError, TypeError):
            return request.render('campusfix_complaint.website_index',
                                   self._website_index_context('Please select a valid category.'))

        category = request.env['campusfix.category'].browse(category_id)
        if not category.exists():
            return request.render('campusfix_complaint.website_index',
                                   self._website_index_context('Invalid category selected.'))

        # Validate location
        location = post.get('location', '').strip()
        if not location:
            return request.render('campusfix_complaint.website_index',
                                   self._website_index_context('Location is required.'))

        # Create complaint using sudo (like model create does)
        # This mirrors your model's create() method logic
        is_admin = request.env.user.has_group('campusfix_complaint.group_admin')

        vals = {
            'subject': subject,
            'description': post.get('description', '').strip(),
            'category_id': category_id,
            'location': location,
            'state': 'new',
            'requester_id': request.env.uid,  # Website user
            'assigned_to': False,  # Will be assigned by admin
            'priority': '1',  # Default Medium
            'resolution_note': False,
            'resolved_date': False,
        }

        # Never trust values sent by client (your model pattern)
        if not is_admin:
            vals['requester_id'] = request.env.uid
            vals['state'] = 'new'
            vals['assigned_to'] = False

        # Use sequence like your model does
        complaint = request.env['campusfix.complaint'].sudo().create(vals)

        # Redirect to the new complaint detail page
        return request.redirect(f'/campusfix/complaint/{complaint.id}')

    @http.route('/campusfix/add_resolution/<int:complaint_id>', type='http', auth='user', website=True, methods=['POST'])
    def website_add_resolution(self, complaint_id, **post):
        """Add resolution note (auth='user' - only logged-in)"""
        complaint = request.env['campusfix.complaint'].sudo().browse(complaint_id)

        # Check permissions
        if not (request.env.user.has_group('campusfix_complaint.group_admin') or
                request.env.user.has_group('campusfix_complaint.group_staff') or
                request.env.user.id == complaint.requester_id.id):
            return request.redirect('/web/login')

        # Validate resolution note
        resolution_note = post.get('resolution_note', '').strip()
        if not resolution_note:
            # Go back with error
            return request.redirect(f'/campusfix/complaint/{complaint_id}')

        # Reuse the model's own state machine instead of duplicating it here,
        # so the same "must be in_progress" rule the backend enforces applies here too.
        complaint.sudo().write({'resolution_note': resolution_note})
        complaint.sudo().action_resolve()

        return request.redirect(f'/campusfix/complaint/{complaint_id}')

    # ---- NEW: API ROUTES FOR SEPARATE WEBSITE ----

    @http.route('/campusfix/api/complaints', type='http', auth='public', methods=['GET'])
    def api_complaints_list(self, **kw):
        """API: List resolved complaints (public read access)"""
        complaints = request.env['campusfix.complaint'].sudo().search([('state', '=', 'resolved')], limit=20)
        return request.make_json_response({
            'complaints': [
                {
                    'id': c.id,
                    'subject': c.subject,
                    'status': c.state,
                    'category': c.category_id.name if c.category_id else '',
                    'location': c.location,
                    'created': c.create_date.isoformat() if c.create_date else '',
                }
                for c in complaints
            ]
        })

    @http.route('/campusfix/api/complaint', type='http', auth='public', methods=['POST'])
    def api_create_complaint(self, **kw):
        """API: Create new complaint (public, with 5-char validation)"""
        subject = kw.get('subject', '').strip()
        category = kw.get('category', '').strip()
        location = kw.get('location', '').strip()

        if len(subject) < 5:
            return request.make_json_response({
                'error': 'Subject must be at least 5 characters'
            }, status=400)

        cat_id = request.env['campusfix.category'].search([('name', '=', category)], limit=1).id or False

        complaint = request.env['campusfix.complaint'].sudo().create({
            'subject': subject,
            'category_id': cat_id,
            'location': location,
            'state': 'new',
        })

        return request.make_json_response({
            'success': True,
            'complaint_id': complaint.id,
            'subject': complaint.subject,
        })

    @http.route('/campusfix/api/complaint/<int:complaint_id>', type='http', auth='user', methods=['GET'])
    def api_complaint_detail(self, complaint_id, **kw):
        """API: Get single complaint detail (auth='user')"""
        complaint = request.env['campusfix.complaint'].sudo().browse(complaint_id)
        if not complaint.exists():
            return request.make_json_response({'error': 'Not found'}, status=404)

        return request.make_json_response({
            'id': complaint.id,
            'subject': complaint.subject,
            'description': complaint.description or '',
            'status': complaint.state,
            'category': complaint.category_id.name if complaint.category_id else '',
            'location': complaint.location,
            'created': complaint.create_date.isoformat() if complaint.create_date else '',
            'resolution_note': complaint.resolution_note or '',
        })

    @http.route('/campusfix/api/resolution', type='http', auth='user', methods=['POST'])
    def api_add_resolution(self, **kw):
        """API: Add resolution note (auth='user' - login required)"""
        complaint_id = kw.get('complaint_id', '')
        resolution_note = kw.get('resolution_note', '').strip()

        if not complaint_id or not resolution_note:
            return request.make_json_response({
                'error': 'Missing complaint_id or resolution_note'
            }, status=400)

        complaint = request.env['campusfix.complaint'].sudo().browse(int(complaint_id))
        if not complaint.exists():
            return request.make_json_response({'error': 'Complaint not found'}, status=404)

        # Check permissions
        if not (request.env.user.has_group('campusfix_complaint.group_admin') or
                request.env.user.has_group('campusfix_complaint.group_staff') or
                request.env.user.id == complaint.requester_id.id):
            return request.make_json_response({
                'error': 'Access denied'
            }, status=403)

        try:
            complaint.sudo().write({'resolution_note': resolution_note})
            complaint.sudo().action_resolve()
        except UserError as e:
            return request.make_json_response({'error': str(e)}, status=400)

        return request.make_json_response({
            'success': True,
            'complaint_id': complaint.id,
            'resolution_note': complaint.resolution_note,
        })