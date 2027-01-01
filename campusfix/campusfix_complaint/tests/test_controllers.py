from odoo.tests import HttpCase, new_test_user, tagged


@tagged('post_install', '-at_install')
class TestControllers(HttpCase):

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        for name, group in (('student', 'student'), ('student2', 'student'),
                            ('staff', 'staff'), ('staff2', 'staff'), ('admin', 'admin')):
            setattr(cls, name, new_test_user(
                cls.env, login=f'h_{name}', password=f'h_{name}_pw',
                groups=f'campusfix_complaint.group_{group}'))
        cls.category = cls.env['campusfix.category'].create({'name': 'Test category'})

    def _complaint(self, state='new'):
        return self.env['campusfix.complaint'].create({
            'subject': 'Broken light', 'description': 'Private details',
            'category_id': self.category.id, 'location': 'Room 1',
            'requester_id': self.student.id, 'assigned_to': self.staff.id,
            'state': state,
            'resolution_note': 'Original' if state == 'resolved' else False,
        })

    def _login(self, name):
        self.authenticate(f'h_{name}', f'h_{name}_pw')

    def _post(self, url, **data):
        return self.url_open(url, data={'csrf_token': self.csrf_token(), **data},
                             allow_redirects=False)

    def _resolve(self, complaint, note='Fixed it'):
        return self._post('/campusfix/api/resolution',
                          complaint_id=complaint.id, resolution_note=note)

    def test_detail_respects_access_rules(self):
        rec = self._complaint()
        api, page = f'/campusfix/api/complaint/{rec.id}', f'/campusfix/complaint/{rec.id}'
        for name, status in (('student', 200), ('staff', 200), ('admin', 200),
                             ('student2', 404), ('staff2', 404)):
            with self.subTest(user=name):
                self._login(name)
                self.assertEqual(self.url_open(api).status_code, status)
                self.assertEqual(self.url_open(page).status_code, status)
        self.authenticate(None, None)
        response = self.url_open(page, allow_redirects=False)
        self.assertEqual(response.status_code, 303)
        self.assertIn('/web/login', response.headers['Location'])

    def test_resolved_is_public(self):
        rec = self._complaint('resolved')
        self.authenticate(None, None)
        self.assertIn(rec.subject, self.url_open(f'/campusfix/complaint/{rec.id}').text)
        self.assertIn(rec.subject, self.url_open('/campusfix').text)
        listed = self.url_open('/campusfix/api/complaints').json()['complaints']
        self.assertIn(rec.id, [c['id'] for c in listed])

    def test_only_assigned_staff_or_admin_resolve(self):
        rec = self._complaint('in_progress')
        for name in ('student', 'student2', 'staff2'):
            with self.subTest(user=name):
                self._login(name)
                self.assertEqual(self._resolve(rec).status_code, 403)
                self._post(f'/campusfix/add_resolution/{rec.id}', resolution_note='Hack')
                self.assertEqual(rec.state, 'in_progress')
                self.assertFalse(rec.resolution_note)
        self._login('staff')
        self.assertEqual(self._resolve(rec).status_code, 200)
        self.assertEqual(rec.state, 'resolved')
        self.assertEqual(rec.resolution_note, 'Fixed it')

    def test_website_resolve(self):
        rec = self._complaint('in_progress')
        self._login('staff')
        self.assertIn('Mark Resolved', self.url_open(f'/campusfix/complaint/{rec.id}').text)
        self._post(f'/campusfix/add_resolution/{rec.id}', resolution_note='Done')
        self.assertEqual(rec.state, 'resolved')

    def test_refused_note_is_not_saved(self):
        self._login('admin')
        resolved, new = self._complaint('resolved'), self._complaint()
        self.assertEqual(self._resolve(resolved, 'Overwritten').status_code, 400)
        self.assertEqual(self._resolve(new, 'Too early').status_code, 400)
        self.env.invalidate_all()
        self.assertEqual(resolved.resolution_note, 'Original')
        self.assertFalse(new.resolution_note)

    def test_invalid_id_is_a_client_error(self):
        self._login('admin')
        response = self._post('/campusfix/api/resolution', complaint_id='abc', resolution_note='x')
        self.assertEqual(response.status_code, 400)

    def test_visitor_can_submit(self):
        self.authenticate(None, None)
        Complaint = self.env['campusfix.complaint']
        vals = {'subject': 'Visitor complaint', 'description': 'Details', 'location': 'Gate'}
        response = self._post('/campusfix/create_complaint', category_id=self.category.id, **vals)
        self.assertIn('/campusfix?submitted=1', response.headers['Location'])
        self.assertIn('was submitted', self.url_open('/campusfix?submitted=1').text)
        response = self._post('/campusfix/api/complaint', category=self.category.name, state='resolved', **vals)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(Complaint.browse(response.json()['complaint_id']).state, 'new')
        self.assertEqual(Complaint.search_count([('subject', '=', 'Visitor complaint')]), 2)

    def test_submit_validation(self):
        self._login('student')
        good = {'subject': 'Valid subject', 'description': 'Details', 'location': 'Gate',
                'category': self.category.name}
        for field, value in (('subject', 'ab'), ('description', ' '), ('location', ''), ('category', 'Nope')):
            with self.subTest(field=field):
                response = self._post('/campusfix/api/complaint', **{**good, field: value})
                self.assertEqual(response.status_code, 400)
        response = self._post('/campusfix/create_complaint', **{**good, 'category_id': 'abc'})
        self.assertIn('Please select a valid category.', response.text)
