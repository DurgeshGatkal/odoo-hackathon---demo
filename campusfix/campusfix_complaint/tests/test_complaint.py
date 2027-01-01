from odoo.exceptions import AccessError, UserError, ValidationError
from odoo.tests import TransactionCase, new_test_user


class TestComplaint(TransactionCase):

    @classmethod
    def setUpClass(cls):
        super().setUpClass()

        def user(login, group):
            return new_test_user(cls.env, login=login,
                                 groups='campusfix_complaint.' + group)

        cls.student = user('t_student', 'group_student')
        cls.student2 = user('t_student2', 'group_student')
        cls.staff = user('t_staff', 'group_staff')
        cls.admin = user('t_admin', 'group_admin')
        cls.category = cls.env['campusfix.category'].create({'name': 'Test'})

    def _create(self, **extra):
        vals = {'subject': 'Broken light', 'description': 'No light.',
                'category_id': self.category.id, 'location': 'Room 1', **extra}
        return self.env['campusfix.complaint'].with_user(self.student).create(vals)

    def test_workflow(self):
        rec = self._create(state='resolved', assigned_to=self.staff.id)
        self.assertEqual(rec.state, 'new')
        self.assertFalse(rec.assigned_to)
        rec.message_post(body='Any update?')
        as_admin = rec.with_user(self.admin)
        as_admin.assigned_to = self.staff
        as_admin.action_assign()
        as_staff = rec.with_user(self.staff)
        as_staff.action_start()
        with self.assertRaises(UserError):
            as_staff.action_resolve()
        as_staff.write({'resolution_note': 'Replaced the bulb.'})
        as_staff.action_resolve()
        self.assertEqual(rec.state, 'resolved')
        self.assertTrue(rec.resolved_date)

    def test_security(self):
        rec = self._create()
        with self.assertRaises(AccessError):
            rec.with_user(self.student2).read(['subject'])
        with self.assertRaises(AccessError):
            rec.with_user(self.student).write({'subject': 'Changed subject'})
        with self.assertRaises(AccessError):
            rec.with_user(self.staff).read(['subject'])
        with self.assertRaises(AccessError):
            rec.with_user(self.student).action_assign()

    def test_validation(self):
        with self.assertRaises(ValidationError):
            self._create(subject='ab')
