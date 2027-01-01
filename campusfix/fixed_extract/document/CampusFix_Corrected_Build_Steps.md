# CampusFix: corrected build steps (Odoo 20, solo practice)

## Corrections to the original guide

| Problem | Effect | Fix used here |
| --- | --- | --- |
| Model and view code is abridged or missing (imports, `ADMIN`, fields, most files) | The project can’t be built from it | Full files below |
| No access rows for categories | Students can’t pick a category | Two rows added |
| Complaint inherits `mail.thread` without changing the post permission | Students can’t comment | `_mail_post_access = 'read'` |
| `action_assign` has no role check | Staff could call it on a record already linked to them | Admin check in Python |
| The `admin` login isn’t added to the CampusFix admin group | The Step 3 check fails: no app menu | `user_ids` in `groups.xml` |
| Startup log lines are described in the wrong order | You may think startup failed | See “Running the server” |
| `launch.json` path is missing a backslash | F5 config isn’t found | `C:\odoo-dev\.vscode\launch.json` |

The guide is right that Odoo 20 uses a single `ir.access.csv`.

## Step 0: Set up from zero (Windows)

Do the parts in order, and don’t continue until each check passes. You need a good internet connection.

### 0.1 Install the programs

| Program | Where | What to select |
| --- | --- | --- |
| Git | git-scm.com/downloads | Default options |
| Python 3.12 | python.org/downloads/release/python-31210 | “Windows installer (64-bit)”, then tick **Add python.exe to PATH** |
| PostgreSQL 16 or newer | postgresql.org/download/windows | Keep port 5432 and write down the `postgres` password you set |
| A code editor (Antigravity IDE or VS Code) | antigravity.google/download or code.visualstudio.com | Default options |

Restart the computer, open PowerShell and check:

```powershell
git --version
py -3.12 --version
```

**Check:** both print a version number.

### 0.2 Create the Odoo database user

Open **SQL Shell (psql)** from the Start menu. Press Enter to accept Server, Database, Port and Username, then type your `postgres` password (nothing appears as you type). Run:

```sql
CREATE USER odoo WITH CREATEDB PASSWORD 'odoo';
\du
```

**Check:** the list shows `odoo` with `Create DB`.

### 0.3 Download Odoo 20

```powershell
mkdir C:\odoo-dev
cd C:\odoo-dev
git clone --depth 1 --branch 20.0 https://github.com/odoo/odoo.git
mkdir campusfix
```

**Check:** `C:\odoo-dev` contains `odoo` and `campusfix`. Don’t edit anything inside `odoo`.

### 0.4 Create the virtual environment and install requirements

```powershell
py -3.12 -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r odoo\requirements.txt
```

If activation is blocked, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, then activate again.

If pip says **Microsoft Visual C++ 14.0 or greater is required**, install Visual Studio Build Tools with the “Desktop development with C++” workload, reopen PowerShell, activate and rerun the last command.

**Check:** the prompt starts with `(venv)` and pip finishes without `ERROR` lines.

### 0.5 Create the configuration file

In your editor, open the folder `C:\odoo-dev` and create `odoo.conf`:

```ini
[options]
db_host = localhost
db_port = 5432
db_user = odoo
db_password = odoo
db_name = campus
addons_path = odoo/addons,campusfix
http_port = 8069
```

**Check:** the file name is exactly `odoo.conf`, not `odoo.conf.txt`.

In every new terminal, run this before any Odoo command:

```powershell
cd C:\odoo-dev
.\venv\Scripts\Activate.ps1
```

## Running the server

To apply changes, stop the server with Ctrl+C, then run:

```powershell
python odoo/odoo-bin -c odoo.conf -u campusfix_complaint
```

Wait for both `HTTP service running on ...:8069` and `Modules loaded.` (the HTTP line usually comes first), with no ERROR or CRITICAL lines. Then open http://localhost:8069.

## Step 1: Skeleton

