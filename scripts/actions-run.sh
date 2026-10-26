#!/usr/bin/env bash
# GitHub Actions eke bot eka run karanawa:
#  • public tunnel (cloudflared) — pair page / dashboard ekata link ekak
#  • bot eka crash / memory-restart unoth aye start karanawa
#  • RUN_SECONDS (default 5h45m) giya gaman graceful stop (sessions GitHub ekata save wenawa)
#  • iwara wenna issella next workflow run eka queue karanawa → 24/7
cd "$(dirname "$0")/.." || exit 1

RUN_SECONDS=${RUN_SECONDS:-20700}
export PORT=${PORT:-3000}
START=$(date +%s)
END=$((START + RUN_SECONDS))
NEXT_AT=$((END - 90))
chained=0
stopping=0
NODE_PID=""

queue_next() {
  [ "$chained" = 1 ] && return
  chained=1
  if command -v gh >/dev/null 2>&1 && [ -n "${GH_TOKEN:-}" ] && [ -n "${GITHUB_REPOSITORY:-}" ]; then
    if gh workflow run zeta-bot.yml --repo "$GITHUB_REPOSITORY" --ref "${GITHUB_REF_NAME:-main}"; then
      echo "▶️  next run queued"
    else
      echo "⚠️  could not queue next run (30 min cron eka restart karanawa)"
    fi
  fi
}

stop_node() {
  stopping=1
  if [ -n "$NODE_PID" ] && kill -0 "$NODE_PID" 2>/dev/null; then kill -TERM "$NODE_PID" 2>/dev/null; fi
}
trap stop_node TERM INT

# ── public tunnel ──
CF_PID=""
if [ "${ENABLE_TUNNEL:-true}" = "true" ]; then
  if curl -fsSL -o /tmp/cloudflared "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64"; then
    chmod +x /tmp/cloudflared
    /tmp/cloudflared tunnel --no-autoupdate --url "http://localhost:${PORT}" > /tmp/cf.log 2>&1 &
    CF_PID=$!
    URL=""
    for _ in $(seq 1 45); do
      URL=$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' /tmp/cf.log | head -1)
      [ -n "$URL" ] && break
      sleep 1
    done
    if [ -n "$URL" ]; then
      echo "::add-mask::$URL"
      echo "::add-mask::${URL#https://}"
      export TUNNEL_URL="$URL"
      export PANEL_BASE_URL="$URL"
      echo "🌐 tunnel ready (URL hidden in logs — bot eka owner ta WhatsApp eken evanawa)"
    else
      echo "⚠️  tunnel start una na — bot eka tunnel nathuwa run wenawa"
    fi
  else
    echo "⚠️  cloudflared download fail — tunnel nathuwa run wenawa"
  fi
fi

# ── bot loop ──
while [ "$stopping" = 0 ] && [ "$(date +%s)" -lt "$END" ]; do
  echo "🚀 starting bot ($(date -u +%H:%M:%S) UTC)"
  node --expose-gc --max-old-space-size="${NODE_HEAP_MB:-3072}" pair.js &
  NODE_PID=$!
  while kill -0 "$NODE_PID" 2>/dev/null; do
    now=$(date +%s)
    [ "$now" -ge "$NEXT_AT" ] && queue_next
    if [ "$now" -ge "$END" ]; then stop_node; break; fi
    sleep 5
  done
  wait "$NODE_PID" 2>/dev/null
  [ "$stopping" = 1 ] && break
  echo "♻️  bot exited — restarting in 3s"
  sleep 3
done

# graceful stop eka iwara wenakan inna (max 60s)
if [ -n "$NODE_PID" ]; then
  for _ in $(seq 1 60); do kill -0 "$NODE_PID" 2>/dev/null || break; sleep 1; done
  kill -9 "$NODE_PID" 2>/dev/null
fi
queue_next
[ -n "$CF_PID" ] && kill "$CF_PID" 2>/dev/null
echo "👋 run finished"
exit 0
