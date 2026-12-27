#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
export SEED_CONTENT=false POSTGRES_PASSWORD=e2e SESSION_SECRET=e2e SITE_PORT=8090 SITE_URL=http://localhost:8090 COOKIE_SECURE=false RESEND_API_KEY= CLOUDFLARE_API_TOKEN=
compose() { docker compose --env-file /dev/null -p portfolio-v2-e2e "$@"; }
if [ "${1:-up}" = down ]; then
  compose down -v
  exit
fi
compose up -d --build --wait
printf 'e2e-admin\ne2e-only-password\ne2e-only-password\n' | compose exec -T api node scripts/create-admin.ts
