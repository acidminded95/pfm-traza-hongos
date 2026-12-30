#!/usr/bin/env bash
# Despliega los contratos en Sepolia y abre la dApp contra esa red.
#   scripts/sepolia.sh estimar     simula el despliegue: no firma ni gasta nada
#   scripts/sepolia.sh desplegar   firma con el almacén cifrado de Foundry y verifica en Sourcify
#   scripts/sepolia.sh ejemplo     registra dos cuentas, un insumo, su envío y un cultivo derivado
#   scripts/sepolia.sh abrir       backend y web contra Sepolia (en primer plano; Ctrl+C para salir)
#
# Antes, una sola vez y en tu terminal: cast wallet new micelio
# SEPOLIA_RPC_URL puede ser un RPC privado: se usa para desplegar y en el backend, y no se guarda en ningún archivo.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH=$HOME/.foundry/bin:$HOME/.nvm/versions/node/v24.21.0/bin:$PATH

CHAIN_ID=11155111
PUBLIC_RPC=https://ethereum-sepolia-rpc.publicnode.com
RPC=${SEPOLIA_RPC_URL:-$PUBLIC_RPC}
ACCOUNT=${CUENTA:-micelio}
OUT=shared/deployment.sepolia.json
# Tope holgado para que ninguna transacción se quede esperando si sube el gas. Solo se paga el precio real.
# El gas lo calcula el nodo: Sepolia ya cobra más por guardar datos y la simulación local de forge se queda corta.
GAS=(--skip-simulation --with-gas-price 0.2gwei --priority-gas-price 0.01gwei)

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
    (cd sc && forge script script/Deploy.s.sol --rpc-url "$RPC" --account "$ACCOUNT" --broadcast --slow "${GAS[@]}")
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
  ejemplo)
    check_chain
    [ -f "$OUT" ] || { echo "Falta $OUT: despliega primero." >&2; exit 1; }
    # Claves de un solo uso: solo viven en la memoria de este proceso.
    new_key() { env -u CAST_PASSWORD cast wallet new --json | node -p "const w=JSON.parse(require('fs').readFileSync(0));[w.data??w].flat()[0].private_key"; }
    CLAVE_PROVEEDOR=$(new_key); CLAVE_GRANJA=$(new_key)
    SUPPLY_CHAIN=$(node -p "require('./$OUT').supplyChain")
    FOOD_TRACEABILITY=$(node -p "require('./$OUT').foodTraceability")
    export CLAVE_PROVEEDOR CLAVE_GRANJA SUPPLY_CHAIN FOOD_TRACEABILITY
    # Con varias firmas, forge necesita saber cuál es la principal: quien desplegó.
    ADMIN=$(node -p "require('./$OUT').admin")
    (cd sc && forge script script/Ejemplo.s.sol --rpc-url "$RPC" --account "$ACCOUNT" --sender "$ADMIN" --broadcast --slow "${GAS[@]}")
    node -e "
      const r = require('./sc/broadcast/Ejemplo.s.sol/$CHAIN_ID/run-latest.json');
      for (const t of r.transactions) console.log((t.function || 'envío de ETH').split('(')[0].padEnd(20), 'https://sepolia.etherscan.io/tx/' + t.hash);
    "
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
  *) sed -n '2,10p' "$0" | cut -c3-; exit 1 ;;
esac
