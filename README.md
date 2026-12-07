# Isla BB — Opción C (servidor propio)

Esta rama contiene un juego social independiente inspirado en los juegos clásicos de salas y avatares. No modifica la rama estable de BoomBang Modificado ni se conecta al servidor original.

## Estado del proyecto
- Cliente web independiente con salas, movimiento, chat, monedas, personajes, accesorios, acompañantes y parcela personal.
- Servidor Node.js con WebSocket y validación básica de acciones.
- Aplicación Android de prueba que incluye el cliente del juego dentro de la APK.
- La APK permite introducir la dirección HTTPS del servidor propio; se guarda en el teléfono para próximas aperturas.

## Probar el cliente web
El servidor se ejecuta desde la carpeta `server`:
```bash
npm install
npm start
``
Abre la dirección del servidor en el navegador. Para conectarte desde otro dispositivo debe estar desplegado en un host accesible por HTTPS.

## Generar la APK
En GitHub abre **Actions → APK Isla BB - Opcion C**. La compilación publica el artefacto **Isla-BB-Opcion-C-debug** cuando termina correctamente.

Al abrir la APK, escribe la URL HTTPS del servidor desplegado en el campo **Servidor HTTPS (Render)** y pulsa **Entrar a la sala**. La dirección se guarda localmente. La APK no trae un servidor alojado dentro del teléfono: el servidor debe estar desplegado y activo para jugar en línea.

## Despliegue del servidor
El archivo `render.yaml` describe un servicio Node en Render con comprobación `/health`. Debes crear/conectar el servicio en Render para obtener su URL pública HTTPS.

## Alcance
Es un prototipo independiente. Las salas, monedas y colecciones actuales son temporales y se reinician al desconectarse. Aún falta probar partidas reales entre varios teléfonos y completar persistencia, cuentas y moderación.
