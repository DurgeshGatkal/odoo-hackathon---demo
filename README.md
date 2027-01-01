# CampusFix

**A campus complaint tracker: students report problems, staff fix them, and everyone involved can follow the progress.**

[![Live site](https://img.shields.io/badge/Live_site-open-0b6f66)](https://campusfix-zeta-seven.vercel.app)
![Odoo 20](https://img.shields.io/badge/Odoo-20-714B67)
![React 19](https://img.shields.io/badge/React-19-149ECA)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6)
![PostgreSQL 16](https://img.shields.io/badge/PostgreSQL-16-4169E1)

### [Open the live site →](https://campusfix-zeta-seven.vercel.app)

After a quiet spell, the first visit can take a few extra seconds while Odoo starts. Ask the team for a demo login.

![CampusFix landing page](docs/images/landing.png)

## Contents

- [Purpose](#purpose)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [User flow](#user-flow)
- [Roles and permissions](#roles-and-permissions)
- [Data model](#data-model)
- [Project structure](#project-structure)
- [Run it on Windows](#run-it-on-windows)
- [Tests](#tests)
- [Deployment](#deployment)
- [Known limits](#known-limits)

## Purpose

When a light fails or a tap leaks on campus, it is often unclear who to tell, who is fixing it, and whether it is done. CampusFix gives each problem a reference number, one responsible person and a visible status.

We built it as practice for the Odoo Hackathon. It shows how to put a custom React website in front of Odoo while Odoo keeps control of the data and the rules.

## Features

- **Report** a problem with its category, location and priority
- **Follow** each complaint on a timeline, from new to resolved
- **Comment** to ask questions or add details
- **Assign** work to staff from an admin dashboard
- **Resolve** only with a note that says what was fixed
- **Browse** recently fixed problems without logging in
- Light and dark themes, for phones and laptops

| Admin dashboard | Complaint details |
| --- | --- |
| ![Admin dashboard](docs/images/dashboard.png) | ![Complaint details](docs/images/complaint.png) |

## Tech stack

| Part | Technology | Why we use it |
| --- | --- | --- |
| Backend | **Odoo 20** (Python 3.12) | Provides users, login, permissions, comments, change history and an admin panel, so we only write the complaint rules |
| Database | **PostgreSQL 16** | Stores all data. Odoo creates and updates the tables |
| Frontend | **React 19**, **TypeScript**, **Vite** | A simple, fast website designed for students |
| Styling | **Tailwind CSS**, **Motion** | Theme and animations |
| Server data | **TanStack Query** | Loads, caches and refreshes data from Odoo |
| Tests | Odoo tests, **Vitest**, **Playwright**, **axe** | Check rules, code, full workflows and accessibility |
| Hosting | **Vercel**, **Neon** | Vercel runs React and Odoo. Neon runs PostgreSQL |

## Architecture

```mermaid
flowchart LR
    U([User]) --> V{Vercel}
    V -->|pages| R[React website]
    V -->|data requests| O[Odoo 20]
    O --> D[(PostgreSQL)]
```

- **React** shows the screens. It never touches the database.
- **Odoo** checks who is asking, what they may do and whether the data is valid.
- **PostgreSQL** stores the result.

Both parts share one web address, so the login cookie works without extra setup. On a laptop, Vite does the job that Vercel does here.

### What happens when staff resolve a complaint

```mermaid
sequenceDiagram
    actor S as Staff
    participant R as React
    participant O as Odoo
    participant D as PostgreSQL
    S->>R: Writes a note, clicks Mark as resolved
    R->>O: Save note, then action_resolve
    O->>O: Check login, permission and stage
    O->>D: Save note, status and date
    O-->>R: Done, or the reason it was refused
    R-->>S: Shows Resolved, or the message
```

React uses Odoo's built-in JSON-RPC API and calls it as the logged-in user. Hiding a button is only for convenience: Odoo refuses a forbidden request even if it is sent without the website.

## User flow

```mermaid
flowchart LR
    A[Student reports] --> N([New])
    N -->|Admin picks staff| S([Assigned])
    S -->|Staff start work| P([In progress])
    P -->|Staff write the fix| F([Resolved])
```

Each action works only from the stage before it. The student can follow the status and comment throughout.

## Roles and permissions

| Action | Student | Staff | Admin |
| --- | --- | --- | --- |
| See complaints | Their own | Assigned to them | All |
| Report a problem | Yes | No | Yes |
| Comment | On their own | On assigned ones | On all |
| Assign staff | No | No | Yes |
| Start and resolve work | No | If assigned to them | Yes |
| Dashboard and categories | No | No | Yes |

Visitors without a login can see resolved complaints only, so resolution notes should not contain private information.

The rules are in [`ir.access.csv`](campusfix/campusfix_complaint/security/ir.access.csv) (who sees which records) and [`complaint.py`](campusfix/campusfix_complaint/models/complaint.py) (which steps are allowed).

## Data model

```mermaid
erDiagram
    USER ||--o{ COMPLAINT : reports
    USER |o--o{ COMPLAINT : "is assigned"
    CATEGORY ||--o{ COMPLAINT : groups
    COMPLAINT ||--o{ COMMENT : has
```

We wrote two models, `campusfix.complaint` and `campusfix.category`. Odoo provides users and comments.

## Project structure

```text
campusfix/campusfix_complaint/   Odoo module
├── models/                      Data, workflow and validation
├── security/                    Roles and access rules
├── views/                       Odoo's own screens
├── controllers/                 Public pages and a small JSON API
├── data/, demo/                 Starting categories and sample data
└── tests/                       Backend tests

campusfix-web/                   React website
├── src/pages/                   One file per screen
├── src/components/              Reusable parts
├── src/lib/odoo.ts              Sends requests to Odoo
└── e2e/                         Browser tests

deploy/vercel/                   Odoo container for Vercel
vercel.json                      Sends each address to React or Odoo
docker-compose.yml, deploy/      Alternative setup for your own server
start.ps1                        Starts everything on Windows
```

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

| Tests | Count | What they check |
| --- | --- | --- |
| Backend | 11 | Workflow, permissions, validation and public pages |
| Frontend unit | 14 | Error messages, sessions, filters and dates |
| Browser | 12 | Full workflow, blocked access, accessibility and layouts |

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

The browser tests create records, so they need their own database and Google Chrome. Stop `start.ps1` first, because Vite allows one development server per project:

```powershell
# In one terminal
.\venv\Scripts\python odoo\odoo-bin -c odoo.conf -d campus_e2e --http-port 8899 -i campusfix_complaint --with-demo

# In another
cd campusfix-web
$env:E2E_ODOO_DB = 'campus_e2e'
npm run e2e
```

## Deployment

### Vercel (the live site)

One Vercel project runs two services, set up in [`vercel.json`](vercel.json):

| Service | What it is |
| --- | --- |
| `frontend` | The React website, built from `campusfix-web/` |
| `odoo` | Odoo 20 in a container, built from [`deploy/vercel/Dockerfile`](deploy/vercel/Dockerfile) |

- **Database:** set `PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD` and `PGDATABASE` in the Vercel project. The database must already contain the installed module. We use Neon in the same region, Singapore.
- **Files:** a container's disk is not kept, so login sessions and attachments are stored in PostgreSQL. The small [`session_db`](deploy/vercel/addons/session_db/__init__.py) addon handles the sessions.
- **Security:** Odoo's database manager is blocked, and the sample passwords in this repository do not work on the live site.
- **Updates:** pushing to GitHub does not update the live site yet. Start a new deployment in Vercel. After changing a model or a view, also run `odoo-bin -u campusfix_complaint --stop-after-init` against the live database.

### Your own server

You need a Linux server with Docker and about 2 to 4 GB of memory, and a domain name pointing to it for HTTPS.

```sh
git clone https://github.com/DurgeshGatkal/odoo-hackathon---demo.git campusfix && cd campusfix
cp .env.example .env    # then fill it in
sh deploy/setup.sh --with-demo    # leave out --with-demo for no sample users
```

The setup replaces the default passwords before the site starts. Odoo's database manager is blocked.

This Docker setup has not been tested on a server yet.

## Known limits

- Scheduled jobs and live chat updates in Odoo's own screens are off on Vercel.
- Vercel containers and services are in beta.
- Photos, email notifications and due dates are not built yet.

## License

The Odoo module is declared as LGPL-3 in its manifest.
