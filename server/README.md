# Servidor propio — prototipo inicial

Este directorio contiene la primera base del servidor independiente del proyecto. No se conecta a los servicios de BoomBang ni reutiliza su código.

## Incluye
- Endpoint HTTP `/health` para comprobar que el proceso está activo.
- WebSocket en `/ws`.
- Salas temporales con entrada y salida de jugadores.
- Mensajes básicos de chat entre jugadores de la misma sala.
- Validación de formato y límites de tamaño de mensajes.

## Ejecutar
Requiere Node.js 20 o superior.

```sh
cd server
npm install
npm start
```

El servidor escucha en el puerto indicado por `PORT` (8080 por defecto).

## Estado y siguientes etapas
Esta es una base de conectividad, no un juego completo ni un servidor listo para producción. Todavía faltan autenticación, persistencia, perfiles, mapa, movimiento validado por servidor, inventario, economía, moderación y despliegue HTTPS/WSS.

La APK actual todavía carga el cliente web externo. No se cambia ese destino hasta tener un cliente propio y un servidor desplegado y probado, para no dejar la APK sin juego.
