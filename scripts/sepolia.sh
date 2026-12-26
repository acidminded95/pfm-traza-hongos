#!/usr/bin/env bash
# Despliega los contratos en Sepolia y abre la dApp contra esa red.
#   scripts/sepolia.sh estimar     simula el despliegue: no firma ni gasta nada
#   scripts/sepolia.sh desplegar   firma con el almacén cifrado de Foundry y verifica en Sourcify
#   scripts/sepolia.sh abrir       backend y web contra Sepolia (en primer plano; Ctrl+C para salir)
#
# Antes, una sola vez y en tu terminal: cast wallet import micelio --interactive
# SEPOLIA_RPC_URL puede ser un RPC privado: se usa para desplegar y en el backend, y no se guarda en ningún archivo.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH=$HOME/.foundry/bin:$HOME/.nvm/versions/node/v24.21.0/bin:$PATH

CHAIN_ID=11155111
PUBLIC_RPC=https://ethereum-sepolia-rpc.publicnode.com
RPC=${SEPOLIA_RPC_URL:-$PUBLIC_RPC}
ACCOUNT=${CUENTA:-micelio}
OUT=shared/deployment.sepolia.json

check_chain() {
  local id
  id=$(cast chain-id --rpc-url "$RPC")
  [ "$id" = "$CHAIN_ID" ] || { echo "El RPC responde con la red $id, no con Sepolia ($CHAIN_ID)." >&2; exit 1; }
}

case "${1:-}" in
  estimar)
    check_chain
    (cd sc && forge script script/Deploy.s.sol --rpc-url "$RPC")
    ;;
  desplegar)
    check_chain
    if [ -f "$OUT" ] && [ "${2:-}" != "--otra-vez" ]; then
      echo "Ya hay un despliegue en $OUT. Para repetirlo: scripts/sepolia.sh desplegar --otra-vez" >&2; exit 1
    fi
    (cd sc && forge script script/Deploy.s.sol --rpc-url "$RPC" --account "$ACCOUNT" --broadcast --slow)
    node scripts/sync-deployment.mjs "$CHAIN_ID" "$PUBLIC_RPC" "$OUT"
    SC=$(node -p "require('./$OUT').supplyChain")
    FT=$(node -p "require('./$OUT').foodTraceability")
    if [ -z "${SIN_VERIFICAR:-}" ]; then
      (cd sc && forge verify-contract "$SC" src/SupplyChain.sol:SupplyChain --chain "$CHAIN_ID" --verifier sourcify) || echo "SupplyChain sin verificar: repite más tarde."
      (cd sc && forge verify-contract "$FT" src/FoodTraceability.sol:FoodTraceability --chain "$CHAIN_ID" --verifier sourcify \
        --constructor-args "$(cast abi-encode 'f(address)' "$SC")") || echo "FoodTraceability sin verificar: repite más tarde."
    fi
    echo "SupplyChain       https://sepolia.etherscan.io/address/$SC"
    echo "FoodTraceability  https://sepolia.etherscan.io/address/$FT"
    ;;
  abrir)
    [ -f "$OUT" ] || { echo "Falta $OUT: despliega primero." >&2; exit 1; }
    for port in 8711 3007; do
      if ss -ltnH "sport = :$port" | grep -q .; then echo "El puerto $port está ocupado. Si es la demo local: scripts/dev.sh --parar" >&2; exit 1; fi
    done
    export DEPLOYMENT_FILE=$PWD/$OUT
    trap 'kill 0' EXIT
    (cd backend && RPC_URL="$RPC" DATA_DIR=./data/sepolia node --env-file-if-exists=.env src/server.ts) &
    (cd web && NEXT_PUBLIC_CHAIN_ID=$CHAIN_ID NEXT_PUBLIC_RPC_URL="$PUBLIC_RPC" NEXT_PUBLIC_API_URL=http://127.0.0.1:8711 \
      NEXT_PUBLIC_SUPPLY_CHAIN="$(node -p "require('$DEPLOYMENT_FILE').supplyChain")" \
      NEXT_PUBLIC_FOOD_TRACEABILITY="$(node -p "require('$DEPLOYMENT_FILE').foodTraceability")" npx next dev -p 3007) &
    wait
    ;;
  *) sed -n '2,9p' "$0" | cut -c3-; exit 1 ;;
esac
