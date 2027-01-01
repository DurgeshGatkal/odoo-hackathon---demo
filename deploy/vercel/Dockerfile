# The Odoo part of the Vercel project. Built from the repository root.
FROM python:3.12-slim-bookworm

RUN apt-get update \
 && apt-get install -y --no-install-recommends git ca-certificates libmagic1 \
 && rm -rf /var/lib/apt/lists/*

# The exact Odoo 20 commit this project was tested with, and only the modules it uses
ARG ODOO_COMMIT=cb546d1e6f0c9b4be476c2b9950049ac174b2cfa
RUN git init -q /opt/odoo && cd /opt/odoo \
 && git remote add origin https://github.com/odoo/odoo.git \
 && git sparse-checkout set --no-cone '/*' '!/addons/*' '!/doc/' '!/setup/' '!/.github/' \
    $(for m in api_doc auth_passkey auth_signup auth_totp auth_totp_mail base_import base_import_module \
      base_install_request base_report_wkhtmltox base_setup bus google_gmail html_editor iap iap_mail \
      mail mail_bot microsoft_outlook mysubscription partner_autocomplete phone_validation privacy_lookup \
      rpc sms web web_tour web_unsplash; do echo "/addons/$m/"; done) \
 && git fetch -q --depth 1 --filter=blob:none origin "$ODOO_COMMIT" \
 && git checkout -q FETCH_HEAD && rm -rf .git

# python-ldap is skipped (no LDAP login here); psycopg2-binary needs no compiler
RUN grep -viE '^(python-ldap|psycopg2)' /opt/odoo/requirements.txt > /tmp/requirements.txt \
 && pip install --no-cache-dir --only-binary=:all: --no-binary=ofxparse,vobject,pyusb,docopt,num2words \
    -r /tmp/requirements.txt psycopg2-binary==2.9.9 phonenumbers \
 && python -m compileall -q /opt/odoo/odoo /opt/odoo/addons || true
RUN python -c "import psycopg2, lxml, babel, werkzeug, sass, PIL"

COPY deploy/vercel/odoo.conf deploy/vercel/start.sh /etc/odoo/
COPY deploy/vercel/addons /opt/extra
COPY campusfix/campusfix_complaint /opt/extra/campusfix_complaint

ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 HOME=/tmp
EXPOSE 80
CMD ["sh", "/etc/odoo/start.sh"]
