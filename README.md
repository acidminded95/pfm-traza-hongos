# Micelio · Trazabilidad de hongos en Ethereum

Trabajo final del Máster en Blockchain (CodeCrypto). Opción Ethereum: trazabilidad alimentaria.

## Descripción

Micelio sigue cada lote de hongos gourmet y medicinales desde la espora hasta el plato o el frasco. Los proveedores registran esporas, sustratos, bolsas y material estéril; la granja los transforma en cultivos, cosechas, cápsulas y sazonadores; el distribuidor los lleva a restaurantes y clientes. Cada lote es un token y cada transformación descuenta lo que consume.

Cualquiera puede abrir `/trace/<id>` o leer el QR de la etiqueta, sin cartera, y ver de qué insumos viene un producto, en qué condiciones se cultivó, quién lo tuvo, qué certificados lleva y si tiene una alerta sanitaria.

Las empresas, los certificados y las lecturas de la demostración son ficticios. Los lugares son reales y están en México.

## Problema que resuelve

- **Origen dudoso.** Un frasco de reishi no permite comprobar qué cepa ni qué sustrato se usó. Aquí la genealogía está en la cadena.
- **Retiros lentos.** Si un sustrato sale contaminado hay que saber al momento qué cultivos y productos lo llevan. Una alerta alcanza a todos los lotes derivados y bloquea su venta.
- **Registros alterables.** Las lecturas de humedad, temperatura y CO₂ se sellan con una raíz de Merkle: cambiar una sola deja de coincidir con la cadena.
- **Producto que aparece de la nada.** El balance de masas impide fabricar más a partir de insumos que ya se gastaron.

## Tecnologías utilizadas

| Capa | Tecnología |
| --- | --- |
| Blockchain | Ethereum: Sepolia y Anvil en local |
| Contratos | Solidity 0.8.24, Foundry |
| Backend | Node.js con TypeScript nativo, `node:http`, SQLite (`node:sqlite`), ethers 6 |
| Frontend | Next.js 16, React 19, Tailwind CSS 4, Radix UI, Leaflet |
| Archivos | Identificadores de contenido (CID) compatibles con IPFS |
| IA | Claude Code, dos servidores MCP propios y un asistente dentro de la dApp |

## Arquitectura del sistema

```mermaid
flowchart LR
  P([Persona]) --> W[Web Next.js]
  W -- firma con MetaMask --> SC[SupplyChain.sol]
  W -- firma con MetaMask --> FT[FoodTraceability.sol]
  FT -- lee y crea lotes --> SC
  SC -- eventos --> I[Indexador]
  FT -- eventos --> I
  I --> DB[(SQLite)]
  W -- lecturas rápidas y avisos en vivo --> A[API]
  A --> DB
  A --> F[Archivos por CID]
  A --> L[Asistente]
  M[Servidores MCP] --> A
  M -- anvil, cast, forge --> SC
```

El backend no tiene claves y no firma nada: solo lee la cadena y guarda una copia que se puede borrar y reconstruir. Más diagramas en [docs/diagramas.md](docs/diagramas.md).

## Instalación y configuración

### Requisitos previos

