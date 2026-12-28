#!/usr/bin/env bash
# Levanta todo en local: Anvil, contratos, semilla de demo, backend y web. Logs en .run/.
#   scripts/dev.sh              arranca (Anvil en 8551)
#   scripts/dev.sh --grabar     para el vídeo: usa el 8545 de la red común de MetaMask y sirve la web
#                               compilada, sin el panel de errores del modo de desarrollo
#   scripts/dev.sh --sin-semilla  despliega sin datos de ejemplo
#   scripts/dev.sh --parar      para solo los procesos de este proyecto
# MetaMask: red http://127.0.0.1:<puerto>, chain ID 31337, símbolo ETH.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$PWD
export PATH=$HOME/.foundry/bin:$HOME/.nvm/versions/node/v24.21.0/bin:$PATH
mkdir -p .run

PORT_RPC=${PORT_RPC:-8551} PORT_API=${PORT_API:-8711} PORT_WEB=${PORT_WEB:-3007}
SEED=1 BUILD=0
for a in "$@"; do
  case $a in
    --grabar) PORT_RPC=${PORT_GRABAR:-8545} BUILD=1 ;;
    --sin-semilla) SEED=0 ;;
  esac
done
export CHAIN_ID=31337 RPC_URL="http://127.0.0.1:$PORT_RPC"

stop_port() {
  for pid in $(ss -ltnpH "sport = :$1" | grep -oP 'pid=\K[0-9]+' | sort -u); do
    case "$(readlink "/proc/$pid/cwd")" in "$ROOT"*) kill "$pid" 2>/dev/null || true ;; esac
  done
}
PORTS="8545 8551 $PORT_RPC $PORT_API $PORT_WEB"
for port in $PORTS; do stop_port "$port"; done
# espera a que los puertos queden libres; si alguno sigue ocupado, es de otro proyecto
busy() { ss -ltnH "sport = :$1" | grep -q .; }
for _ in $(seq 1 20); do
  left=0
  for port in $PORT_RPC $PORT_API $PORT_WEB; do if busy "$port"; then left=1; fi; done
  [ "$left" = 0 ] && break
  sleep 0.5
done
[ "${1:-}" = "--parar" ] && { echo "Parado."; exit 0; }
for port in $PORT_RPC $PORT_API $PORT_WEB; do
  if busy "$port"; then echo "El puerto $port está ocupado por otro proyecto. Páralo antes (no lo toco)." >&2; exit 1; fi
done

# Clave 0 de Anvil (pública, solo vale en local) = admin
ADMIN_PK=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
# génesis 45 días atrás: la semilla avanza el reloj por etapas
setsid nohup anvil --chain-id "$CHAIN_ID" --port "$PORT_RPC" --timestamp $(( $(date +%s) - 45*86400 )) > .run/anvil.log 2>&1 < /dev/null &
for _ in $(seq 1 40); do cast chain-id --rpc-url "$RPC_URL" >/dev/null 2>&1 && break; sleep 0.25; done

(cd sc && forge script script/Deploy.s.sol --rpc-url "$RPC_URL" --private-key "$ADMIN_PK" --broadcast --silent)
node scripts/sync-deployment.mjs "$CHAIN_ID" "$RPC_URL"

export NEXT_PUBLIC_API_URL="http://127.0.0.1:$PORT_API"
if [ "$BUILD" = 1 ]; then
  echo "Compilando la web mientras se crean los datos…"
  (cd web && nice npx next build > "$ROOT/.run/build.log" 2>&1) & BUILD_PID=$!
fi
rm -rf backend/data
if [ "$SEED" = 1 ]; then (cd backend && node scripts/seed.ts); fi

(cd backend && PORT=$PORT_API setsid nohup node --env-file-if-exists=.env src/server.ts > "$ROOT/.run/backend.log" 2>&1 < /dev/null &)
if [ -f web/package.json ]; then
  MODE=dev
  if [ "$BUILD" = 1 ]; then
    MODE=start
    wait "$BUILD_PID" || { echo "La web no compiló. Detalles en .run/build.log" >&2; exit 1; }
  fi
  (cd web && setsid nohup npx next "$MODE" -p "$PORT_WEB" > "$ROOT/.run/web.log" 2>&1 < /dev/null &)
fi
# «Listo» solo cuando el backend haya leído toda la cadena; antes, la web diría que los lotes no existen
HEAD=$(cast block-number --rpc-url "$RPC_URL")
for _ in $(seq 1 60); do
  DONE=$(curl -sf "http://127.0.0.1:$PORT_API/api/health" | grep -oP '"lastBlock":"?\K[0-9]+' || true)
  [ "${DONE:-0}" -ge "$HEAD" ] && break
  sleep 0.5
done
for _ in $(seq 1 60); do curl -sf "http://127.0.0.1:$PORT_WEB/" >/dev/null && break; sleep 0.5; done
echo "Listo: RPC $RPC_URL · API http://127.0.0.1:$PORT_API · web http://localhost:$PORT_WEB"
