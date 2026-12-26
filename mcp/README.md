# Servidores MCP de Micelio

Los dos hablan MCP por la entrada y salida estándar.

| Servidor | Herramientas |
| --- | --- |
| `foundry` | `anvil_start`, `anvil_stop`, `anvil_status`, `forge_build`, `forge_test`, `forge_coverage`, `forge_deploy`, `cast_call`, `cast_send`, `cast_balance`, `cast_receipt`, `cast_rpc`, `chisel_eval` |
| `traza` | `stats`, `search_lots`, `get_lot`, `trace_lot`, `transfers`, `readings`, `prove_reading`, `activity` |

## Conectarlos a Claude Code

Desde la raíz del repositorio, tras `npm install` en `mcp/`:

```bash
claude mcp add micelio-foundry -- node "$PWD/mcp/src/foundry.ts"
claude mcp add micelio-traza -- node "$PWD/mcp/src/traza.ts"
```

`traza` necesita el backend en marcha (`scripts/dev.sh`).

## Ejemplos

- «Ejecuta las pruebas de las alertas sanitarias» → `forge_test`
- «¿Qué insumos llevan las cápsulas del lote 15?» → `trace_lot`
- «Comprueba la lectura 40 de esa raíz» → `prove_reading`

## Seguridad

`foundry` solo acepta nodos en `127.0.0.1` o `localhost` y firma únicamente con las cuentas públicas de Anvil, elegidas por su número. Nunca pide ni recibe claves. `traza` es de solo lectura.