- Node.js 22.18 o posterior (el backend ejecuta TypeScript sin compilar)
- [Foundry](https://getfoundry.sh)
- MetaMask

### Instalación de dependencias

```bash
(cd sc && forge install foundry-rs/forge-std --no-git)   # si falta sc/lib
(cd backend && npm install)
(cd web && npm install)
(cd mcp && npm install)
```

### Configuración

En local no hace falta configurar nada. Para cambiar puertos, RPC o activar el modelo del asistente, copia `backend/.env.example` a `backend/.env` y `web/.env.example` a `web/.env.local`.

### Ejecución

```bash
scripts/dev.sh            # Anvil, contratos, datos de ejemplo, backend y web
scripts/dev.sh --parar    # para solo los procesos de este proyecto
```

| Servicio | Dirección |
| --- | --- |
| Web | http://localhost:3007 |
| API | http://127.0.0.1:8711 |
| RPC | http://127.0.0.1:8551 (chain ID 31337) |

Con `--grabar` la cadena usa el puerto 8545, el del enunciado, y la web se sirve compilada. Con `--sin-semilla` arranca vacía.

### Sepolia

```bash
cast wallet new micelio                    # una vez: crea la cuenta y guarda la clave cifrada, fuera del repositorio
scripts/sepolia.sh estimar                 # simula, sin firmar ni gastar
scripts/sepolia.sh desplegar               # despliega y verifica en Sourcify
scripts/sepolia.sh ejemplo                 # dos altas, un insumo, su envío y un cultivo derivado
scripts/sepolia.sh abrir                   # backend y web contra Sepolia
```

El despliegue usa unos 41 millones de gas en Sepolia, que cobra más por guardar datos, y unos 5.8 millones en Anvil. `SEPOLIA_RPC_URL` permite usar un RPC propio.

### Cuentas de la demostración

Son las cuentas públicas de Anvil: solo valen en local.

| Cuenta | Actor | Rol |
| --- | --- | --- |
| 0 | Administrador | Admin |
| 1 | Esporas del Cofre (Perote, Veracruz) | Producer |
| 2 | Granja Micelio (Cuajimoloyas, Oaxaca) | Factory |
| 3 | Distribuciones Bosque Vivo (CDMX) | Retailer |
| 4 | La Seta Azul (Roma Norte, CDMX) | Consumer |
| 5 | Laboratorio de Salud Pública (Puebla) | Authority |
| 6 | Auditoría Trazabilidad | Auditor |
| 7 | Sustratos La Malinche (Huamantla, Tlaxcala) | Producer |
| 8 | Sin registrar, para enseñar el alta | |
| 9 | Solicitud rechazada | Retailer |

### Pruebas

```bash
(cd sc && forge test)          # 99: contratos, fuzzing e invariante
(cd backend && npm test)       # 19
(cd mcp && npm test)           # 7, con scripts/dev.sh en marcha
(cd web && npm test)           # 26 de componentes y cartera
(cd web && npm run lint && npm run build)
(cd web && npm run e2e)        # 17 pasos en navegador, sobre una semilla recién creada
```

La prueba en navegador usa una cartera simulada que habla EIP-1193 con Anvil.

## Smart contracts desplegados

**Sepolia** (chain ID 11155111), desplegados el 30 de diciembre de 2026 en el bloque 12445377. El código fuente está verificado en Sourcify con coincidencia exacta.

| Contrato | Dirección en Etherscan | Código verificado |
| --- | --- | --- |
| SupplyChain | [`0x0BE9e05852b4F40833C8566C552768b0CCA3fC27`](https://sepolia.etherscan.io/address/0x0BE9e05852b4F40833C8566C552768b0CCA3fC27) | [Sourcify](https://repo.sourcify.dev/11155111/0x0BE9e05852b4F40833C8566C552768b0CCA3fC27) |
| FoodTraceability | [`0x176146f9A00815dDAd3aBCb917D924ECD75e4b4a`](https://sepolia.etherscan.io/address/0x176146f9A00815dDAd3aBCb917D924ECD75e4b4a) | [Sourcify](https://repo.sourcify.dev/11155111/0x176146f9A00815dDAd3aBCb917D924ECD75e4b4a) |

Transacciones de ejemplo, todas confirmadas (`scripts/sepolia.sh ejemplo`):

| Paso | Función | Transacción |
| --- | --- | --- |
| Un proveedor pide su rol | `requestUserRole` | [0x9483ed46…](https://sepolia.etherscan.io/tx/0x9483ed469dd35119a8f692b799e78a415ad1d16c8ca53745e5c4f9ae350e9920) |
| El administrador lo aprueba | `changeStatusUser` | [0x9c5d6be2…](https://sepolia.etherscan.io/tx/0x9c5d6be22fbae07a2896b4956aeb85c66a80670b05d91e7796a159c99b5e2c29) |
| Registra 100 jeringas de esporas | `createBatch` | [0xe712ba62…](https://sepolia.etherscan.io/tx/0xe712ba625ce151b94a67f153af1675b888722aca9c32b5f9218545cf990fd569) |
| Envía 60 a la granja | `transfer` | [0x5754b1ee…](https://sepolia.etherscan.io/tx/0x5754b1ee5535e739205b2fdd28901d1c3981826c8095b43c3ba567b620163869) |
| La granja las acepta | `acceptTransfer` | [0x3d533af9…](https://sepolia.etherscan.io/tx/0x3d533af932f8a7f790dee491a424b26b1f665b0b9d19150cf43f373cde4a0842) |
| Gasta 40 y obtiene 20 bolsas inoculadas | `createDerivedToken` | [0xd29744f4…](https://sepolia.etherscan.io/tx/0xd29744f45347ee5a96a928d39703e513566e297ea0f2678efe9623809d824f66) |
| Registra la inoculación | `recordEvent` | [0x0e881f10…](https://sepolia.etherscan.io/tx/0x0e881f1065f7c7ee63ba13b3a40b5aefeb3deb6de8a97c0b9a39bfbf58b79764) |

**En local** se usa Anvil (chain ID 31337) y `scripts/dev.sh` escribe las direcciones en `shared/deployment.json`.

| Contrato | Qué hace |
| --- | --- |
| [`SupplyChain.sol`](sc/src/SupplyChain.sol) | Usuarios y roles, tokens, transferencias, balance de masas y alertas |
| [`FoodTraceability.sol`](sc/src/FoodTraceability.sol) | Actores, eventos de cada lote, estados y certificados. Un lote y su token comparten id |

## Casos de uso

1. **Alta:** una cuenta pide su rol y el administrador la aprueba o la rechaza.
2. **Registro de un lote:** el proveedor crea 2,000 kg de sustrato de encino.
3. **Transferencia entre actores:** Producer → Factory → Retailer → Consumer. La cantidad queda retenida hasta que el destinatario acepta; si rechaza, vuelve.
4. **Transformación:** la granja gasta 6 jeringas, 240 kg de sustrato, 120 bolsas y 12 kits, y obtiene 120 bolsas inoculadas.
5. **Evidencias:** fotos, notas y lecturas de sensores de cada etapa.
6. **Certificados:** la autoridad los emite y los revoca; cualquiera comprueba si siguen vigentes.
7. **Alerta sanitaria:** se retira una paja con *Trichoderma* y las bolsas de shiitake que la usaron quedan bloqueadas.
8. **Consulta pública:** con el id o el QR.

La guía paso a paso está en [docs/manual-usuario.md](docs/manual-usuario.md).

## Capturas de pantalla

| | |
| --- | --- |
| ![Portada](screenshots/01-portada.png) Portada | ![Genealogía](screenshots/02-genealogia.png) Genealogía de un producto |
| ![Cultivo](screenshots/03-cultivo-y-sensores.png) Etapas y sensores | ![Mapa](screenshots/04-mapa.png) Recorrido en el mapa |
| ![Verificación](screenshots/05-verificacion-merkle.png) Lectura verificada contra la cadena | ![Alta](screenshots/06-solicitar-rol.png) Solicitud de rol |
| ![Registro](screenshots/07-registrar-lote.png) Registro de un lote | ![Panel](screenshots/08-panel.png) Panel de la granja |
| ![Transferencia](screenshots/09-transferencia-confirmada.png) Transacción confirmada | ![Alerta](screenshots/10-alerta-heredada.png) Alerta heredada |
| ![Asistente](screenshots/11-asistente.png) Asistente | ![Administración](screenshots/12-administracion.png) Usuarios |
| ![Portada oscura](screenshots/13-portada-oscura.png) Tema oscuro | ![Genealogía oscura](screenshots/14-genealogia-oscura.png) Genealogía en oscuro |
| ![Contrato en Etherscan](screenshots/16-etherscan-contrato.png) Contrato en Sepolia | ![Transacción en Etherscan](screenshots/17-etherscan-transaccion.png) Transacción confirmada en Sepolia |

En el celular: [captura](screenshots/15-celular.png).

## Diagramas técnicos

[docs/diagramas.md](docs/diagramas.md): arquitectura, flujo de datos, transferencia, alerta, sellado de lecturas, roles y modelo de datos.

## Video demostración

[Ver el video en Vimeo](https://vimeo.com/1258869026)

## Innovaciones implementadas

| Respecto al esqueleto | Por qué |
| --- | --- |
| **Lotes con varios orígenes y balance de masas** (`createDerivedToken`) | El esqueleto admite un solo padre y no descuenta nada. Un cultivo real mezcla esporas, sustrato y bolsas, y las gasta |
| **Saldo retenido en las transferencias** | Dos envíos pendientes no pueden gastar las mismas unidades |
| **Alertas que se heredan** (`recallToken`, `recallSource`) | Avisar del insumo no basta: lo que importa es qué productos lo llevan |
| **Genealogía acotada al crear** (`LineageTooLarge`) | La búsqueda de alertas siempre recorre todos los antecesores: una genealogía enorme no puede esconder una |
| **Roles Authority y Auditor** | Quien certifica y retira no es quien vende |
| **Los dos enunciados unidos** | `SupplyChain` y `FoodTraceability` conservan sus interfaces y comparten el id del lote |
| **Lecturas selladas con Merkle** | Miles de lecturas cuestan un solo hash en la cadena y cada una se puede probar por separado |
| **Indexador y avisos en vivo** (SSE) | La web lee al momento y se actualiza sin recargar |
| **Trazado público con QR y mapa** | El cliente final no necesita cartera |
| **Asistente que prepara y no firma** | Propone una transacción, enseña la llamada exacta y la persona la firma en MetaMask |
| **Dos servidores MCP** | Foundry y la trazabilidad se manejan desde un agente |

### Decisiones y límites

- Las fotos y las lecturas van fuera de la cadena; dentro queda su hash. Si alguien borra el archivo, la cadena demuestra qué era, pero no lo recupera.
- La cadena garantiza que un dato no cambió, no que fuera cierto al escribirlo. Por eso hay roles aprobados y certificados de un tercero.
- `createToken` con `parentId` no descuenta saldo, como en el esqueleto. La web usa `createDerivedToken` para fabricar.
- Los sensores de la demostración son simulados.

## Uso de herramientas de IA

El proyecto se hizo con Claude Code. La retrospectiva que pide el enunciado (herramientas, tiempos, errores habituales y chats) está en [IA.md](IA.md).

- **MCP de Foundry** ([`mcp/src/foundry.ts`](mcp/src/foundry.ts)): 13 herramientas que envuelven `anvil`, `forge`, `cast` y `chisel`. Solo acepta nodos locales.
- **MCP de trazabilidad** ([`mcp/src/traza.ts`](mcp/src/traza.ts)): 8 herramientas de solo lectura.
- **Asistente** en la web: con una clave usa un modelo; sin ella responde con reglas locales.

Instrucciones en [mcp/README.md](mcp/README.md).

## Autor

- **GitHub:** [acidminded95](https://github.com/acidminded95)

## Licencia

[MIT](LICENSE)
