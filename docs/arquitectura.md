# Arquitectura y recorrido del código

[Inicio](../README.md) · [Datos y permisos](datos.md) · [Pruebas](../CONTRIBUTING.md)

## Del gestor al chat

```mermaid
flowchart TD
    A[Gestor React] <--> B[(localStorage del sitio)]
    A --> C[Simulador]
    A --> D[Generador con JSZip]
    D --> E[ZIP con respuestas iniciales]
    E --> F[Chrome carga la carpeta]
    F --> G[Service worker]
    G --> H[(chrome.storage.local)]
    I[Panel de la extensión] <--> H
    H --> J[Script de contenido]
    J --> K[Menú y borrador del chat]
    A <--> L[Archivo JSON]
    I <--> L
```

La aplicación usa React 19 y TypeScript. Vite compila el gestor y Tailwind CSS procesa sus estilos. La descarga genera JavaScript, HTML, iconos y un manifiesto dentro del navegador. La extensión instalada se ejecuta de forma independiente de Vite. El JSON es la vía para intercambiar cambios posteriores entre los dos catálogos.

## Mapa del repositorio

| Archivo | Responsabilidad |
| --- | --- |
| [index.html](../index.html) | Metadatos de la página, contenedor `#root` y entrada del módulo. |
| [src/main.tsx](../src/main.tsx) y [src/index.css](../src/index.css) | Montaje de React en `StrictMode` e importación de Tailwind. |
| [src/App.tsx](../src/App.tsx) | Estado del catálogo, lectura inicial, persistencia, filtros, altas, edición, eliminación, importación, avisos y apertura de diálogos. |
| [src/types.ts](../src/types.ts) | Define `QuickMessage`, el contrato de cada respuesta dentro del gestor. |
| [MessageFormModal.tsx](../src/components/MessageFormModal.tsx) | Carga la respuesta a editar, normaliza el atajo y exige ambos campos. Escape cierra y Ctrl/Cmd + Enter guarda. |
| [MessageCard.tsx](../src/components/MessageCard.tsx) | Copia al portapapeles, ofrece una alternativa con `execCommand('copy')` y pide confirmación antes de eliminar desde el gestor. |
| [ShortcutTester.tsx](../src/components/ShortcutTester.tsx) | Simula un chat con un `textarea`, lista de sugerencias, selección y conversación temporal. Los botones de plataforma cambian la presentación. |
| [InstallExtensionModal.tsx](../src/components/InstallExtensionModal.tsx) | Explica la instalación, llama al generador y descarga el `Blob` mediante una URL temporal. |
| [storage.ts](../src/utils/storage.ts) | Lectura y escritura local, normalización, exportación y combinación de JSON. |
| [extensionGenerator.ts](../src/utils/extensionGenerator.ts) | Construye en memoria el contenido completo de la extensión. Es la fuente de los archivos descritos más abajo. |
| [tests/extension.test.mjs](../tests/extension.test.mjs) | Pruebas de navegador del script descargado y del simulador con Node, Playwright, Lexical y esbuild. |
| [examples/atajos.json](../examples/atajos.json) | Catálogo de prueba con saludo, saltos de línea y un enlace terminado en barra. |

## Configuración y recursos

| Archivo | Uso |
| --- | --- |
| [package.json](../package.json) y [bun.lock](../bun.lock) | Comandos, dependencias y versiones resueltas. La versión de la extensión se declara en el manifiesto generado. |
| [tsconfig.json](../tsconfig.json) | Objetivo ES2022, bibliotecas del DOM, JSX de React, resolución para empaquetador, alias `@/*` y comprobación sin emitir archivos. |
| [vite.config.ts](../vite.config.ts) | Complementos React y Tailwind, alias `@`, middleware de recursos de AI Studio en desarrollo. Con `DISABLE_HMR=true` desactiva la recarga en caliente y la vigilancia de archivos. |
| [public/assets/aistudio](../public/assets/aistudio) | Cuatro imágenes PNG heredadas. Su archivo `.gitignore` excluye nuevos archivos de esa carpeta. Los iconos de la extensión se dibujan por separado con Canvas. |
| [metadata.json](../metadata.json) y [.env.example](../.env.example) | Metadatos de AI Studio y variables de plantilla `GEMINI_API_KEY` y `APP_URL`. El gestor y la extensión actuales no las consultan ni llaman a Gemini. |
| [.gitignore](../.gitignore) | Excluye dependencias, resultados de compilación, cobertura, registros y archivos de entorno locales. |

