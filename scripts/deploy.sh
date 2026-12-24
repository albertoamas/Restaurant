#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# deploy.sh: pone una versión en producción, o deja la anterior funcionando.
# Lo llama cd.yml dentro del VPS. A mano: bash /opt/pos/scripts/deploy.sh <tag>
#
#   1. Descarga las imágenes nuevas.
#   2. Respalda la base. Si no se puede, no sigue.
#   3. Migra la base con la imagen nueva, mientras la versión anterior sigue atendiendo.
#   4. Cambia de versión y comprueba que responda.
#   5. Si algo falla en el 4, vuelve a la versión anterior.
#
# Volver atrás NO deshace las migraciones: por eso toda migración debe ser compatible con la
# versión anterior (agregar primero, borrar en un despliegue posterior). Para recuperar datos:
#   docker exec -i pos-postgres sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists' < <archivo>
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

NEW_TAG="${1:?Uso: deploy.sh <tag de la imagen>}"
APP_DIR="${APP_DIR:-/opt/pos}"
BACKUP_DIR="${BACKUP_DIR:-$APP_DIR/backups-deploy}"   # aparte de los diarios: backup-db.sh limpia los suyos
KEEP_BACKUPS="${KEEP_BACKUPS:-5}"
MIN_FREE_KB="${MIN_FREE_KB:-512000}"
MIN_FREE_MEM_KB="${MIN_FREE_MEM_KB:-256000}"
MEMINFO="${MEMINFO:-/proc/meminfo}"
HEALTH_ATTEMPTS="${HEALTH_ATTEMPTS:-12}"
HEALTH_WAIT="${HEALTH_WAIT:-5}"

cd "$APP_DIR"

log()     { echo "[deploy] $*"; }
compose() { docker compose -f docker-compose.prod.yml "$@"; }

current_tag() { sed -n 's/^IMAGE_TAG=//p' .env | tail -n 1; }

set_tag() {
  # Con cat, y no mv, para conservar los permisos de .env.
  local tmp; tmp="$(mktemp)"
  grep -v '^IMAGE_TAG=' .env > "$tmp" || true
  echo "IMAGE_TAG=$1" >> "$tmp"
  cat "$tmp" > .env
  rm -f "$tmp"
}

diagnose() {
  compose ps || true
  compose logs --tail=80 backend || true
  compose logs --tail=20 postgres frontend || true
  df -h || true
  free -m || true
}

healthy() {
  local i
  for ((i = 1; i <= HEALTH_ATTEMPTS; i++)); do
    if docker exec pos-backend wget -qO- --timeout=5 http://localhost:3000/health > /dev/null 2>&1 &&
       docker exec pos-frontend wget -qO- --timeout=5 http://127.0.0.1:80/ > /dev/null 2>&1; then
      return 0
    fi
    sleep "$HEALTH_WAIT"
  done
  return 1
}

switch_to() { set_tag "$1" && compose up -d --remove-orphans && healthy; }

backup() {
  mkdir -p "$BACKUP_DIR"
  chmod 700 "$BACKUP_DIR"
  local file; file="$BACKUP_DIR/$(date +%Y-%m-%dT%H-%M-%S)-antes-de-$NEW_TAG.dump"
  # shellcheck disable=SC2016  # las variables son las del contenedor
  docker exec pos-postgres sh -c 'pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB"' > "$file" || { rm -f "$file"; return 1; }
  # Un volcado cortado también deja un archivo: se comprueba que se pueda leer.
  docker exec -i pos-postgres pg_restore --list < "$file" > /dev/null || { rm -f "$file"; return 1; }
  log "Respaldo listo: $file ($(du -h "$file" | cut -f1))"
  find "$BACKUP_DIR" -maxdepth 1 -name '*.dump' | sort -r | tail -n "+$((KEEP_BACKUPS + 1))" | while read -r old; do rm -f "$old"; done
}

migrate() { IMAGE_TAG="$NEW_TAG" compose run --rm --no-deps -T backend node_modules/.bin/prisma migrate "$@" --schema=./prisma/schema.prisma < /dev/null; }

# Postgres deshace entera una migración que falla, pero Prisma la deja anotada como fallida y la
# versión anterior no volvería a arrancar tras un reinicio. Se marca como deshecha.
clear_failed_migrations() {
  # shellcheck disable=SC2016
  docker exec pos-postgres sh -c 'psql -qAt -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NULL AND rolled_back_at IS NULL"' |
    while read -r name; do
      if [ -n "$name" ]; then migrate resolve --rolled-back "$name"; fi
    done
}

# Borra las imágenes de la app salvo la actual y la anterior (la que hace posible volver atrás).
prune_images() {
  docker images --format '{{.Repository}}:{{.Tag}}' | grep -E '/pos-(backend|frontend):' |
    grep -vE ":($NEW_TAG|$PREVIOUS_TAG)\$" | while read -r image; do docker rmi "$image" > /dev/null 2>&1 || true; done || true
  docker image prune -f > /dev/null || true
}

# ── Antes de tocar nada ──────────────────────────────────────────────────────
PREVIOUS_TAG="$(current_tag)"
log "Versión actual: ${PREVIOUS_TAG:-ninguna}. Nueva: $NEW_TAG"

FREE_KB="$(df -Pk "$APP_DIR" | awk 'NR==2 {print $4}')"
if [ "$FREE_KB" -lt "$MIN_FREE_KB" ]; then
  log "ERROR: quedan $((FREE_KB / 1024)) MB libres en el disco. No se despliega."
  exit 1
fi

# La migración corre en un contenedor aparte mientras la versión anterior sigue atendiendo: por unos
# segundos hace falta memoria para los dos.
FREE_MEM_KB="$(awk '/^(MemAvailable|SwapFree):/ {sum += $2} END {print sum + 0}' "$MEMINFO")"
log "Libre: $((FREE_KB / 1024)) MB de disco, $((FREE_MEM_KB / 1024)) MB de memoria."
if [ "$FREE_MEM_KB" -lt "$MIN_FREE_MEM_KB" ]; then
  log "ERROR: queda poca memoria libre. No se despliega."
  exit 1
fi

IMAGE_TAG="$NEW_TAG" compose pull backend frontend

if docker inspect pos-postgres > /dev/null 2>&1; then
  backup || { log "ERROR: no se pudo respaldar la base. No se despliega."; exit 1; }
  if ! migrate deploy; then
    log "ERROR: falló la migración. La versión anterior sigue funcionando."
    clear_failed_migrations || log "ATENCIÓN: queda una migración fallida anotada. Revisar _prisma_migrations."
    exit 1
  fi
fi

# ── Cambio de versión ────────────────────────────────────────────────────────
if switch_to "$NEW_TAG"; then
  prune_images
  log "Listo: $NEW_TAG en producción."
  compose ps
  exit 0
fi

log "ERROR: $NEW_TAG no responde."
diagnose
if [ -z "$PREVIOUS_TAG" ] || [ "$PREVIOUS_TAG" = "$NEW_TAG" ]; then
  log "No hay una versión anterior a la que volver."
  exit 1
fi
log "Volviendo a $PREVIOUS_TAG"
if switch_to "$PREVIOUS_TAG"; then
  log "Se volvió a $PREVIOUS_TAG y responde bien. La versión $NEW_TAG no se publicó."
else
  log "ATENCIÓN: $PREVIOUS_TAG tampoco responde. Hace falta entrar al servidor."
  diagnose
fi
exit 1
