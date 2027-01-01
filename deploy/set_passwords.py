"""Run with `odoo shell`. Replaces the well-known default passwords."""
import os

admin_password = os.environ.get('ADMIN_PASSWORD', '')
demo_password = os.environ.get('DEMO_PASSWORD', '')
if len(admin_password) < 12:
    raise SystemExit('ADMIN_PASSWORD must have at least 12 characters.')

env.ref('base.user_admin').password = admin_password

others = env['res.users'].search([('login', 'in', [
    'demo', 'light', 'portal', 'student@campusfix.test', 'student2@campusfix.test',
    'staff@campusfix.test', 'admin@campusfix.test'])])
if others:
    if len(demo_password) < 8:
        raise SystemExit('Demo users exist, so DEMO_PASSWORD must have at least 8 characters.')
    for user in others:
        user.password = demo_password
env.cr.commit()
print('Passwords changed for', 1 + len(others), 'users.')