```powershell
cd C:\odoo-dev
mkdir campusfix\campusfix_complaint
cd campusfix\campusfix_complaint
mkdir models, controllers, security, data, views, demo, tests
New-Item __init__.py
cd C:\odoo-dev
```

**`campusfix_complaint/__manifest__.py`**

```python
{
    'name': 'CampusFix',
    'version': '20.0.1.0.0',
    'category': 'Services',
    'summary': 'Campus complaint tracking',
    'author': 'CampusFix Team',
    'depends': ['mail'],
    'data': [],
    'demo': [],
    'application': True,
    'license': 'LGPL-3',
}
```

Create each file in your editor inside `C:\odoo-dev\campusfix\campusfix_complaint`, paste the code and save. Indentation matters in Python.

Leave `__init__.py` empty for now. Install:

```powershell
python odoo/odoo-bin -c odoo.conf -i campusfix_complaint --with-demo
```

**Check:** the server starts with no errors. Log in with `admin` / `admin`. There’s no CampusFix menu yet, which is expected.

## Step 2: Models, security and data

**`campusfix_complaint/models/__init__.py`**

```python
from . import category
from . import complaint
```

**`campusfix_complaint/models/category.py`**

```python
from odoo import fields, models


class CampusCategory(models.Model):
    _name = 'campusfix.category'
    _description = 'Complaint Category'
    _order = 'name'

    name = fields.Char(required=True)

    _name_unique = models.Constraint('UNIQUE(name)', 'This category already exists.')
```

**`campusfix_complaint/models/complaint.py`**

```python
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
        'Status', default='new', required=True, readonly=True,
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
```

**`campusfix_complaint/security/groups.xml`**

```xml
<?xml version="1.0" encoding="utf-8"?>
<odoo>
    <record id="privilege_campusfix" model="res.groups.privilege">
        <field name="name">CampusFix</field>
    </record>

    <record id="group_student" model="res.groups">
        <field name="name">Student</field>
        <field name="privilege_id" ref="privilege_campusfix"/>
        <field name="implied_ids" eval="[(4, ref('base.group_user'))]"/>
    </record>

    <record id="group_staff" model="res.groups">
        <field name="name">Staff</field>
        <field name="privilege_id" ref="privilege_campusfix"/>
        <field name="implied_ids" eval="[(4, ref('base.group_user'))]"/>
    </record>

    <record id="group_admin" model="res.groups">
        <field name="name">Administrator</field>
        <field name="privilege_id" ref="privilege_campusfix"/>
        <field name="implied_ids" eval="[(4, ref('base.group_user'))]"/>
        <field name="user_ids" eval="[(4, ref('base.user_root')), (4, ref('base.user_admin'))]"/>
    </record>
</odoo>
```

**`campusfix_complaint/security/ir.access.csv`**

```csv
id,name,model_id,group_id/id,operation,domain
complaint_student,Student: own complaints,campusfix.complaint,campusfix_complaint.group_student,cr,"[('requester_id','=',user.id)]"
complaint_staff,Staff: assigned complaints,campusfix.complaint,campusfix_complaint.group_staff,ru,"[('assigned_to','=',user.id)]"
complaint_admin,Admin: all complaints,campusfix.complaint,campusfix_complaint.group_admin,crud,
category_user,Users: read categories,campusfix.category,base.group_user,r,
category_admin,Admin: manage categories,campusfix.category,campusfix_complaint.group_admin,crud,
```

**`campusfix_complaint/data/data.xml`**

```xml
<?xml version="1.0" encoding="utf-8"?>
<odoo noupdate="1">
    <record id="seq_complaint" model="ir.sequence">
        <field name="name">Campus Complaint</field>
        <field name="code">campusfix.complaint</field>
        <field name="prefix">CF/</field>
        <field name="padding">4</field>
        <field name="company_id" eval="False"/>
    </record>
    <record id="category_electrical" model="campusfix.category">
        <field name="name">Electrical</field>
    </record>
    <record id="category_water" model="campusfix.category">
        <field name="name">Water</field>
    </record>
    <record id="category_internet" model="campusfix.category">
        <field name="name">Internet</field>
    </record>
</odoo>
```

