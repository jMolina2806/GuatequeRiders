#!/usr/bin/env bash
# Run only after the owner authorizes deployment. Never changes the database service or volumes.
set -euo pipefail
cd /opt/guatequeriders
umask 077

: "${EXPECTED_COMMIT:?Set EXPECTED_COMMIT to the reviewed and approved commit SHA}"
test "$(git rev-parse HEAD)" = "$EXPECTED_COMMIT"
test -z "$(git status --porcelain --untracked-files=no)"
test -f .env.preview
test -f docker-compose.preview.yml
test -f docker-compose.access.yml
chmod 600 .env.preview

base=(docker compose --env-file .env.preview -f docker-compose.preview.yml -f docker-compose.access.yml)
api_id=$("${base[@]}" ps -q api)
if [[ -z "$api_id" ]]; then
  printf '%s\n' 'Existing API not found. Set COMPOSE_PROJECT_NAME to the existing project; do not create a new stack.' >&2
  exit 1
fi
project=$(docker inspect -f '{{ index .Config.Labels "com.docker.compose.project" }}' "$api_id")
dc=(docker compose -p "$project" --env-file .env.preview -f docker-compose.preview.yml -f docker-compose.access.yml -f docker-compose.email.yml)
"${dc[@]}" config --quiet

# Discover the existing PostgreSQL service without assuming its service or volume name.
db_id=''
while IFS= read -r candidate; do
  image=$(docker inspect -f '{{.Config.Image}}' "$candidate")
  case "$image" in
    postgres:*|*/postgres:*|postgres@*|*/postgres@*)
      if [[ -n "$db_id" ]]; then printf '%s\n' 'Multiple PostgreSQL containers; aborting.' >&2; exit 1; fi
      db_id=$candidate
      ;;
  esac
done < <(docker ps -q --filter "label=com.docker.compose.project=$project")
test -n "$db_id"
db_service=$(docker inspect -f '{{ index .Config.Labels "com.docker.compose.service" }}' "$db_id")
db_mounts=$(docker inspect -f '{{json .Mounts}}' "$db_id")

# The API must only be reachable through the trusted proxy, which supplies client IPs.
docker inspect "$api_id" | python3 -c '
import json, sys
c = json.load(sys.stdin)[0]
for bindings in (c["HostConfig"].get("PortBindings") or {}).values():
    for binding in bindings or []:
        if binding.get("HostIp", "") not in ("127.0.0.1", "::1"):
            sys.exit("API port is publicly bound. Restrict it to loopback/private proxy before deployment.")
'

"${dc[@]}" build api web
backup="backups/account-security-$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$backup"
cp .env.preview "$backup/env.preview"
docker inspect -f '{{.Image}}' "$api_id" > "$backup/api-image-id"
printf '%s\n' "$db_mounts" > "$backup/database-mounts.json"
docker exec "$db_id" sh -ec 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$backup/database.dump"
test -s "$backup/database.dump"
docker exec -i "$db_id" pg_restore --list < "$backup/database.dump" > "$backup/database-contents.txt"

# Only recreate the API and frontend. Flyway applies V102 when the API starts.
"${dc[@]}" up -d --no-deps api web
test "$("${dc[@]}" ps -q "$db_service")" = "$db_id"
test "$(docker inspect -f '{{json .Mounts}}' "$db_id")" = "$db_mounts"

healthy=false
for attempt in $(seq 1 60); do
  if "${dc[@]}" exec -T api bash -c 'exec 3<>/dev/tcp/127.0.0.1/8080; printf "GET /api/health HTTP/1.0\r\nHost: localhost\r\n\r\n" >&3; head -n 1 <&3' 2>/dev/null | grep -q '200'; then
    healthy=true
    break
  fi
  sleep 2
done
"${dc[@]}" ps
if [[ "$healthy" != true ]]; then
  printf 'API did not become healthy. Inspect logs; backup: %s. Do not remove volumes or restore automatically.\n' "$backup" >&2
  exit 1
fi
docker exec "$db_id" sh -ec 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT version, success FROM flyway_schema_history WHERE version = '\''102'\'';"'
printf 'Deployment healthy. Database container and mounts preserved. Backup: %s\n' "$backup"
