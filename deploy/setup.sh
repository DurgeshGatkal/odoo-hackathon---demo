#!/bin/sh
# First-time setup on the server. Add --with-demo to create the sample users.
set -eu
cd "$(dirname "$0")/.."
[ -f .env ] || { echo "Copy .env.example to .env and fill it in first."; exit 1; }
docker compose build web
docker compose run --rm odoo odoo -i campusfix_complaint --stop-after-init "$@"
# The site starts only after the default passwords are gone
docker compose run --rm -T odoo odoo shell --no-http < deploy/set_passwords.py
docker compose up -d
echo "CampusFix is running."
