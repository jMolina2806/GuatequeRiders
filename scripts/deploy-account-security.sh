#!/usr/bin/env bash
set -euo pipefail
umask 077

cd /opt/guatequeriders

: "${EXPECTED_COMMIT:?Set EXPECTED_COMMIT to the approved commit SHA}"
if [[ "$(git rev-parse HEAD)" != "$EXPECTED_COMMIT" ]]; then
  echo 'Git HEAD does not match the approved commit; deployment aborted.' >&2
  exit 1
fi
if [[ -n "$(git status --porcelain --untracked-files=no)" ]]; then
  echo 'Tracked local changes detected; deployment aborted.' >&2
  exit 1
fi

for file in .env.preview docker-compose.preview.yml docker-compose.access.yml docker-compose.email.yml; do
  test -f "$file" || { echo "Missing required file: $file" >&2; exit 1; }
done
chmod 600 .env.preview

project=guatequeriders-preview
base=(sudo docker compose -p "$project" --env-file .env.preview -f docker-compose.preview.yml -f docker-compose.access.yml)
dc=(sudo docker compose -p "$project" --env-file .env.preview -f docker-compose.preview.yml -f docker-compose.access.yml -f docker-compose.email.yml)

"${base[@]}" config --quiet
"${dc[@]}" config --quiet

python3 - <("${base[@]}" config --format json) <("${dc[@]}" config --format json) <<'PY'
import json
import sys
from urllib.parse import urlparse

with open(sys.argv[1], encoding="utf-8") as file:
    original = json.load(file)
with open(sys.argv[2], encoding="utf-8") as file:
    updated = json.load(file)
if original.get("volumes") != updated.get("volumes"):
    sys.exit("Compose overlay changes volumes; deployment aborted.")
if original.get("services", {}).get("postgres") != updated.get("services", {}).get("postgres"):
    sys.exit("Compose overlay changes PostgreSQL; deployment aborted.")
for service in ("api", "web", "postgres", "preview-access"):
    if service not in original.get("services", {}) or service not in updated.get("services", {}):
        sys.exit(f"Existing Compose service missing: {service}")
email = updated["services"]["api"].get("environment", {})
url = urlparse(email.get("APP_PUBLIC_URL", ""))
if url.scheme != "https" or not url.netloc or url.username or url.password or url.query or url.fragment:
    sys.exit("APP_PUBLIC_URL must be an HTTPS origin.")
required = {
    "MAIL_ENABLED": "true",
    "MAIL_HOST": "smtp.mail.ovh.net",
    "MAIL_PORT": "465",
    "MAIL_SSL": "true",
    "MAIL_STARTTLS": "false",
    "MAIL_SMTP_AUTH": "true",
    "MAIL_USERNAME": "info@guatequeriders.es",
    "MAIL_FROM": "info@guatequeriders.es",
}
for key, value in required.items():
    if str(email.get(key, "")).lower() != value.lower():
        sys.exit(f"Invalid mail setting: {key}")
password = email.get("MAIL_PASSWORD", "")
if not password or password in ("INTRODUCIR_EN_EL_VPS", "INTRODUCIR_LA_CONTRASEÑA_REAL_EN_EL_VPS"):
    sys.exit("MAIL_PASSWORD must be configured privately on the VPS.")
PY

api_id=$("${base[@]}" ps -q api)
db_id=$("${base[@]}" ps -q postgres)
web_id=$("${base[@]}" ps -q web)
access_id=$("${base[@]}" ps -q preview-access)
if [[ -z "$api_id" || -z "$db_id" || -z "$web_id" || -z "$access_id" ]]; then
  echo 'Existing preview/access stack is incomplete; deployment aborted.' >&2
  exit 1
fi
if [[ "$(sudo docker inspect -f '{{.State.Running}}' "$db_id")" != "true" ]]; then
  echo 'PostgreSQL is not running; deployment aborted.' >&2
  exit 1
fi
db_mounts=$(sudo docker inspect -f '{{json .Mounts}}' "$db_id")
db_image=$(sudo docker inspect -f '{{.Image}}' "$db_id")

sudo docker inspect "$api_id" | python3 -c '
import json, sys
container = json.load(sys.stdin)[0]
for bindings in (container["HostConfig"].get("PortBindings") or {}).values():
    for binding in bindings or []:
        if binding.get("HostIp", "") not in ("127.0.0.1", "::1"):
            sys.exit("API port is publicly bound; deployment aborted.")
'

backup_root=/var/backups/guatequeriders
before=$(sudo find "$backup_root" -mindepth 1 -maxdepth 1 -type d -name '????-??-??_??-??-??' -printf '%f\n' 2>/dev/null | sort | tail -n 1 || true)
sudo systemctl start guatequeriders-backup.service
if [[ "$(sudo systemctl show -p Result --value guatequeriders-backup.service)" != "success" ||
      "$(sudo systemctl show -p ExecMainStatus --value guatequeriders-backup.service)" != "0" ]]; then
  echo 'Existing backup service did not finish successfully; deployment aborted.' >&2
  exit 1
fi
after=$(sudo find "$backup_root" -mindepth 1 -maxdepth 1 -type d -name '????-??-??_??-??-??' -printf '%f\n' | sort | tail -n 1)
if [[ -z "$after" || "$after" == "$before" ]] || ! sudo test -s "$backup_root/$after/SHA256SUMS"; then
  echo 'Fresh verified local backup not found; deployment aborted.' >&2
  exit 1
fi

"${dc[@]}" build api web
"${dc[@]}" up -d --no-deps api web

if [[ "$("${dc[@]}" ps -q postgres)" != "$db_id" ||
      "$(sudo docker inspect -f '{{json .Mounts}}' "$db_id")" != "$db_mounts" ||
      "$(sudo docker inspect -f '{{.Image}}' "$db_id")" != "$db_image" ]]; then
  echo 'PostgreSQL identity, image or mounts changed; inspect immediately.' >&2
  exit 1
fi

healthy=false
for attempt in $(seq 1 90); do
  if "${dc[@]}" exec -T web wget -qO- http://api:8080/api/health 2>/dev/null | grep -q '"status":"ok"'; then
    healthy=true
    break
  fi
  sleep 2
done

"${dc[@]}" ps
if [[ "$healthy" != true ]]; then
  echo "API health check failed. Keep PostgreSQL and volumes intact. Backup: $backup_root/$after" >&2
  exit 1
fi

if ! sudo docker exec "$db_id" sh -ec 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Atqc "SELECT count(*) FROM flyway_schema_history WHERE version = '\''102'\'' AND success = true"' | grep -qx '1'; then
  echo 'Flyway V102 was not verified; inspect API and migration logs.' >&2
  exit 1
fi

printf 'Deployment healthy. PostgreSQL preserved. Verified backup: %s/%s\n' "$backup_root" "$after"
