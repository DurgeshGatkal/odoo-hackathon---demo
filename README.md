# CampusFix

Students report campus problems, staff fix them, and everyone can follow the progress.

- **Backend:** Odoo 20 module with the data, workflow and access rules (`campusfix/campusfix_complaint`)
- **Frontend:** React and TypeScript website (`campusfix-web`)

```
Browser ─> one address ─┬─ React pages
                        └─ /web/... ─> Odoo 20 ─> PostgreSQL
```

The website calls the Odoo models through Odoo's built-in JSON-RPC, as the logged-in user. Odoo therefore enforces every permission and validation rule, whatever the website shows.

## Roles and workflow

`new → assigned → in progress → resolved`

| Role | Can do |
| --- | --- |
| Student | Report problems, follow and comment on their own |
| Staff | See the complaints assigned to them, start work, resolve with a note |
| Administrator | See everything, assign staff, manage categories, use the dashboard |

## Run it on Windows

You need Python 3.12, PostgreSQL 16 or newer, Git and Node 24.

1. Get this repository, then Odoo inside it:

   ```powershell
   git clone https://github.com/DurgeshGatkal/odoo-hackathon---demo.git C:\odoo-dev
   cd C:\odoo-dev
   git clone --depth 1 --branch 20.0 https://github.com/odoo/odoo.git
   py -3.12 -m venv venv
   .\venv\Scripts\python -m pip install -r odoo\requirements.txt
   ```

2. In SQL Shell (psql), create the database user with a password of your own:

   ```sql
   CREATE USER odoo WITH CREATEDB PASSWORD 'your-password';
   ```

3. Create `odoo.conf` in `C:\odoo-dev`:

   ```ini
   [options]
   db_host = localhost
   db_port = 5432
   db_user = odoo
   db_password = your-password
   db_name = campus
   addons_path = odoo/addons,campusfix
   http_port = 8069
   ```

4. Install the module with sample data (first time only):

   ```powershell
   .\venv\Scripts\python odoo\odoo-bin -c odoo.conf -i campusfix_complaint --with-demo --stop-after-init
   ```

5. Start everything:

   ```powershell
   powershell -ExecutionPolicy Bypass -File start.ps1
   ```

Open http://localhost:5173. Odoo's own screens are at http://localhost:8069.

Sample logins are `student@campusfix.test`, `student2@campusfix.test`, `staff@campusfix.test` and `admin@campusfix.test`, all with the password `campusfix-demo`. Use them on your own computer only.

New people are added in Odoo under Settings → Users, with the CampusFix role Student, Staff or Administrator.

## Tests

Backend:

```powershell
.\venv\Scripts\python odoo\odoo-bin -c odoo.conf -d campus_test -i campusfix_complaint --test-tags /campusfix_complaint --stop-after-init
```

Frontend:

```powershell
cd campusfix-web
npm test
npm run build
```

The browser tests create records, so they need their own database and Google Chrome:

```powershell
# In one terminal
.\venv\Scripts\python odoo\odoo-bin -c odoo.conf -d campus_e2e --http-port 8899 -i campusfix_complaint --with-demo

# In another
cd campusfix-web
$env:E2E_ODOO_DB = 'campus_e2e'
npm run e2e
```

## Put it online

You need a Linux server with Docker and about 2 to 4 GB of memory, and a domain name pointing to it for HTTPS.

```sh
git clone https://github.com/DurgeshGatkal/odoo-hackathon---demo.git campusfix && cd campusfix
cp .env.example .env    # then fill it in
sh deploy/setup.sh --with-demo    # leave out --with-demo for no sample users
```

The setup replaces the default passwords before the site starts. Odoo's database manager is blocked.
## Live site on Vercel

https://campusfix-zeta-seven.vercel.app runs the whole project in one Vercel project:

- `frontend`: the React site, built from `campusfix-web/`
- `odoo`: Odoo 20 in a container, built from `deploy/vercel/Dockerfile`
- PostgreSQL runs on Neon, in the same region (Singapore). Vercel gets its address and password from the `PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD` and `PGDATABASE` environment variables.

`vercel.json` decides which addresses go to React and which go to Odoo, and blocks Odoo's database manager.

Container disks are not kept, so login sessions (`deploy/vercel/addons/session_db`) and attachments are stored in PostgreSQL. Scheduled jobs are off. After a quiet spell, the first visit takes a little longer while the container starts.

Changing a model or a view also needs a module upgrade on the live database: run `odoo-bin -u campusfix_complaint --stop-after-init` with the same `PG...` variables set.