## Contenido del ZIP

`generateChromeExtensionZip(messages)` devuelve una promesa de `Blob`. Las plantillas de código están dentro de una cadena de TypeScript. Al cambiar una expresión regular, revisa también el JavaScript que recibe Chrome. Una barra invertida del script generado puede necesitar dos en la plantilla.

| Archivo generado | Cuándo se usa |
| --- | --- |
| `manifest.json` | Chrome lee la versión, el permiso `storage`, los iconos, el panel, el proceso en segundo plano y los patrones de inyección de Manifest V3. |
| `background.js` | Al instalar o actualizar, el service worker inicializa `quick_messages` si falta, tiene formato inválido o está vacío. |
| `content.js` | Se carga al final del documento en los marcos compatibles, lee respuestas, escucha cambios y gestiona el menú flotante y el editor. |
| `popup.html` y `popup.js` | Panel independiente de React para buscar, añadir, copiar, editar, eliminar e intercambiar JSON. |
| `icons/icon16.png`, `icons/icon48.png`, `icons/icon128.png` | Iconos de la barra y del administrador de extensiones. |
| `LEEME_ACTUALIZACION.txt` | Instrucciones breves para volver a cargar la extensión y las pestañas. |

## Cómo se reemplaza un atajo

1. **Detección.** `scheduleInputCheck` agrupa los eventos `input` y `keyup` durante 35 ms. `findValidEditor` parte del elemento que emitió el evento. `readShortcut` exige un cursor sin selección y busca un comando al inicio del texto o después de un espacio en blanco.
2. **Límites.** En `input` y `textarea` se usa el texto hasta `selectionEnd`. En `contenteditable` un `TreeWalker` registra la posición de cada nodo de texto hasta el cursor. Al encontrar `BR`, `P`, `DIV`, `LI` o un elemento marcado como no editable reinicia el tramo. Los caracteres invisibles se ignoran al buscar el nombre, pero cuentan al calcular las posiciones originales.
3. **Sugerencias.** `processInputEvent` agrupa primero los prefijos y luego las coincidencias parciales en atajo o contenido. `showFloatingMenu` decide la posición según el espacio disponible. Las flechas cambian `selectedIndex`. El menú usa `mousedown` para que el clic conserve el foco del editor.
4. **Confirmación.** El manejador de `keydown` resuelve una consulta pendiente antes de Enter o Tab. Espacio exige una coincidencia exacta. Se omiten los eventos en composición. `executeInsert` sustituye el intervalo detectado, desde la primera barra hasta el cursor.
5. **Inserción.** En campos de texto, `setRangeText` deja el cursor al final del reemplazo y se notifican `input` y `change`. En editores enriquecidos se selecciona el `Range` y se emite `selectionchange`. En Lexical se ofrece un evento `paste` con texto plano. Si el editor cancela la acción predeterminada se considera que gestionó el pegado. En los demás casos se usan `insertText` e `insertLineBreak` mediante `execCommand`.
6. **Cierre.** Se oculta el menú, se bloquean confirmaciones repetidas durante 450 ms y se suprime su reapertura durante 850 ms. Al probar dos atajos consecutivos, deja pasar ese intervalo.

### Por qué importa el intervalo

Antes se intentaba borrar un carácter por vez y limpiar barras por todo el DOM. Un editor con estado propio podía recuperar parte del comando. También se podían recortar direcciones como `https://example.org/`. La versión 1.3.10 selecciona el comando completo incluso cuando está repartido entre elementos. La prueba de Lexical compara el borrador visible con el estado interno del editor.

### Límites del simulador

El simulador filtra por nombre, puede añadir un espacio de separación y conserva los mensajes enviados solo en memoria. La extensión también busca por contenido y puede interactuar con editores enriquecidos. Las pruebas sobre una plataforma real siguen siendo útiles porque el sitio puede modificar su estructura, interceptar el pegado o manejar las teclas antes que la extensión.