In `__init__.py` add:

```python
from . import models
```

In the manifest set:

```python
    'data': [
        'security/groups.xml',
        'security/ir.access.csv',
        'data/data.xml',
    ],
```

**Check:** run the update command. No errors.

## Step 3: Views and menus

**`campusfix_complaint/views/complaint_views.xml`**

```xml
<?xml version="1.0" encoding="utf-8"?>
<odoo>
    <record id="complaint_view_form" model="ir.ui.view">
        <field name="name">campusfix.complaint.form</field>
        <field name="model">campusfix.complaint</field>
        <field name="arch" type="xml">
            <form>
                <header>
                    <button name="action_assign" string="Assign" type="object" class="btn-primary"
                            invisible="state != 'new' or not id" groups="campusfix_complaint.group_admin"/>
                    <button name="action_start" string="Start Work" type="object" class="btn-primary"
                            invisible="state != 'assigned'"
                            groups="campusfix_complaint.group_staff,campusfix_complaint.group_admin"/>
                    <button name="action_resolve" string="Resolve" type="object" class="btn-primary"
                            invisible="state != 'in_progress'"
                            groups="campusfix_complaint.group_staff,campusfix_complaint.group_admin"/>
                    <field name="state" widget="statusbar"/>
                </header>
                <sheet>
                    <field name="is_admin" invisible="1"/>
                    <div class="oe_title">
                        <h1><field name="name"/></h1>
                    </div>
                    <group>
                        <group>
                            <field name="subject" readonly="id and not is_admin"/>
                            <field name="category_id" readonly="id and not is_admin"
                                   options="{'no_create': True}"/>
                            <field name="location" readonly="id and not is_admin"/>
                            <field name="priority" readonly="id and not is_admin"/>
                        </group>
                        <group>
                            <field name="requester_id"/>
                            <field name="assigned_to" readonly="not is_admin or state == 'resolved'"
                                   options="{'no_create': True}"/>
                            <field name="resolved_date" invisible="not resolved_date"/>
                        </group>
                    </group>
                    <group>
                        <field name="description" readonly="id and not is_admin"/>
                        <field name="resolution_note" invisible="state in ('new', 'assigned')"
                               readonly="state != 'in_progress' and not is_admin"/>
                    </group>
                </sheet>
                <chatter/>
            </form>
        </field>
    </record>

    <record id="complaint_view_list" model="ir.ui.view">
        <field name="name">campusfix.complaint.list</field>
        <field name="model">campusfix.complaint</field>
        <field name="arch" type="xml">
            <list>
                <field name="name"/>
                <field name="subject"/>
                <field name="category_id"/>
                <field name="location"/>
                <field name="requester_id"/>
                <field name="assigned_to"/>
                <field name="priority"/>
                <field name="state" widget="badge"
                       decoration-info="state == 'new'"
                       decoration-warning="state in ('assigned', 'in_progress')"
                       decoration-success="state == 'resolved'"/>
            </list>
        </field>
    </record>

    <record id="complaint_view_kanban" model="ir.ui.view">
        <field name="name">campusfix.complaint.kanban</field>
        <field name="model">campusfix.complaint</field>
        <field name="arch" type="xml">
            <kanban>
                <templates>
                    <t t-name="card">
                        <field name="subject" class="fw-bold"/>
                        <field name="name" class="text-muted"/>
                        <field name="location"/>
                        <field name="state"/>
                    </t>
                </templates>
            </kanban>
        </field>
    </record>

    <record id="complaint_view_search" model="ir.ui.view">
        <field name="name">campusfix.complaint.search</field>
        <field name="model">campusfix.complaint</field>
        <field name="arch" type="xml">
            <search>
                <field name="subject"/>
                <field name="name"/>
                <field name="location"/>
                <filter name="open" string="Open" domain="[('state', '!=', 'resolved')]"/>
                <filter name="resolved" string="Resolved" domain="[('state', '=', 'resolved')]"/>
                <filter name="by_state" string="Status" context="{'group_by': 'state'}"/>
                <filter name="by_category" string="Category" context="{'group_by': 'category_id'}"/>
            </search>
        </field>
    </record>

    <record id="complaint_view_graph" model="ir.ui.view">
        <field name="name">campusfix.complaint.graph</field>
        <field name="model">campusfix.complaint</field>
        <field name="arch" type="xml">
            <graph string="Complaints" type="bar">
                <field name="category_id"/>
                <field name="state"/>
            </graph>
        </field>
    </record>

    <record id="complaint_view_pivot" model="ir.ui.view">
        <field name="name">campusfix.complaint.pivot</field>
        <field name="model">campusfix.complaint</field>
        <field name="arch" type="xml">
            <pivot string="Complaints">
                <field name="category_id" type="row"/>
                <field name="state" type="col"/>
            </pivot>
        </field>
    </record>

    <record id="complaint_action" model="ir.actions.act_window">
        <field name="name">Complaints</field>
        <field name="res_model">campusfix.complaint</field>
        <field name="view_mode">list,kanban,form</field>
    </record>

    <record id="dashboard_action" model="ir.actions.act_window">
        <field name="name">Dashboard</field>
        <field name="res_model">campusfix.complaint</field>
        <field name="view_mode">graph,pivot</field>
    </record>

    <record id="category_action" model="ir.actions.act_window">
        <field name="name">Categories</field>
        <field name="res_model">campusfix.category</field>
        <field name="view_mode">list,form</field>
    </record>
</odoo>
```

