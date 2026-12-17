# Mensajes Rápidos //

Guarda respuestas frecuentes y elígelas desde el borrador de WhatsApp Web, Messenger o Marketplace. Si guardas `saludo` con el texto «¿Cómo puedo ayudarte?», al escribir `Hola, //sal` y elegirlo queda **Hola, ¿Cómo puedo ayudarte?**. Puedes revisar el mensaje antes de enviarlo.

El proyecto tiene dos partes. El **gestor web** permite crear respuestas, probarlas en un simulador y descargar un ZIP personalizado. La **extensión para Chrome** funciona en las páginas compatibles aunque cierres el gestor.

[Arquitectura](docs/arquitectura.md) · [Datos y permisos](docs/datos.md) · [Desarrollo y pruebas](CONTRIBUTING.md) · [Ejemplo JSON](examples/atajos.json)

## Instalar desde el código

Se ha probado con Node.js 24, npm 11, Bun 1.4 y Google Chrome de escritorio. Bun instala las versiones fijadas en `bun.lock`. Para ejecutar el gestor no necesitas claves de API ni configurar un servidor de datos.

```sh
git clone https://github.com/Izaneki/Mensajes-rapidito-rapidito.git
cd Mensajes-rapidito-rapidito
bun install --frozen-lockfile
npm run dev
```

Para probar un cambio pendiente, usa la rama de la solicitud de cambios antes de instalar las dependencias. Consulta la [guía de revisión](CONTRIBUTING.md#revisar-una-propuesta).

1. Abre [el gestor local](http://localhost:3000) o la dirección que indique Vite. Pulsa **Nuevo** para crear una respuesta o **Subir JSON** para importar [atajos de ejemplo](examples/atajos.json).
2. Escribe `//` en el **Simulador de chat para clientes** y elige una respuesta. La conversación del simulador se queda en la página.
3. Pulsa **Descargar extensión ZIP**, confirma la descarga en el diálogo y descomprime `mensajes-rapidos-chrome-extension.zip` en una carpeta permanente.
4. Abre `chrome://extensions` en Chrome. Activa **Modo Desarrollador**, pulsa **Cargar descomprimida** y elige la carpeta que contiene `manifest.json`. El directorio `dist/` contiene el gestor web.
5. Recarga las pestañas de chat abiertas. Desde el menú de extensiones puedes abrir **Mensajes Rápidos //** y gestionar las respuestas con **Añadir**, **Editar**, **Subir** y **Exportar**.

> **Antes de compartir archivos.** El ZIP incluye las respuestas del gestor al descargarlo. El JSON también contiene los textos completos. Usa datos ficticios para demostraciones. La extensión declara `<all_urls>` y se ejecuta en los marcos permitidos de otras páginas además de los chats. Revisa [qué datos usa](docs/datos.md#permisos-y-privacidad).

## Elegir una respuesta

Coloca el cursor al principio de una línea o después de un espacio. Usa nombres cortos sin espacios, por ejemplo `envio_1`, `precio-hoy` o `mañana`.

| Acción | Resultado en la extensión |
| --- | --- |
| Escribir `//` | Muestra las respuestas guardadas. |
| Escribir `//sal` o `/sal` | Prioriza atajos que empiezan por «sal» y después busca coincidencias en el atajo o el contenido. |
| Pulsar ↑ o ↓ | Cambia la opción resaltada. |
| Hacer clic o pulsar Enter o Tab con una sugerencia | Sustituye el comando hasta el cursor por la respuesta. |
| Pulsar Espacio después del atajo completo | Inserta la coincidencia exacta y añade un espacio. |
| Pulsar Escape | Cierra las sugerencias y deja el borrador intacto. |

Con el menú cerrado, Enter puede enviar el mensaje según el sitio. Para probar la extensión, usa un borrador de prueba y comprueba que ves la sugerencia deseada.

## Actualizar y recuperar respuestas

1. Exporta una copia desde el panel de la extensión antes de cambiar de versión.
2. Genera un ZIP nuevo y reemplaza los archivos en la misma carpeta que cargaste en Chrome.
3. En `chrome://extensions`, pulsa **Recargar** en la tarjeta de la extensión. Recarga también cada pestaña del chat.
4. Si quieres trasladar modificaciones del gestor a una extensión que ya tiene respuestas, usa **Exportar** en el gestor y **Subir** en la extensión. Los dos catálogos se guardan por separado.

## Si algo falla

| Síntoma | Qué comprobar |
| --- | --- |
| Chrome no encuentra el manifiesto | Abre la carpeta descomprimida y comprueba que `manifest.json` está en su raíz. |
| `//` no muestra opciones | Comprueba que el panel tenga al menos un atajo, recarga la página y prueba al inicio de una línea en un campo editable. |
| Aparecen textos antiguos | Revisa el catálogo de la extensión, el perfil de Chrome y la [regla de importación](docs/datos.md#importar-y-exportar). |
| Quedan barras o se inserta dos veces | Comprueba que solo haya una copia activa y revisa la versión. Repite la [prueba manual](CONTRIBUTING.md#prueba-manual) con texto ficticio. |
| Funciona en el simulador pero falla en un chat | El simulador usa un área de texto. Los chats pueden usar editores enriquecidos con su propio modelo de selección. Registra el sitio, el navegador y los pasos para reproducirlo. |

La versión **1.3.10** sustituye el intervalo del atajo completo, incluso si el editor lo divide entre varios nodos. También procesa la búsqueda pendiente al confirmar rápidamente con Enter o Tab. El [detalle técnico](docs/arquitectura.md#cómo-se-reemplaza-un-atajo) explica cómo se conservan los enlaces y el resto del borrador.
