#!/bin/sh
# The database address and password come from the project's environment variables:
# PGHOST, PGPORT, PGUSER, PGPASSWORD and PGDATABASE.
set -eu
mkdir -p /tmp/odoo
exec python /opt/odoo/odoo-bin -c /etc/odoo/odoo.conf --http-port "${PORT:-80}"
