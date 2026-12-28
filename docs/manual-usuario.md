# Manual de usuario

## Consultar un producto (sin cartera)

1. Abre la web y escribe el número de la etiqueta, por ejemplo `15`, o lee su código QR.
2. **Genealogía** enseña los insumos y la cantidad que se gastó de cada uno. El lote está en el centro y cada anillo es un paso atrás; un hilo más grueso significa más cantidad. Pulsa un círculo para ver sus datos y encender solo su camino. «Ver como lista» enseña lo mismo en texto; en el celular siempre es una lista.
3. **Cultivo** resume las etapas y las lecturas de los sensores. Los valores fuera de rango salen marcados en rojo.
4. **Recorrido** dibuja los lugares por los que pasó. «Ver mapa de calles» abre el mapa detallado.
5. **Línea de tiempo** reúne lo que le pasó al lote y a los lotes de los que viene. Abre una raíz Merkle para ver las lecturas y pulsa «Probar una lectura al azar» para comprobar una contra la cadena.
6. **Certificados** indica cuáles siguen vigentes. Un aviso rojo arriba significa que hay una alerta sanitaria y de qué lote viene.

## Tema claro y oscuro

La web sigue el tema del sistema. Al pasar el cursor por el icono de la cabecera, o al tocarlo, aparecen las tres opciones (sistema, claro y oscuro). La web recuerda la elección.

## Conectar MetaMask

Añade la red `http://127.0.0.1:8551`, chain ID `31337`, símbolo `ETH` (el puerto es `8545` si arrancaste con `--grabar`). Si estás en otra red, la web ofrece cambiarla.

Si tienes otras carteras instaladas, como Phantom, Micelio usa siempre MetaMask.

Si reinicias la cadena y MetaMask rechaza una transacción por el nonce, borra los datos de actividad de la cuenta en los ajustes avanzados de MetaMask.

## Darse de alta

1. Conecta la cartera, elige un rol y pulsa «Solicitar rol».
2. Espera a que el administrador apruebe la solicitud en **Admin → Usuarios**.
3. En **Perfil**, registra el nombre y la ubicación de tu actividad.

## Según tu rol

| Rol | Qué puedes hacer |
| --- | --- |
| Proveedor (Producer) | Crear insumos y enviarlos a la granja |
| Granja (Factory) | Aceptar insumos, fabricar lotes, registrar evidencias y enviar al distribuidor |
| Distribuidor (Retailer) | Aceptar producto, registrar el transporte y enviar a restaurantes y clientes |
| Restaurante o cliente (Consumer) | Aceptar o rechazar entregas y consultar su origen |
| Autoridad (Authority) | Emitir y revocar certificados, emitir y levantar alertas |
| Auditor | Consultar toda la información |
| Administrador | Aprobar, rechazar o cancelar cuentas |

### Crear un lote

En **Lotes → Crear lote**, indica nombre, cantidad y unidad; la especie, las características y la foto son opcionales. La granja escribe además cuánto gasta de cada insumo; esa cantidad se descuenta de su saldo.

### Transferir

En la ficha del lote, pulsa «Transferir», elige destinatario y cantidad. Las unidades quedan retenidas hasta que respondan. Quien recibe acepta o rechaza en **Transferencias**.

### Registrar evidencias

En la ficha del lote, elige la etapa y el lugar, añade notas o fotos, pulsa «Leer sensores (simulados)» y registra el evento. Las lecturas quedan selladas en ese momento.

### Emitir una alerta

La autoridad abre el lote contaminado, escribe el motivo y confirma. El lote y todo lo que se hizo con él dejan de poder transferirse. Lo que iba de camino solo se puede rechazar.

## Asistente

El botón «Asistente» responde preguntas como «¿De dónde viene el lote 17?». Si propone una operación, enseña la llamada exacta y la firmas tú en MetaMask.
