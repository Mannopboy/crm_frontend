#!/usr/bin/env bash
# CRM frontend — auto-deploy (cron poller). Build GitHub Actions'da (.github/workflows/build.yml)
# → `deploy-build` branch → shu skript tayyor fayllarni /home/ubuntu/crm/frontend/build ga ko'chiradi.
#
# Har daqiqa cron (ubuntu foydalanuvchisi):
#   * * * * * flock -n /tmp/crm-frontend-deploy.lock bash /home/ubuntu/crm_frontend/deploy/auto_deploy.sh >> /home/ubuntu/crm-deploy/frontend.log 2>&1
#
# ⚠️ Serverda node/npm/docker ISHLATILMAYDI: umumiy serverda xotira yetmaydi (2026-12-03 da
#    react-scripts build OOM bilan o'ldirildi, boshqa jarayonlar ham zarar ko'rdi).
# Oqim: `main` dan skriptning o'zi yangilanadi → `deploy-build` da yangi commit bo'lsa → fayllar eski
#       fayllar USTIGA nusxalanadi (ochiq tab'lardagi eski JS 404 bo'lmasin) → 30 kundan eski hash'li
#       fayllar va .map'lar tozalanadi.
# Testlar yoki build yiqilsa `deploy-build` yangilanmaydi — sayt eski holicha (xato GitHub Actions'da).
# Qo'lda: `bash deploy/auto_deploy.sh --force` — oxirgi build'ni qayta ko'chiradi.
set -uo pipefail

SRC_DIR="${SRC_DIR:-/home/ubuntu/crm_frontend}"
BRANCH="${BRANCH:-main}"
BUILD_BRANCH="${BUILD_BRANCH:-deploy-build}"
TARGET_DIR="${TARGET_DIR:-/home/ubuntu/crm/frontend/build}"
SITE_URL="${SITE_URL:-https://crm.gennis.uz/}"
MARKER="$SRC_DIR/.deployed_build"     # oxirgi ko'chirilgan deploy-build commit'i
FAILED="$SRC_DIR/.deploy_build_failed" # yaroqsiz build — keyingi build'gacha qayta urinilmaydi
FORCE="${1:-}"

ts() { date -u +%FT%TZ; }
log() { echo "$(ts) $*"; }

# Butun oqim main() ichida: bash faylni oxirigacha o'qib oladi — `git reset` shu skriptning
# o'zini almashtirsa ham ishlayotgan nusxa buzilmaydi.
main() {
    cd "$SRC_DIR" || { log "SRC_DIR topilmadi: $SRC_DIR"; exit 1; }

    # Skriptning o'zi (va README) main'dan yangilanadi — build emas
    git fetch --quiet origin "$BRANCH" || { log "fetch FAILED"; exit 0; }
    git reset --quiet --hard "origin/$BRANCH"

    # deploy-build hali yo'q bo'lsa (birinchi CI build'gacha) — jim chiqamiz
    git fetch --quiet origin "+refs/heads/$BUILD_BRANCH:refs/remotes/origin/$BUILD_BRANCH" 2>/dev/null || exit 0

    target=$(git rev-parse "origin/$BUILD_BRANCH")
    last=$(cat "$MARKER" 2>/dev/null || echo none)
    if [ "$FORCE" != "--force" ]; then
        [ "$target" = "$last" ] && exit 0
        [ "$target" = "$(cat "$FAILED" 2>/dev/null)" ] && exit 0
    fi

    source_sha=$(git show "$target:BUILD_SHA" 2>/dev/null | cut -c1-7)
    log "=== DEPLOY build ${last:0:7} -> ${target:0:7} (main ${source_sha:-?}): $(git log -1 --format=%s "$target")"

    tmp=$(mktemp -d) || { log "mktemp FAILED"; exit 1; }
    trap 'rm -rf "${tmp:?}"' EXIT
    if ! git archive "$target" | tar -x -C "$tmp" || [ ! -f "$tmp/index.html" ]; then
        echo "$target" > "$FAILED"
        log "BUILD FAYLLARI YAROQSIZ (index.html yo'q) — sayt eski holicha qoldi"
        exit 0
    fi
    rm -f "$tmp/BUILD_SHA"

    mkdir -p "$TARGET_DIR"
    cp -r "$tmp"/. "$TARGET_DIR"/
    # 30 kundan eski hash'li fayllarni tozalash (cp yangi fayllarga joriy vaqtni beradi — ular qoladi)
    find "$TARGET_DIR/static" -type f -mtime +30 -delete 2>/dev/null || true
    # Source map'lar yaratilmaydi (.env.production) — eskilari ham ochiq turmasin
    find "$TARGET_DIR/static" -type f -name '*.map' -delete 2>/dev/null || true

    echo "$target" > "$MARKER"
    rm -f "$FAILED"
    want=$(grep -o 'static/js/main\.[a-z0-9]*\.js' "$TARGET_DIR/index.html" | head -1)
    got=$(curl -s --max-time 10 "$SITE_URL" | grep -o 'static/js/main\.[a-z0-9]*\.js' | head -1)
    log "=== DONE build ${target:0:7} (main ${source_sha:-?}) — build: $want, sayt: ${got:-?}"
}

main "$@"
