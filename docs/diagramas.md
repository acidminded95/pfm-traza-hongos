# Diagramas técnicos

## 1. Arquitectura

```mermaid
flowchart TB
  subgraph Navegador
    UI[Next.js y React]
    MM[MetaMask]
  end
  subgraph Servidor
    API[API node:http]
    IDX[Indexador]
    DB[(SQLite)]
    FS[Archivos por CID]
    CH[Asistente]
  end
  subgraph Ethereum
    SC[SupplyChain]
    FT[FoodTraceability]
  end
  subgraph Agente
    M1[MCP de Foundry]
    M2[MCP de trazabilidad]
  end
  UI -- pide firma --> MM
  MM -- transacciones --> SC
  MM -- transacciones --> FT
  FT --> SC
  SC -. eventos .-> IDX
  FT -. eventos .-> IDX
  IDX --> DB
  API --> DB
  API --> FS
  API --> CH
  UI -- HTTP y SSE --> API
  M1 -- anvil, forge, cast --> SC
  M2 --> API
```

## 2. Flujo de datos: de la espora al frasco

Las cantidades son las de la semilla de ejemplo.

```mermaid
flowchart LR
  E["#1 Esporas de reishi"] -- 6 jeringas --> B["#8 Bolsas inoculadas"]
  S["#4 Sustrato de encino"] -- 240 kg --> B
  F["#6 Bolsas con filtro"] -- 120 bolsas --> B
  K["#7 Kit estéril"] -- 12 kits --> B
  B -- 120 bolsas --> C["#11 Cosecha fresca"]
  C -- 60 kg --> D["#13 Reishi deshidratado"]
  D -- 4500 g --> P["#15 Cápsulas, 150 frascos"]
```

## 3. Alta de un usuario

```mermaid
sequenceDiagram
  actor U as Cuenta nueva
  actor A as Administrador
  participant W as Web
  participant SC as SupplyChain
  U->>W: Conecta MetaMask y elige rol
  W->>SC: requestUserRole("Producer")
  SC-->>W: UserRoleRequested
  A->>SC: changeStatusUser(cuenta, Approved)
  SC-->>W: UserStatusChanged
  W-->>U: Panel de su rol
```

## 4. Transferencia

```mermaid
sequenceDiagram
  actor P as Proveedor
  actor G as Granja
  participant SC as SupplyChain
  participant I as Indexador
  participant W as Web de la granja
  P->>SC: transfer(granja, lote, cantidad)
  Note over SC: Comprueba rol, saldo y alertas y retiene la cantidad
  SC-->>I: TransferRequested
  I-->>W: Aviso en vivo (SSE)
  alt Acepta
    G->>SC: acceptTransfer(id)
    Note over SC: Suma la cantidad a la granja
  else Rechaza
    G->>SC: rejectTransfer(id)
    Note over SC: Devuelve la cantidad al proveedor
  end
```

```mermaid
stateDiagram-v2
  [*] --> Pending: transfer
  Pending --> Accepted: acceptTransfer
  Pending --> Rejected: rejectTransfer
  Accepted --> [*]
  Rejected --> [*]
```

## 5. Lecturas de sensores selladas

```mermaid
sequenceDiagram
  participant S as Sensores
  participant A as API
  participant W as Web
  participant FT as FoodTraceability
  actor C as Cualquiera
  S->>A: Lecturas de humedad, temperatura y CO2
  W->>A: Sellar la etapa
  A-->>W: Raíz de Merkle y resumen
  W->>FT: recordEvent(lote, etapa, lugar, raíz)
  C->>A: Pide una lectura y su prueba
  A-->>C: Lectura y hashes
  Note over C: Recalcula la raíz y la compara con la de la cadena
```

## 6. Alerta sanitaria

```mermaid
flowchart LR
  L[Laboratorio] -- recallToken --> P["#5 Paja de trigo ⚠"]
  P --> B["#10 Bolsas de shiitake ⚠"]
  O["#3 Esporas de shiitake"] --> B
  B -. bloqueado .-> X[Transferir, aceptar o transformar]
```

`recallSource(lote)` recorre los antecesores y devuelve el lote que originó la alerta. Un lote cuya genealogía no quepa en ese recorrido no se puede crear, así que la respuesta siempre es completa.

## 7. Roles

```mermaid
flowchart LR
  AD[Admin] -. aprueba .-> PR[Producer]
  PR --> FA[Factory] --> RE[Retailer] --> CO[Consumer]
  AU[Authority] -. certifica y retira .-> FA
  AT[Auditor] -. consulta .-> RE
```

## 8. Modelo de datos en la cadena

```mermaid
classDiagram
  class User {
    uint256 id
    address userAddress
    string role
    UserStatus status
  }
  class Token {
    uint256 id
    address creator
    string name
    uint256 totalSupply
    string features
    uint256 parentId
    uint256 dateCreated
    mapping balance
  }
  class Transfer {
    uint256 id
    address from
    address to
    uint256 tokenId
    uint256 amount
    TransferStatus status
  }
  class Recall {
    bool active
    address authority
    uint256 date
    string reason
  }
  class BatchEvent {
    uint256 batchId
    string eventType
    address actor
    string location
    string metadata
  }
  class Certificate {
    uint256 batchId
    string certificateType
    string issuer
    string documentHash
    uint256 expiryDate
    CertificateStatus status
  }
  User "1" --> "*" Token : crea
  Token "*" --> "*" Token : consume
  Token "1" --> "*" Transfer
  Token "1" --> "0..1" Recall
  Token "1" --> "*" BatchEvent : mismo id que el lote
  Token "1" --> "*" Certificate
```
