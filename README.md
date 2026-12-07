# Isla BB — Opción C

Esta rama contiene el prototipo de un juego social independiente con su propio cliente Android, cliente web y servidor multijugador. La rama estable original de BoomBang Modificado no se modifica.

## Probar en Android
1. Abre **Actions → APK Isla BB - Opcion C**.
2. Descarga el artefacto `Isla-BB-Opcion-C-debug` cuando la ejecución termine en verde.
3. Instala `app-debug.apk` en Android.
4. Para jugar en línea, primero despliega el servidor indicado en `render.yaml` (ver `server/README.md`).
5. Abre Isla BB, introduce la URL HTTPS de tu servidor y pulsa **Entrar a la sala**.

## Funciones del prototipo
- Isla 2D original con salas públicas temáticas y parcela personal.
- Movimiento táctil y teclado, avatares personalizables y accesorios.
- Chat, gestos, acompañantes y personajes coleccionables.
- Monedas y tienda de personajes.
- Acciones caricaturescas de juego: golpes y lanzamiento de cocos con empujones no gráficos.
- Servidor WebSocket propio con validaciones básicas.

## Estado
Es una versión temprana de prueba. Las salas, monedas y colecciones todavía son temporales y se reinician al desconectarse o reiniciar el servidor. Falta probar partidas reales entre varios teléfonos y completar persistencia, cuentas y moderación. La APK no se conecta al servidor original de BoomBang.
