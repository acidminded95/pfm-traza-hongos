# Retrospectiva del uso de la IA

## 1. IA usadas

| Herramienta | Para qué |
| --- | --- |
| Claude Code | Plan, contratos, pruebas, backend, web y documentación, con revisión de la persona autora |
| ATHN (estudio local de diseño, con Claude) | Bocetos de la identidad visual |
| MCP propios de este repositorio | Probar y consultar la cadena desde el agente |
| Asistente de la web | Preguntas sobre la red. Usa un modelo si hay clave; si no, reglas locales |

La persona autora eligió el tema, el reparto de roles, la identidad visual y el alcance.

## 2. Tiempo aproximado

Trabajo del agente, medido con las fechas de los commits y del registro de la sesión, del 26 al 29 de diciembre de 2026. No incluye el plan previo, los bocetos, la revisión, las pruebas con MetaMask ni el video.

| Parte | Tiempo |
| --- | --- |
| Smart contracts y sus pruebas | unos 5 min la primera versión, más una corrección posterior (genealogía acotada) |
| Backend, datos de ejemplo y primera ejecución | unos 20 min |
| Servidores MCP | unos 5 min |
| Frontend funcional y pruebas en navegador | unos 45 min |
| Frontend, diseño final «Pulso de luz» y capturas | unos 35 min |
| Ajustes tras probarlo con MetaMask, cabecera y logo | unos 45 min |

## 3. Errores más habituales

| Error | Cómo se vio | Solución |
| --- | --- | --- |
| **Un límite que fallaba hacia el lado peligroso.** La búsqueda de alertas paraba a los 128 pasos y respondía «sin alerta» | Al revisar el contrato para documentarlo | La genealogía se acota al crear el lote. Hay una prueba que lo intenta burlar |
| **Aceptar un lote retirado en camino.** El envío se bloqueaba, la recepción no | En la misma revisión | `acceptTransfer` también comprueba la alerta |
| **Errores del contrato ilegibles.** Al estimar el gas llegaba «unknown custom error» | Prueba en navegador con un rol equivocado | Se descodifican con la ABI, vengan donde vengan |
| **Carreras al cambiar de cuenta.** La web mezclaba la cuenta nueva con el rol anterior | Prueba en navegador | Rol y cuenta se actualizan juntos y solo cuenta el último cambio |
| **API que cambió.** `scrollIntoView` devuelve una promesa en Chromium reciente y React la tomaba por una función de limpieza | El asistente se cerraba al preguntar | El efecto ya no devuelve nada |
| **Sintaxis que Node no ejecuta.** Propiedades en el constructor de TypeScript | Al arrancar el backend | Campos explícitos |
| **`nonce too low`** en la semilla | Al crear los datos de ejemplo | Un gestor de nonce por cuenta |
| **Fallos silenciosos.** La semilla ignoraba un evento rechazado | Al comparar los datos con lo esperado | Se quitó y se comprueba cada resultado |
| **Desbordes en el celular** | Prueba a 390 px de ancho | Rejillas y cabecera corregidas |

**Lo aprendido.** Casi todos los fallos pasaban las pruebas unitarias. Aparecieron al usar la aplicación entera en un navegador y al tener que explicar por escrito lo que hacía el código.

## 4. Chats

Pendiente de añadir en `docs/ia/`, después de quitar los datos personales.

## 5. MCP que envuelve Foundry

[`mcp/`](mcp/README.md) ofrece `anvil`, `forge`, `cast` y `chisel` como herramientas. Solo acepta nodos locales y nunca recibe claves privadas.

## 6. IA dentro de la aplicación (opcional del enunciado)

El asistente consulta los datos indexados y puede preparar una transacción. La web solo admite una lista cerrada de métodos, valida los argumentos y enseña la llamada real, no el resumen del modelo. La firma siempre es de la persona, en MetaMask.
