#!/usr/bin/env bash
# Prueba deploy.sh con un `docker` de mentira: qué hace cuando cada paso sale mal. No toca nada real.
set -uo pipefail
SCRIPT="$(cd "$(dirname "$0")" && pwd)/deploy.sh"
ROOT="$(mktemp -d)"
trap 'rm -rf "$ROOT"' EXIT
FAILED=0

mkdir -p "$ROOT/bin"
cat > "$ROOT/bin/docker" <<'STUB'
#!/usr/bin/env bash
tag="$(sed -n 's/^IMAGE_TAG=//p' .env)"
echo "[$tag] $*" >> "$CALLS"
case "$*" in
  *pg_dump*)            [ "$FAIL" = backup ] && exit 1; echo contenido ;;
  *"pg_restore --list"*) cat > /dev/null; [ "$FAIL" = backup-cortado ] && exit 1 ;;
  *"migrate deploy"*)   [ "$FAIL" = migracion ] && exit 1 ;;
  *_prisma_migrations*) [ "$FAIL" = migracion ] && echo 20990101000000_mala ;;
  *"compose"*" up "*)   [ "$FAIL" = arranque ] && [ "$tag" = nueva ] && exit 1 ;;
  *"exec pos-backend wget"*) case "$FAIL:$tag" in salud:nueva|todo:*) exit 1 ;; esac ;;
  "images "*)           printf 'ghcr.io/x/pos-backend:%s\n' nueva anterior vieja ;;
esac
exit 0
STUB
chmod +x "$ROOT/bin/docker"

run() { # run <qué falla>
  APP="$ROOT/$1"; mkdir -p "$APP"; export CALLS="$APP/calls" FAIL="$1"; : > "$CALLS"
  printf 'POSTGRES_USER=u\nIMAGE_TAG=anterior\nFRONTEND_URL=https://a?b=c\n' > "$APP/.env"
  printf 'MemAvailable: %s kB\nSwapFree: 0 kB\n' "$([ "$1" = memoria ] && echo 100000 || echo 900000)" > "$APP/meminfo"
  MEMINFO="$APP/meminfo" PATH="$ROOT/bin:$PATH" APP_DIR="$APP" MIN_FREE_KB=1 HEALTH_ATTEMPTS=2 HEALTH_WAIT=0 bash "$SCRIPT" nueva > "$APP/out" 2>&1
  STATUS=$?
}
check() { # check <descripción> <comando...>
  local name="$1"; shift
  if "$@"; then echo "ok    $FAIL: $name"; else echo "FALLA $FAIL: $name"; cat "$APP/out"; FAILED=1; fi
}
status()    { [ "$STATUS" -eq "$1" ]; }
tag_is()    { grep -qx "IMAGE_TAG=$1" "$APP/.env" && [ "$(grep -c IMAGE_TAG "$APP/.env")" -eq 1 ]; }
called()    { grep -qF -- "$1" "$CALLS"; }
no_called() { ! called "$1"; }
before()    { [ "$(grep -nF -- "$1" "$CALLS" | head -1 | cut -d: -f1)" -lt "$(grep -nF -- "$2" "$CALLS" | head -1 | cut -d: -f1)" ]; }

run nada
check "termina bien" status 0
check "queda la nueva" tag_is nueva
check "respalda antes de migrar" before pg_dump "migrate deploy"
check "migra antes de cambiar de versión" before "migrate deploy" " up "
check "borra las viejas" called "rmi ghcr.io/x/pos-backend:vieja"
check "conserva la anterior" no_called "rmi ghcr.io/x/pos-backend:anterior"
check "conserva el resto de .env" grep -qx "FRONTEND_URL=https://a?b=c" "$APP/.env"

for caso in memoria backup backup-cortado; do
  run $caso
  check "avisa con error" status 1
  check "no migra" no_called "migrate deploy"
  check "no cambia de versión" no_called " up "
  check "sigue la anterior" tag_is anterior
done

run migracion
check "avisa con error" status 1
check "no cambia de versión" no_called " up "
check "sigue la anterior" tag_is anterior
check "limpia la migración fallida" called "migrate resolve --rolled-back 20990101000000_mala"

for caso in arranque salud; do
  run $caso
  check "avisa con error" status 1
  check "vuelve a la anterior" tag_is anterior
  check "levanta la anterior" called "[anterior] compose -f docker-compose.prod.yml up"
  check "no borra imágenes" no_called rmi
done

run todo
check "avisa con error" status 1
check "pide entrar al servidor" grep -q "Hace falta entrar al servidor" "$APP/out"

exit $FAILED
