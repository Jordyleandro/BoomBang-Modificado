# BoomBang Modificado

Proyecto Android de prueba que conserva la conexión con el cliente web oficial de BoomBang.

## Funciones del contenedor
- WebView con JavaScript, almacenamiento local y cookies.
- Selector de idioma español/inglés.
- Panel flotante propio, movible y con posición/tema recordados.
- Recarga del cliente y controles de zoom de la página contenedora.
- Compilación de APK de depuración mediante GitHub Actions.

## Compilar
Abre **Actions → Android APK → Run workflow**. Al terminar, descarga el artefacto **BoomBang-Modificado-debug**.

## Importante
El juego se carga desde https://static.boombang.tv/betahtml5/index.html. Las reglas y bloqueos aplicados por el servidor no se cambian desde este contenedor. El proyecto no oculta automatizaciones ni evade detecciones.

La APK debug se firma con una clave de prueba y no sustituye a la APK oficial. Puede requerir desinstalar otra app con el mismo identificador antes de instalarla.