**`campusfix_complaint/views/menu_views.xml`**

```xml
<?xml version="1.0" encoding="utf-8"?>
<odoo>
    <menuitem id="menu_root" name="CampusFix"
              groups="group_student,group_staff,group_admin"/>
    <menuitem id="menu_complaints" name="Complaints" parent="menu_root"
              action="complaint_action" sequence="10"/>
    <menuitem id="menu_dashboard" name="Dashboard" parent="menu_root"
              action="dashboard_action" sequence="20" groups="group_admin"/>
    <menuitem id="menu_categories" name="Categories" parent="menu_root"
              action="category_action" sequence="30" groups="group_admin"/>
</odoo>
```

Add these to the end of the manifest’s `data` list:

```python
        'views/complaint_views.xml',
        'views/menu_views.xml',
```

**Check:** update, refresh the browser, open CampusFix, and create a complaint. You should get a `CF/...` reference.

## Step 4: Demo users and complaints

**`campusfix_complaint/demo/demo.xml`**

```xml
<?xml version="1.0" encoding="utf-8"?>
<odoo noupdate="1">
    <record id="user_student" model="res.users" context="{'no_reset_password': True}">
        <field name="name">Student One</field>
        <field name="login">student@campusfix.test</field>
        <field name="password">campusfix-demo</field>
        <field name="group_ids" eval="[(4, ref('campusfix_complaint.group_student'))]"/>
    </record>
    <record id="user_student2" model="res.users" context="{'no_reset_password': True}">
        <field name="name">Student Two</field>
        <field name="login">student2@campusfix.test</field>
        <field name="password">campusfix-demo</field>
        <field name="group_ids" eval="[(4, ref('campusfix_complaint.group_student'))]"/>
    </record>
    <record id="user_staff" model="res.users" context="{'no_reset_password': True}">
        <field name="name">Staff Member</field>
        <field name="login">staff@campusfix.test</field>
        <field name="password">campusfix-demo</field>
        <field name="group_ids" eval="[(4, ref('campusfix_complaint.group_staff'))]"/>
    </record>
    <record id="user_campus_admin" model="res.users" context="{'no_reset_password': True}">
        <field name="name">Campus Admin</field>
        <field name="login">admin@campusfix.test</field>
        <field name="password">campusfix-demo</field>
        <field name="group_ids" eval="[(4, ref('campusfix_complaint.group_admin'))]"/>
    </record>
    <record id="demo_fan" model="campusfix.complaint">
        <field name="subject">Fan not working</field>
        <field name="description">The ceiling fan does not start.</field>
        <field name="category_id" ref="category_electrical"/>
        <field name="location">Room 101</field>
        <field name="requester_id" ref="user_student"/>
    </record>
    <record id="demo_tap" model="campusfix.complaint">
        <field name="subject">Leaking tap</field>
        <field name="description">The tap drips all day.</field>
        <field name="category_id" ref="category_water"/>
        <field name="location">Hostel A</field>
        <field name="requester_id" ref="user_student"/>
    </record>
    <record id="demo_wifi" model="campusfix.complaint">
        <field name="subject">Wi-Fi keeps dropping</field>
        <field name="description">Connection drops every few minutes.</field>
        <field name="category_id" ref="category_internet"/>
        <field name="location">Library</field>
        <field name="requester_id" ref="user_student2"/>
    </record>
</odoo>
```

