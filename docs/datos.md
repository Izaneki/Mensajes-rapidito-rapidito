# Respuestas, copias de seguridad y permisos

[Inicio](../README.md) · [Arquitectura](arquitectura.md) · [Archivo de ejemplo](../examples/atajos.json)

## Dónde se guarda cada cambio

| Lugar | Clave o soporte | Comportamiento |
| --- | --- | --- |
| Gestor web | `localStorage` con `quick_messages_items_v1` | Se lee al montar la aplicación y se escribe al cambiar la lista. El dominio, el protocolo, el puerto y el perfil del navegador determinan qué catálogo ves. |
| ZIP descargado | Datos iniciales incluidos en `background.js`, `content.js` y `popup.js` | Captura el catálogo del gestor en el momento de la descarga. Puede incluir respuestas privadas. |
| Extensión | `chrome.storage.local` con `quick_messages` | El panel escribe los cambios. Los scripts de las pestañas escuchan `chrome.storage.onChanged` para refrescar las sugerencias. |
| Simulador | Estado React | Reiniciar el chat o recargar la página descarta la conversación de prueba y conserva el catálogo. |

**Una lista vacía puede volver a llenarse.** Si el ZIP contiene respuestas y la lista local de la extensión está vacía, la inicialización al instalar, actualizar, abrir el panel o cargar una página puede recuperar esos valores iniciales. Un catálogo existente con respuestas se conserva en una actualización normal. Para distribuir la extensión sin datos precargados, descárgala desde un gestor vacío, por ejemplo en un perfil de prueba.

## Importar y exportar

Usa **Exportar** en el origen y **Subir JSON** en el gestor o **Subir** en el panel de destino. Ambos exportan `atajos_mensajes_rapidos.json`. Guarda una copia del destino antes de combinar listas.

El formato de intercambio es un arreglo JSON. Guarda el archivo en UTF-8 y representa los saltos de línea dentro de las cadenas con `\n`.

```json
[
  { "shortcut": "saludo", "content": "¡Hola! ¿Cómo puedo ayudarte?" },
  { "shortcut": "pasos", "content": "Primero abre el enlace.\nDespués elige una fecha." }
]
```

| Campo interno | Tipo | Uso al importar |
| --- | --- | --- |
| `shortcut` | cadena | Nombre obligatorio. También se admite `atajo` o `key`. |
| `content` | cadena | Mensaje obligatorio. También se admite `contenido`, `mensaje` o `text`. |
| `id` | cadena | Para entradas nuevas se puede aportar un identificador único. Si se omite, se genera. Una actualización conserva el identificador existente. |
| `createdAt` | número | Fecha de creación en milisegundos desde la época Unix. Si falta se asigna al crear la entrada. |
| `updatedAt` | número | Se recalcula al importar o editar. Se usa para ordenar tras la combinación. |

Los dos primeros campos bastan para crear un archivo a mano. El modelo completo está en [QuickMessage](../src/types.ts).

### Qué ocurre con los duplicados

- Se quitan los espacios de los extremos y las barras iniciales del nombre y se convierte a minúsculas. `//SALUDO` y `saludo` representan el mismo atajo.
- La importación agrega nombres nuevos y actualiza el contenido de los que coinciden. Si el archivo repite un nombre, prevalece la última respuesta válida. Las demás respuestas guardadas se mantienen.
- Se omiten las entradas sin nombre o contenido útil. Un documento cuya raíz no sea un arreglo se rechaza. Usa objetos con campos de texto y evita valores nulos.
- Los formularios manuales permiten crear nombres repetidos. Elige nombres únicos para que Espacio encuentre la respuesta esperada. Para escribir el atajo completo en un chat, usa letras de la A a la Z, vocales con tilde, ñ, números, guion o guion bajo.

La combinación se implementa en [mergeMessages](../src/utils/storage.ts) y en la plantilla de `popup.js` del [generador](../src/utils/extensionGenerator.ts). El gestor usa `Map` y el panel un objeto. Evita nombres que coincidan con propiedades internas de objetos, como `__proto__`. Comprueba ambos importadores si modificas el formato.

## Permisos y privacidad

- El manifiesto solicita `storage`. El patrón `<all_urls>` junto con `all_frames: true` permite cargar `content.js` en todas las páginas y marcos compatibles a los que Chrome dé acceso. El código escucha eventos de teclado y entrada y examina el texto anterior al cursor para detectar atajos.
- El menú de sugerencias se agrega al DOM de la página y muestra partes de las respuestas. Los scripts de la página podrían leer ese contenido. Evita guardar contraseñas, credenciales o información confidencial y utiliza archivos JSON de confianza.
- El código de la extensión no incluye llamadas a un servicio externo de sincronización. Una vez insertado, el texto forma parte del borrador del sitio. El sitio puede procesarlo incluso antes de enviarlo.
- Mantén fuera de Git los archivos JSON personales, el ZIP generado con respuestas reales y las capturas de conversaciones. Para informar de un fallo usa el [catálogo de ejemplo](../examples/atajos.json).
