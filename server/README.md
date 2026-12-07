# Servidor propio — prototipo jugable inicial

Este directorio contiene una primera base independiente del proyecto. No se conecta a los servicios de BoomBang ni reutiliza su código.

## Incluye
- Cliente web original del prototipo en `public/index.html`.
- Isla 2D con personaje controlable desde teclado o controles táctiles.
- Salas temporales con varios jugadores.
- Sincronización de posiciones mediante WebSocket.
- Chat básico de sala.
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
Este es un prototipo funcional inicial, no un juego completo ni un servidor listo para producción. Todavía faltan autenticación segura, persistencia de cuentas y progreso, perfiles, mapa ampliado, colisiones, inventario, economía, moderación, panel administrativo y despliegue.

La APK actual todavía carga el cliente web externo. No se cambia ese destino hasta tener el servidor desplegado y probado, para no dejar la APK sin juego.
