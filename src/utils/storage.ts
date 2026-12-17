import { QuickMessage } from '../types';

const STORAGE_KEY = 'quick_messages_items_v1';

/** Lee el catálogo del origen web actual. Si no es un arreglo legible, devuelve una lista vacía. */
export function getStoredMessages(): QuickMessage[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed;
    }
    return [];
  } catch {
    return [];
  }
}

/** Guarda el catálogo del gestor. La extensión tiene su propia copia en chrome.storage.local. */
export function saveStoredMessages(messages: QuickMessage[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
  } catch (err) {
    console.error('Error saving messages to localStorage', err);
  }
}

/** Normaliza el nombre para comparar atajos. Conserva los espacios interiores. */
export function cleanShortcut(input: string): string {
  return input.trim().replace(/^\/+/, '').toLowerCase();
}

/** Descarga todas las respuestas recibidas en el formato que acepta el panel de Chrome. */
export function exportMessagesToJson(messages: QuickMessage[]): void {
  const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(messages, null, 2));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute('href', dataStr);
  downloadAnchor.setAttribute('download', 'atajos_mensajes_rapidos.json');
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
}

/**
 * Combina por nombre normalizado y devuelve primero las respuestas más recientes.
 * La última fila válida de cada nombre aporta el texto. Los contadores registran
 * operaciones, así que dos filas del mismo nombre pueden sumar un alta y una edición.
 * @throws Si la raíz del JSON no es un arreglo.
 */
export function mergeMessages(
  current: QuickMessage[],
  incoming: unknown[]
): { merged: QuickMessage[]; addedCount: number; updatedCount: number } {
  let addedCount = 0;
  let updatedCount = 0;

  if (!Array.isArray(incoming)) {
    throw new Error('El archivo debe contener una lista de atajos en formato JSON.');
  }

  const currentMap = new Map<string, QuickMessage>();
  current.forEach((m) => {
    currentMap.set(cleanShortcut(m.shortcut), { ...m });
  });

  incoming.forEach((item: any, idx) => {
    if (!item || typeof item !== 'object') return;
    const rawShortcut = item.shortcut || item.atajo || item.key || '';
    const rawContent = item.content || item.contenido || item.mensaje || item.text || '';

    const shortcut = cleanShortcut(String(rawShortcut));
    const content = String(rawContent).trim();

    if (!shortcut || !content) return;

    if (currentMap.has(shortcut)) {
      const existing = currentMap.get(shortcut)!;
      currentMap.set(shortcut, {
        ...existing,
        content,
        updatedAt: Date.now(),
      });
      updatedCount++;
    } else {
      const newMsg: QuickMessage = {
        id: item.id && typeof item.id === 'string' ? item.id : `qm_${Date.now()}_${idx}_${Math.random().toString(36).substring(2, 6)}`,
        shortcut,
        content,
        createdAt: item.createdAt && typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
        updatedAt: Date.now(),
      };
      currentMap.set(shortcut, newMsg);
      addedCount++;
    }
  });

  const merged = Array.from(currentMap.values()).sort((a, b) => b.updatedAt - a.updatedAt);
  return { merged, addedCount, updatedCount };
}