In the manifest set `'demo': ['demo/demo.xml'],` and run the update command. Demo data loads because you installed with `--with-demo`.

All four demo logins end in `@campusfix.test` and use password `campusfix-demo`. Use them for local practice only.

| Login | Should see |
| --- | --- |
| student | 2 demo complaints, Complaints menu only |
| student2 | 1 demo complaint, Complaints menu only |
| staff | Nothing until a complaint is assigned |
| admin | All complaints, plus Dashboard and Categories |

## Step 5: Stats API

**`campusfix_complaint/controllers/__init__.py`**

```python
from . import main
```

**`campusfix_complaint/controllers/main.py`**

```python
from odoo import http
from odoo.http import request


class CampusFixApi(http.Controller):

    @http.route('/campusfix/api/stats', type='http', auth='user',
                methods=['GET'], readonly=True)
    def stats(self):
        groups = request.env['campusfix.complaint']._read_group([], ['state'], ['__count'])
        return request.make_json_response({state: count for state, count in groups})
```

Add to the root `__init__.py`:

```python
from . import controllers
```

**Check:** update, log in, and visit http://localhost:8069/campusfix/api/stats. You’ll see counts by status, limited to what that user may read.

## Step 6: Tests

**`campusfix_complaint/tests/__init__.py`**

```python
from . import test_complaint
```

**`campusfix_complaint/tests/test_complaint.py`**

```python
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
```

Stop the server, then run:

```powershell
python odoo/odoo-bin -c odoo.conf -u campusfix_complaint --test-enable --test-tags /campusfix_complaint --stop-after-init
```

**Check:** the log says `0 failed, 0 error(s) of 3 tests`.

## Final walkthrough

1. As student, try the subject `ab` (rejected), then submit a valid complaint and post a comment.
2. As admin, open it, choose Staff Member under Assigned To, and click **Assign**.
3. As staff, click **Start Work**, then **Resolve** with no note (rejected). Add a note and click **Resolve**.
4. As student2, confirm the complaint is not visible.
5. As admin, open Dashboard.
6. Narrow the browser to phone width and check the screens.

## If something fails

| You see | Do this |
| --- | --- |
| Module not found | Check that `campusfix\campusfix_complaint\__manifest__.py` exists and `addons_path` matches |
| XML or Python traceback | Read the last lines for the file and line number |
| Password authentication failed | Check that the user and password in `odoo.conf` match 0.2 |
| Connection refused on port 5432 | Open `services.msc` and start the PostgreSQL service |
| Port 8069 already in use | Stop the other Odoo terminal |
| No demo users | In SQL Shell run `DROP DATABASE campus;` (this erases it), then run the Step 1 install command again |

## For 2 January

Reuse the pattern, not the names: list the roles, then the models and fields, then the workflow states, then access rows, then views. Finish one complete workflow before adding extras.

The guide says Round 1 requires Git use by at least two members, so restore that part with your team. Also confirm with the organisers which Odoo version to use and whether you may reuse practice code.
