# Servidor propio — prototipo jugable inicial

Este directorio contiene una primera base independiente del proyecto. No se conecta a los servicios de BoomBang ni reutiliza su código.

## Incluye
- Cliente web original del prototipo en `public/index.html`.
- Isla 2D con personaje controlable desde teclado o controles táctiles.
- Salas temporales con varios jugadores.
- Nombre de jugador configurable al entrar, con limpieza de caracteres de control y límite de 18 caracteres.
- Sincronización de posiciones mediante WebSocket.
- Chat básico de sala.
- Gestos sociales sincronizados en la sala: saludar, reír y enviar un corazón; el servidor valida los gestos permitidos y aplica un breve enfriamiento.
- Monedas repartidas por la isla: el servidor valida la cercanía, registra la recogida y las repone después de 8 segundos.
- Monedas e inventario por conexión (temporales; se reinician al desconectarse).
- Parcela personal aislada por conexión, con acceso desde el botón «Mi parcela» y regreso a la plaza.
- Personaje inicial original «Lumi» y personaje «Nubi» comprable por 5 monedas.
- Inventario temporal validado por el servidor y tres pedestales: toca uno en la parcela para colocar o retirar el personaje.
- Flujo de compra validado por el servidor (saldo y propiedad); el cliente no decide el precio ni concede monedas.
- Endpoint HTTP `/health` para comprobar que el proceso está activo.
- Límites y validación básica de mensajes.

## Ejecutar
Requiere Node.js 20 o superior.

```sh
cd server
npm install
npm start
```

Abre `http://localhost:8080` en el navegador. Para probar multijugador, abre la dirección en dos navegadores o dispositivos conectados al mismo servidor y entra en la misma sala.

El servidor escucha en el puerto indicado por `PORT` (8080 por defecto). En producción se necesita un servicio de hosting y HTTPS/WSS.

## Estado y siguientes etapas
Este es un prototipo inicial, no un juego completo ni un servidor listo para producción. Las monedas y las salas viven en memoria: se pierden al reiniciar el servidor. Todavía faltan autenticación segura, persistencia de cuentas, monedas y personajes, perfiles, parcelas guardadas, más personajes y tienda, colisiones, moderación, panel administrativo y despliegue.

GitHub Actions incluye una comprobación automática de instalación de dependencias y sintaxis del servidor en esta rama.

La APK actual todavía carga el cliente web externo. No se cambia ese destino hasta tener el servidor desplegado y probado, para no dejar la APK sin juego.

- Acciones de sala: golpes caricaturescos a corta distancia y lanzamiento de cocos con enfriamiento y empujón temporal; disponibles solo en salas públicas.

- Zonas públicas temáticas accesibles desde botones rápidos: plaza, playa, bosque mágico y centro social. Cada zona usa una sala multijugador independiente; el cambio de zona vuelve a sincronizar la sesión.
- Chat de sala con burbujas temporales sobre los avatares y límite de frecuencia de mensajes en el servidor.
- Personalización visual básica del avatar: cinco colores validados por el servidor y sincronizados con los demás jugadores.
- Inventario visual seleccionable: el jugador elige qué personaje colocar en cualquiera de los tres pedestales de su parcela; la selección y colocación se validan en el servidor.
- Tienda de coleccionables ampliada: Nubi cuesta 5 monedas y Pipo 8; el servidor comprueba catálogo, saldo y compras repetidas antes de añadirlos al inventario.
- Impactos de golpes y cocos sincronizados para toda la sala: cada jugador ve el empujón y el efecto visual en el avatar afectado.
- Accesorios de avatar: gorra, corona y gafas, además de la opción sin accesorio; el servidor valida la selección y la comparte con toda la sala.
- Control básico de velocidad de movimiento validado en el servidor para rechazar desplazamientos imposibles y mantener el juego más justo.
- Acompañantes coleccionables: puedes elegir un personaje de tu inventario para que siga a tu avatar por las salas públicas; la selección y su aspecto se sincronizan con los demás jugadores.


## Preparar la APK Android de Isla BB

La APK de esta rama ya está preparada para abrir el cliente independiente desde una dirección HTTPS configurable; no cambia la APK estable de la rama principal.

1. En Render, crea un servicio nuevo usando **Blueprint** y conecta este repositorio con la rama `opcion-c-servidor-propio`. Render leerá `render.yaml` y creará el servidor Node.js.
2. Espera a que el servicio quede publicado y comprueba que la ruta `/health` responda con `{"ok":true,...}`.
3. En GitHub, abre **Settings → Secrets and variables → Actions → Variables** y crea la variable de repositorio `GAME_SERVER_URL` con la dirección HTTPS pública de Render (sin añadir `/ws` ni `/health`).
4. En **Actions → APK Isla BB - Opcion C**, ejecuta **Run workflow** en la rama `opcion-c-servidor-propio`.
5. Cuando termine en verde, abre esa ejecución, entra en **Artifacts** y descarga `Isla-BB-Opcion-C-debug`. Dentro del ZIP estará `app-debug.apk`.

La compilación se detiene deliberadamente si falta `GAME_SERVER_URL` o no usa HTTPS, para no generar una APK que parezca lista pero no pueda conectarse al servidor. El servidor gratuito puede entrar en reposo y tardar unos segundos en despertar. La prueba multijugador real requiere dos dispositivos conectados al mismo servidor.
