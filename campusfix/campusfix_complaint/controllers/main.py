from odoo import http
from odoo.exceptions import AccessError, UserError
from odoo.http import request


class CampusFixApi(http.Controller):

    # ---- Shared helpers ----

    def _get_visible_complaint(self, complaint_id):
        """Return the complaint if the current user may see it, else an empty
        recordset. The access rules decide; resolved complaints are public."""
        complaint = request.env['campusfix.complaint'].browse(complaint_id).exists()
        if not complaint or complaint.has_access('read'):
            return complaint
        complaint_sudo = complaint.sudo()
        return complaint_sudo if complaint_sudo.state == 'resolved' else complaint.browse()

    def _website_index_context(self, error=False, submitted=False):
        """Shared context for website_index so every render (success or
        validation error) passes the same keys the template expects."""
        # sudo: visitors only get totals and already resolved complaints
        complaint_sudo = request.env['campusfix.complaint'].sudo()
        stats = complaint_sudo._read_group([], ['state'], ['__count'])
        return {
            'stats': dict(stats),
            'complaints': complaint_sudo.search(
                [('state', '=', 'resolved')], limit=10, order='id desc'),
            'categories': request.env['campusfix.category'].sudo().search([], order='name'),
            'error': error,
            'submitted': submitted,
        }

    def _prepare_complaint_vals(self, post, category):
        """Validate submitted values. Returns (vals, error message)."""
        subject = (post.get('subject') or '').strip()
        description = (post.get('description') or '').strip()
        location = (post.get('location') or '').strip()
        if len(subject) < 5:
            return None, 'Subject must be at least 5 characters.'
        if not description:
            return None, 'Description is required.'
        if not category:
            return None, 'Please select a valid category.'
        if not location:
            return None, 'Location is required.'
        # Only these values come from the client; the model sets the rest
        return {
            'subject': subject,
            'description': description,
            'category_id': category.id,
            'location': location,
            'requester_id': request.env.uid,
        }, None

    # ---- Website pages ----

    @http.route('/campusfix', type='http', auth='public', website=True)
    def website_index(self, **kw):
        """Public homepage - show complaint overview"""
        return request.render(
            'campusfix_complaint.website_index',
            self._website_index_context(submitted=bool(kw.get('submitted'))))

    @http.route('/campusfix/complaint/<int:complaint_id>', type='http', auth='public', website=True)
    def website_complaint_detail(self, complaint_id, **kw):
        """Detail page for a single complaint"""
        complaint = self._get_visible_complaint(complaint_id)
        if not complaint:
            if request.env.user._is_public():
                return request.redirect('/web/login')
            raise request.not_found()
        return request.render('campusfix_complaint.website_complaint_detail', {
            'complaint': complaint,
            'can_resolve': (
                complaint.state == 'in_progress'
                and complaint.with_user(request.env.user).has_access('write')
            ),
        })

    @http.route('/campusfix/create_complaint', type='http', auth='public', website=True, methods=['POST'])
    def website_create_complaint(self, **post):
        """Create complaint via website form"""
        category_id = post.get('category_id') or ''
        # sudo: visitors have no access of their own to categories
        category = request.env['campusfix.category'].sudo().browse(
            int(category_id) if category_id.isdecimal() else []).exists()
        vals, error = self._prepare_complaint_vals(post, category)
        if error:
            return request.render('campusfix_complaint.website_index',
                                  self._website_index_context(error))

        # sudo: visitors may submit but have no access of their own
        complaint = request.env['campusfix.complaint'].sudo().create(vals)
        if complaint.with_user(request.env.user).has_access('read'):
            return request.redirect(f'/campusfix/complaint/{complaint.id}')
        return request.redirect('/campusfix?submitted=1')

    @http.route('/campusfix/add_resolution/<int:complaint_id>', type='http', auth='user', website=True, methods=['POST'])
    def website_add_resolution(self, complaint_id, **post):
        """Add a resolution note and resolve (assigned staff or admin)"""
        complaint = request.env['campusfix.complaint'].browse(complaint_id).exists()
        if not complaint:
            raise request.not_found()
        resolution_note = (post.get('resolution_note') or '').strip()
        if resolution_note:
            # No sudo: the model and the access rules decide who may do this
            complaint.write({'resolution_note': resolution_note})
            complaint.action_resolve()
        return request.redirect(f'/campusfix/complaint/{complaint_id}')

    # ---- JSON API ----

    @http.route('/campusfix/api/stats', type='http', auth='user',
                methods=['GET'], readonly=True)
    def stats(self):
        groups = request.env['campusfix.complaint']._read_group([], ['state'], ['__count'])
        return request.make_json_response(dict(groups))

    @http.route('/campusfix/api/complaints', type='http', auth='public', methods=['GET'])
    def api_complaints_list(self, **kw):
        """API: List resolved complaints (public read access)"""
        # sudo: resolved complaints are public, limited to the fields below
        complaints = request.env['campusfix.complaint'].sudo().search(
            [('state', '=', 'resolved')], limit=20)
        return request.make_json_response({
            'complaints': [
                {
                    'id': c.id,
                    'subject': c.subject,
                    'status': c.state,
                    'category': c.category_id.name,
                    'location': c.location,
                    'created': c.create_date.isoformat(),
                }
                for c in complaints
            ]
        })

    @http.route('/campusfix/api/complaint', type='http', auth='public', methods=['POST'])
    def api_create_complaint(self, **kw):
        """API: Create new complaint (public)"""
        category_name = (kw.get('category') or '').strip()
        # sudo: visitors have no access of their own to categories
        category = request.env['campusfix.category'].sudo().search(
            [('name', '=', category_name)], limit=1)
        vals, error = self._prepare_complaint_vals(kw, category)
        if error:
            return request.make_json_response({'error': error}, status=400)

        # sudo: visitors may submit but have no access of their own
        complaint = request.env['campusfix.complaint'].sudo().create(vals)
        return request.make_json_response({
            'success': True,
            'complaint_id': complaint.id,
            'subject': complaint.subject,
        })

    @http.route('/campusfix/api/complaint/<int:complaint_id>', type='http', auth='user', methods=['GET'])
    def api_complaint_detail(self, complaint_id, **kw):
        """API: Get single complaint detail (only if the user may see it)"""
        complaint = self._get_visible_complaint(complaint_id)
        if not complaint:
            return request.make_json_response({'error': 'Not found'}, status=404)

        return request.make_json_response({
            'id': complaint.id,
            'subject': complaint.subject,
            'description': complaint.description or '',
            'status': complaint.state,
            'category': complaint.category_id.name,
            'location': complaint.location,
            'created': complaint.create_date.isoformat(),
            'resolution_note': complaint.resolution_note or '',
        })

    @http.route('/campusfix/api/resolution', type='http', auth='user', methods=['POST'])
    def api_add_resolution(self, **kw):
        """API: Add a resolution note and resolve (assigned staff or admin)"""
        complaint_id = kw.get('complaint_id') or ''
        resolution_note = (kw.get('resolution_note') or '').strip()
        if not complaint_id.isdecimal() or not resolution_note:
            return request.make_json_response({
                'error': 'Missing or invalid complaint_id or resolution_note'
            }, status=400)

        complaint = request.env['campusfix.complaint'].browse(int(complaint_id)).exists()
        if not complaint:
            return request.make_json_response({'error': 'Complaint not found'}, status=404)

        try:
            # The savepoint undoes the note if resolving is refused
            with request.env.cr.savepoint():
                complaint.write({'resolution_note': resolution_note})
                complaint.action_resolve()
        except AccessError:
            return request.make_json_response({'error': 'Access denied'}, status=403)
        except UserError as e:
            return request.make_json_response({'error': str(e)}, status=400)

        return request.make_json_response({
            'success': True,
            'complaint_id': complaint.id,
            'resolution_note': complaint.resolution_note,
        })
