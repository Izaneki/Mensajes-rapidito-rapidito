# Desarrollo y revisión

[Guía de uso](README.md) · [Mapa del código](docs/arquitectura.md) · [Formato de datos](docs/datos.md)

## Revisar una propuesta

Desde un clon del repositorio original puedes probar un PR en una rama local. Sustituye `NUMERO` por el número que aparece en GitHub y parte de un árbol de trabajo limpio.

```sh
git fetch origin pull/NUMERO/head
git switch -c revision-PR-NUMERO FETCH_HEAD
bun install --frozen-lockfile
npm run lint
npm test
```

Para desarrollar desde tu propio fork, crea una rama a partir de la versión de `main` que vas a modificar. Si cambias dependencias, actualiza `package.json` y `bun.lock` juntos.

## Comandos

Se ha probado con Node.js 24, npm 11, Bun 1.4 y Chrome de escritorio. El script de pruebas usa el canal `chrome` de Playwright y requiere Google Chrome instalado. En Windows puedes usar `npm.cmd` si tu terminal restringe `npm.ps1`.

| Comando | Efecto |
| --- | --- |
| `bun install --frozen-lockfile` | Instala las versiones del repositorio sin recalcular el archivo de bloqueo. |
| `npm run dev` | Inicia Vite en el puerto 3000 con `--host=0.0.0.0`. Para trabajar solo en la interfaz local usa `npx vite --host 127.0.0.1 --port 3000`. |
| `npm run lint` | Ejecuta `tsc --noEmit` para comprobar los tipos. Las cadenas de JavaScript generado se comprueban al ejecutarlas en el navegador. |
| `npm run build` | Compila el gestor en `dist/`. El botón de descarga de la interfaz genera el ZIP de la extensión. |
| `npm run preview` | Sirve la última compilación. Abre la URL que muestra Vite. |
| `npm test` | Compila el gestor y ejecuta `node --test tests/extension.test.mjs`. |
| `npm run clean` | El script usa `rm -rf` y elimina `dist/` y `server.js`. Requiere una shell compatible. Comprueba antes que esos archivos sean descartables. |

## Qué cubren las pruebas

[La suite](tests/extension.test.mjs) arranca una vista previa en la interfaz local y abre un perfil temporal de Chrome. Descarga el ZIP por la interfaz y extrae `content.js` con JSZip. En cada página de prueba simula la lectura de `chrome.storage.local`. Para Lexical, esbuild empaqueta un editor de texto plano real y se comprueba también su estado interno.

La suite de la versión 1.3.10 contiene 20 casos. Cubre selección por clic, Enter, Tab y Espacio, confirmación inmediata, barras simples y dobles, enlaces, caracteres invisibles, comandos divididos entre nodos, líneas vacías, texto posterior al cursor y el simulador. En los borradores de las pruebas, `|` representa el cursor y se retira antes de disparar la entrada.

Para repetir solo los casos de Lexical después de compilar el gestor ejecuta lo siguiente.

```sh
node --test --test-name-pattern=lexical tests/extension.test.mjs
```

Las pruebas automatizadas ejecutan el script del ZIP en páginas controladas. La instalación de Manifest V3, la persistencia real de Chrome, el panel de la extensión y las integraciones en sitios con sesión requieren comprobaciones adicionales.

## Prueba manual

Usa un perfil de prueba sin otra copia de la extensión. Importa [examples/atajos.json](examples/atajos.json) y sigue la [instalación](README.md#instalar-desde-el-código). Trabaja con borradores ficticios en una conversación de prueba. No hace falta enviar ningún mensaje.

| Paso | Resultado esperado |
| --- | --- |
| Escribir `//` y elegir `saludo` con el ratón | Solo aparece «¿Cómo puedo ayudarte?». |
| Escribir `Hola, //sal` y confirmar con Tab | El prefijo se conserva y la respuesta aparece una vez. |
| Escribir `//saludo` y pulsar Espacio | El comando desaparece y queda un espacio tras la respuesta. |
| Insertar `//horario` | Se conserva la línea en blanco entre las frases. |
| Completar `//catalogo` después de otra URL | Las dos direcciones conservan sus barras. |
| Escribir `//` y pulsar Escape | Se cierra el menú sin sustituir el texto. |
| Editar una respuesta en el panel y volver a abrirlo | El cambio persiste y se refleja en las sugerencias. |
| Exportar e importar el mismo catálogo | Se actualizan los nombres coincidentes sin crear copias adicionales. |

Deja pasar un segundo entre inserciones. Repite la prueba en WhatsApp Web y en el editor de Facebook que utilices. Si falla, indica plataforma, versión de Chrome, versión de la extensión, texto inicial, posición del cursor, tecla pulsada, resultado esperado y resultado observado.

## Preparar una entrega

1. Modifica las fuentes en `src/`. Para cambiar el comportamiento instalado edita [extensionGenerator.ts](src/utils/extensionGenerator.ts). Para cambiar la simulación revisa también [ShortcutTester.tsx](src/components/ShortcutTester.tsx).
2. Añade un caso que reproduzca el fallo antes de corregirlo. Comprueba que los enlaces, los saltos de línea y el texto fuera del comando sigan intactos.
3. Si cambias la versión de la extensión, actualiza el manifiesto del generador y las novedades de [InstallExtensionModal.tsx](src/components/InstallExtensionModal.tsx). Revisa el texto que se incluye en el ZIP.
4. Ejecuta `npm run lint`, `npm test` y `git diff --check`. Regenera y carga el ZIP cuando cambie el código instalado.
5. Revisa `git status`. Excluye dependencias, compilaciones, claves y catálogos personales. Describe en el PR qué cambió, qué pruebas pasaron y qué verificaciones quedan pendientes.
