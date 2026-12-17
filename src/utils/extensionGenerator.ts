import JSZip from 'jszip';
import { QuickMessage } from '../types';

/**
 * Genera en el navegador una extensión Manifest V3 lista para descomprimir.
 * Las respuestas se incluyen en texto plano en los scripts del ZIP. Para crear
 * un paquete sin datos personales, pasa un arreglo vacío.
 * @see docs/arquitectura.md
 */
export async function generateChromeExtensionZip(messages: QuickMessage[]): Promise<Blob> {
  const zip = new JSZip();

  // 1. manifest.json (Manifest V3)
  const manifest = {
    manifest_version: 3,
    name: "Mensajes Rápidos // - WhatsApp & Facebook",
    version: "1.3.10",
    description: "Escribe // en WhatsApp Web o Facebook y elige una respuesta rápida para reemplazar el atajo.",
    permissions: ["storage"],
    action: {
      default_popup: "popup.html",
      default_icon: {
        "16": "icons/icon16.png",
        "48": "icons/icon48.png",
        "128": "icons/icon128.png"
      }
    },
    icons: {
      "16": "icons/icon16.png",
      "48": "icons/icon48.png",
      "128": "icons/icon128.png"
    },
    background: {
      service_worker: "background.js"
    },
    content_scripts: [
      {
        matches: ["<all_urls>"],
        js: ["content.js"],
        run_at: "document_end",
        all_frames: true
      }
    ]
  };

  zip.file('manifest.json', JSON.stringify(manifest, null, 2));

  // 1.5. background.js - Service worker to guarantee storage is seeded on install/update
  const backgroundJs = `// Background Service Worker para Mensajes Rápidos // v${manifest.version}
const DEFAULT_MESSAGES = ${JSON.stringify(messages)};

chrome.runtime.onInstalled.addListener(function() {
  if (chrome && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(['quick_messages'], function(res) {
      if (!res || !res.quick_messages || !Array.isArray(res.quick_messages) || res.quick_messages.length === 0) {
        chrome.storage.local.set({ quick_messages: DEFAULT_MESSAGES });
      }
    });
  }
});
`;
  zip.file('background.js', backgroundJs);

  // 2. content.js - WhatsApp Web & Facebook content script with Facebook Lexical insertion and adaptive positioning
  const contentJs = `// Extensión Mensajes Rápidos // para WhatsApp y Facebook v${manifest.version}
(function() {
  const DEFAULT_MESSAGES = ${JSON.stringify(messages)};
  let quickMessages = Array.isArray(DEFAULT_MESSAGES) && DEFAULT_MESSAGES.length > 0 ? DEFAULT_MESSAGES : [];
  let currentMatches = [];
  let selectedIndex = 0;
  let currentTarget = null;
  let isExecutingInsert = false;
  let isSuppressingMenu = false;
  let suppressTimer = null;
  let lastInsertTimestamp = 0;
  let inputDebounceTimer = null;

  function suppressMenuTemporarily(ms) {
    isSuppressingMenu = true;
    if (suppressTimer) clearTimeout(suppressTimer);
    hideFloatingMenu();
    suppressTimer = setTimeout(function() {
      isSuppressingMenu = false;
      suppressTimer = null;
    }, ms || 750);
  }

  // Cargar mensajes desde chrome.storage (con fallback inmediato a DEFAULT_MESSAGES)
  function loadMessages() {
    if (chrome && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get(['quick_messages'], function(res) {
        if (res && res.quick_messages && Array.isArray(res.quick_messages) && res.quick_messages.length > 0) {
          quickMessages = res.quick_messages;
        } else if (DEFAULT_MESSAGES && DEFAULT_MESSAGES.length > 0) {
          quickMessages = DEFAULT_MESSAGES;
          chrome.storage.local.set({ quick_messages: DEFAULT_MESSAGES });
        }
      });
    }
  }

  loadMessages();
  if (chrome && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener(function(changes, namespace) {
      if (namespace === 'local' && changes.quick_messages) {
        quickMessages = changes.quick_messages.newValue || DEFAULT_MESSAGES || [];
      }
    });
  }

  // Floating autocomplete menu
  let floatingMenu = null;
  function createFloatingMenu() {
    if (floatingMenu) return floatingMenu;
    floatingMenu = document.createElement('div');
    floatingMenu.id = 'quick-messages-chrome-ext-menu';
    floatingMenu.style.cssText = [
      'position: fixed',
      'z-index: 2147483647',
      'background: #ffffff',
      'border: 1px solid #d4d4d8',
      'border-radius: 12px',
      'box-shadow: 0 20px 40px -6px rgba(0, 0, 0, 0.32), 0 8px 16px -3px rgba(0, 0, 0, 0.16)',
      'font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      'font-size: 13px',
      'width: 380px',
      'max-width: calc(100vw - 24px)',
      'max-height: 320px',
      'display: none',
      'color: #18181b',
      'padding: 0',
      'overflow: hidden',
      'flex-direction: column',
      'user-select: none'
    ].join(';');
    document.body.appendChild(floatingMenu);
    return floatingMenu;
  }

  function hideFloatingMenu() {
    if (floatingMenu) {
      floatingMenu.style.display = 'none';
      floatingMenu.innerHTML = '';
    }
    currentMatches = [];
    selectedIndex = 0;
  }

  function renderMenuItems() {
    if (!floatingMenu || currentMatches.length === 0) return;

    const listContainer = floatingMenu.querySelector('#qm-items-list');
    if (!listContainer) return;
    listContainer.innerHTML = '';

    currentMatches.forEach(function(item, idx) {
      const isSelected = idx === selectedIndex;
      const btn = document.createElement('div');
      btn.className = 'qm-item-row';
      btn.style.cssText = [
        'padding: 9px 12px',
        'cursor: pointer',
        'border-radius: 8px',
        'margin: 3px 6px',
        'display: flex',
        'flex-direction: column',
        'gap: 3px',
        'transition: background 0.1s ease, border-color 0.1s ease',
        isSelected
          ? 'background: #2563eb; color: #ffffff; border: 1px solid #2563eb;'
          : 'background: #ffffff; color: #18181b; border: 1px solid #f4f4f5;'
      ].join(';');

      btn.onmouseenter = function() {
        selectedIndex = idx;
        updateSelectedHighlight();
      };

      const sName = item.shortcut;
      let badgeHtml = '';
      if (isSelected) {
        badgeHtml = '<span class="qm-badge" style="font-family:monospace;font-size:12px;font-weight:800;background:#ffffff;color:#1e3a8a;padding:2px 7px;border-radius:5px;box-shadow:0 1px 2px rgba(0,0,0,0.12);">//' + sName + '</span>';
      } else {
        badgeHtml = '<span class="qm-badge" style="font-family:monospace;font-size:12px;font-weight:700;background:#f4f4f5;color:#09090b;padding:2px 7px;border-radius:5px;border:1px solid #e4e4e7;">//' + sName + '</span>';
      }

      const catBadge = item.category
        ? '<span class="qm-cat" style="font-size:10px;font-weight:600;padding:1px 6px;border-radius:4px;' + (isSelected ? 'background:rgba(255,255,255,0.22);color:#ffffff;' : 'background:#f4f4f5;color:#71717a;') + '">' + item.category + '</span>'
        : '';

      const enterHint = '<span class="qm-hint" style="font-size:10px;font-weight:600;' + (isSelected ? 'color:#bfdbfe;' : 'color:#a1a1aa;') + '">↵ Enter</span>';

      const previewColor = isSelected ? '#eff6ff' : '#52525b';

      btn.innerHTML = '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">' +
        '<div style="display:flex;align-items:center;gap:6px;">' + badgeHtml + catBadge + '</div>' +
        enterHint +
        '</div>' +
        '<div class="qm-preview" style="font-size:12px;line-height:1.4;margin-top:3px;white-space:pre-wrap;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:break-word;color:' + previewColor + ';">' +
        item.content.replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</div>';

      // Usar ÚNICAMENTE mousedown con preventDefault para evitar desenfocar y evitar llamadas dobles
      btn.addEventListener('mousedown', function(e) {
        if (e) {
          e.preventDefault();
          e.stopPropagation();
        }
        executeInsert(item, false);
      });

      listContainer.appendChild(btn);
    });

    const selectedEl = listContainer.children[selectedIndex];
    if (selectedEl) {
      selectedEl.scrollIntoView({ block: 'nearest' });
    }
  }

  function updateSelectedHighlight() {
    if (!floatingMenu) return;
    const items = floatingMenu.querySelectorAll('.qm-item-row');
    items.forEach(function(el, idx) {
      const isSel = idx === selectedIndex;
      if (isSel) {
        el.style.background = '#2563eb';
        el.style.color = '#ffffff';
        el.style.border = '1px solid #2563eb';
        const badge = el.querySelector('.qm-badge');
        if (badge) {
          badge.style.background = '#ffffff';
          badge.style.color = '#1e3a8a';
        }
        const cat = el.querySelector('.qm-cat');
        if (cat) {
          cat.style.background = 'rgba(255,255,255,0.22)';
          cat.style.color = '#ffffff';
        }
        const preview = el.querySelector('.qm-preview');
        if (preview) {
          preview.style.color = '#eff6ff';
        }
        const hint = el.querySelector('.qm-hint');
        if (hint) {
          hint.style.color = '#bfdbfe';
        }
        el.scrollIntoView({ block: 'nearest' });
      } else {
        el.style.background = '#ffffff';
        el.style.color = '#18181b';
        el.style.border = '1px solid #f4f4f5';
        const badge = el.querySelector('.qm-badge');
        if (badge) {
          badge.style.background = '#f4f4f5';
          badge.style.color = '#09090b';
        }
        const cat = el.querySelector('.qm-cat');
        if (cat) {
          cat.style.background = '#f4f4f5';
          cat.style.color = '#71717a';
        }
        const preview = el.querySelector('.qm-preview');
        if (preview) {
          preview.style.color = '#52525b';
        }
        const hint = el.querySelector('.qm-hint');
        if (hint) {
          hint.style.color = '#a1a1aa';
        }
      }
    });
  }

  function findValidEditor(target) {
    if (!target || !target.closest) return null;
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return target;
    return target.closest('[contenteditable="true"], [contenteditable=""], [contenteditable="plaintext-only"]');
  }

  function showFloatingMenu(editor, query, matches) {
    if (isSuppressingMenu) return;
    if (!matches || matches.length === 0) {
      hideFloatingMenu();
      return;
    }
    currentTarget = editor;
    currentMatches = matches;
    if (selectedIndex >= matches.length) {
      selectedIndex = 0;
    }

    const menu = createFloatingMenu();

    menu.innerHTML = [
      '<div style="padding:8px 12px;font-size:11px;font-weight:700;color:#71717a;text-transform:uppercase;border-bottom:1px solid #f4f4f5;display:flex;align-items:center;justify-content:space-between;background:#fafafa;">',
      '  <span>Respuestas rápidas (' + matches.length + ')</span>',
      '  <span style="font-family:monospace;font-size:11px;font-weight:700;color:#18181b;background:#e4e4e7;padding:2px 7px;border-radius:4px;">//' + (query || '') + '</span>',
      '</div>',
      '<div id="qm-items-list" style="overflow-y:auto;max-height:220px;padding:4px 0;"></div>',
      '<div style="padding:6px 12px;font-size:10px;color:#71717a;border-top:1px solid #f4f4f5;background:#fafafa;display:flex;align-items:center;justify-content:space-between;">',
      '  <span>↑↓ navegar</span>',
      '  <span><b>Click</b> o <b>Enter</b> para insertar</span>',
      '</div>'
    ].join('');

    renderMenuItems();

    // Posicionamiento adaptativo inteligente: evita salirse de pantalla o tapar contenido
    let rect = null;
    try {
      if (editor && typeof editor.getBoundingClientRect === 'function') {
        rect = editor.getBoundingClientRect();
      }
    } catch(e) {}

    const viewportHeight = window.innerHeight || 800;
    const viewportWidth = window.innerWidth || 1200;

    let targetTop = rect ? rect.top : 0;
    let targetBottom = rect ? rect.bottom : 0;
    let targetLeft = rect ? rect.left : 0;
    let targetWidth = rect ? rect.width : 0;

    if (!targetWidth || !targetBottom || targetBottom <= 0 || targetBottom > viewportHeight + 80) {
      targetBottom = viewportHeight - 75;
      targetTop = viewportHeight - 125;
      targetLeft = Math.max(16, (viewportWidth - 380) / 2);
      targetWidth = 380;
    }

    const spaceAbove = targetTop;
    const spaceBelow = viewportHeight - targetBottom;

    const shouldOpenAbove = spaceAbove >= 200 || spaceAbove >= spaceBelow;
    const menuWidth = Math.min(380, viewportWidth - 28);
    menu.style.width = menuWidth + 'px';

    if (shouldOpenAbove) {
      const maxAvailableH = Math.min(320, Math.max(150, spaceAbove - 20));
      menu.style.maxHeight = maxAvailableH + 'px';
      menu.style.bottom = Math.max(12, (viewportHeight - targetTop + 8)) + 'px';
      menu.style.top = 'auto';

      const listContainer = menu.querySelector('#qm-items-list');
      if (listContainer) {
        listContainer.style.maxHeight = Math.max(90, maxAvailableH - 74) + 'px';
      }
    } else {
      const maxAvailableH = Math.min(320, Math.max(150, spaceBelow - 20));
      menu.style.maxHeight = maxAvailableH + 'px';
      menu.style.top = Math.max(12, (targetBottom + 8)) + 'px';
      menu.style.bottom = 'auto';

      const listContainer = menu.querySelector('#qm-items-list');
      if (listContainer) {
        listContainer.style.maxHeight = Math.max(90, maxAvailableH - 74) + 'px';
      }
    }

    let leftPos = targetLeft;
    if (leftPos + menuWidth > viewportWidth - 14) {
      leftPos = viewportWidth - menuWidth - 14;
    }
    if (leftPos < 14) leftPos = 14;
    menu.style.left = leftPos + 'px';

    menu.style.display = 'flex';
  }

  // Lee el atajo y sus límites juntos. Los caracteres invisibles cuentan para el
  // rango original, pero no para buscar la respuesta.
  function readShortcut(editor) {
    const plain = editor.tagName === 'INPUT' || editor.tagName === 'TEXTAREA';
    let text = '';
    let range;
    const parts = [];

    if (plain) {
      if (editor.selectionEnd == null || editor.selectionStart !== editor.selectionEnd) return null;
      text = editor.value.slice(0, editor.selectionEnd);
    } else {
      const selection = window.getSelection();
      if (!selection || !selection.rangeCount || !selection.isCollapsed ||
          !editor.contains(selection.focusNode)) return null;

      range = selection.getRangeAt(0).cloneRange();
      range.setStart(editor, 0);
      // El comando puede estar repartido entre varios spans de una misma línea.
      const walker = document.createTreeWalker(editor, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode()) && range.comparePoint(node, 0) <= 0) {
        if (node.nodeType === Node.TEXT_NODE) {
          const end = node === range.endContainer ? range.endOffset : node.length;
          parts.push({ node, start: text.length });
          text += node.data.slice(0, end);
        } else if (['BR', 'P', 'DIV', 'LI'].includes(node.tagName) || node.contentEditable === 'false') {
          text = '';
          parts.length = 0;
        }
      }
    }

    const match = text.match(/(?:^|\\s)[\\u200B-\\u200F\\uFEFF]*(\\/[\\u200B-\\u200F\\uFEFF]*\\/?[a-zA-Z0-9_áéíóúÁÉÍÓÚñÑ\\u200B-\\u200F\\uFEFF-]*[ \\t\\u00A0]*)$/);
    if (!match) return null;
    const token = match[1].replace(/[\\u200B-\\u200F\\uFEFF]/g, '').trimEnd();
    if (token === '/') return null;
    const query = token.replace(/^\\/+/, '').toLowerCase();
    const start = text.length - match[1].length;
    if (range) {
      const part = parts.findLast(function(p) { return p.start <= start; });
      range.setStart(part.node, start - part.start);
    }
    return { query, start, end: text.length, range };
  }

  function executeInsert(item, appendSpace, editor = currentTarget, shortcut = readShortcut(editor)) {
    if (!item || isExecutingInsert || Date.now() - lastInsertTimestamp < 450) return;
    suppressMenuTemporarily(850);
    if (!shortcut) return;

    isExecutingInsert = true;
    lastInsertTimestamp = Date.now();
    const replacement = item.content + (appendSpace ? ' ' : '');
    try {
      if (!shortcut.range) {
        editor.setRangeText(replacement, shortcut.start, shortcut.end, 'end');
        editor.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: replacement }));
        editor.dispatchEvent(new Event('change', { bubbles: true }));
        return;
      }

      // Sincronizar la selección con el modelo del chat antes de sustituir el atajo.
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(shortcut.range);
      document.dispatchEvent(new Event('selectionchange'));

      if (editor.hasAttribute('data-lexical-editor')) {
        const data = new DataTransfer();
        data.setData('text/plain', replacement);
        const paste = new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true });
        if (!editor.dispatchEvent(paste)) return;
      }

      // insertLineBreak conserva las líneas vacías sin crear párrafos adicionales.
      const lines = replacement.split(/\\r?\\n/);
      for (let i = 0; i < lines.length; i++) {
        if (i > 0) document.execCommand('insertLineBreak');
        if (lines[i]) document.execCommand('insertText', false, lines[i]);
      }
    } finally {
      isExecutingInsert = false;
    }
  }

  // Interceptar teclado: flechas, Enter, Escape, Espacio
  document.addEventListener('keydown', function(e) {
    if (e.isComposing) return;

    if (isExecutingInsert || Date.now() - lastInsertTimestamp < 450) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Tab') {
        e.preventDefault();
        e.stopPropagation();
      }
      return;
    }

    if (e.repeat && (e.key === 'Enter' || e.key === ' ' || e.key === 'Tab')) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }

    // Si se confirma antes de los 35 ms, resolver el atajo actual antes de que
    // el chat pueda enviar el comando o insertar la sugerencia anterior.
    if (inputDebounceTimer && ['Enter', 'Tab', 'Escape'].includes(e.key)) {
      clearTimeout(inputDebounceTimer);
      inputDebounceTimer = null;
      if (e.key !== 'Escape') processInputEvent(e.target);
    }
    const isMenuVisible = floatingMenu && floatingMenu.style.display !== 'none'
      && currentTarget === findValidEditor(e.target);

    if (isMenuVisible) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        selectedIndex = (selectedIndex + 1) % currentMatches.length;
        updateSelectedHighlight();
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        selectedIndex = (selectedIndex - 1 + currentMatches.length) % currentMatches.length;
        updateSelectedHighlight();
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        hideFloatingMenu();
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        if (currentMatches.length > 0 && selectedIndex >= 0 && selectedIndex < currentMatches.length) {
          e.preventDefault();
          e.stopPropagation();
          const selectedItem = currentMatches[selectedIndex];
          executeInsert(selectedItem, false);
          return;
        }
      }
    }

    // Si presionan Espacio y hay un atajo exacto que coincide
    if (e.key === ' ') {
      const editor = findValidEditor(e.target);
      if (!editor) return;

      const shortcut = readShortcut(editor);
      if (!shortcut || !shortcut.query) return;
      const exactMatch = quickMessages.find(function(m) {
        return (m.shortcut || '').toLowerCase() === shortcut.query;
      });
      if (exactMatch) {
        e.preventDefault();
        e.stopPropagation();
        executeInsert(exactMatch, true, editor, shortcut);
      }
    }
  }, true);

  // Procesar entrada de texto de forma debounced para mostrar sugerencias
  function processInputEvent(rawTarget) {
    if (isSuppressingMenu || isExecutingInsert || Date.now() - lastInsertTimestamp < 450) {
      hideFloatingMenu();
      return;
    }

    const editor = findValidEditor(rawTarget);
    if (!editor) {
      hideFloatingMenu();
      return;
    }

    const shortcut = readShortcut(editor);
    if (shortcut && quickMessages.length > 0) {
      const query = shortcut.query;
      let filtered = [];
      if (query.length === 0) {
        filtered = quickMessages.slice();
      } else {
        const startsWith = quickMessages.filter(function(m) {
          return (m.shortcut || '').toLowerCase().startsWith(query);
        });
        const includes = quickMessages.filter(function(m) {
          const sc = (m.shortcut || '').toLowerCase();
          const ct = (m.content || '').toLowerCase();
          return !sc.startsWith(query) && (sc.includes(query) || ct.includes(query));
        });
        filtered = startsWith.concat(includes);
      }

      if (filtered.length > 0) {
        showFloatingMenu(editor, query, filtered);
        return;
      }
    }

    hideFloatingMenu();
  }

  function scheduleInputCheck(e) {
    if (isSuppressingMenu || isExecutingInsert) return;
    if (inputDebounceTimer) clearTimeout(inputDebounceTimer);
    const target = e.target;
    inputDebounceTimer = setTimeout(function() {
      inputDebounceTimer = null;
      processInputEvent(target);
    }, 35);
  }

  document.addEventListener('input', scheduleInputCheck, true);

  // Escuchar también keyup para garantizar detección cuando se escribe '//' en Facebook / WhatsApp
  document.addEventListener('keyup', function(e) {
    if (['ArrowDown', 'ArrowUp', 'Enter', 'Escape', 'Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) {
      return;
    }
    scheduleInputCheck(e);
  }, true);

  // Cerrar menú al hacer click fuera
  document.addEventListener('click', function(e) {
    if (floatingMenu && !floatingMenu.contains(e.target)) {
      hideFloatingMenu();
    }
  });
})();
`;

  zip.file('content.js', contentJs);

  // 3. popup.html - Complete standalone Chrome popup UI with JSON Export & Import
  const popupHtml = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <title>Mensajes Rápidos //</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      width: 375px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background: #fafafa;
      color: #18181b;
      padding: 0;
      font-size: 13px;
    }
    header {
      background: #ffffff;
      border-bottom: 1px solid #e4e4e7;
      padding: 10px 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .badge {
      background: #09090b;
      color: #fafafa;
      font-family: monospace;
      font-weight: 700;
      font-size: 12px;
      padding: 3px 6px;
      border-radius: 6px;
    }
    .title {
      font-size: 13px;
      font-weight: 700;
      line-height: 1.2;
    }
    .header-actions {
      display: flex;
      align-items: center;
      gap: 5px;
    }
    .btn-action {
      background: #f4f4f5;
      color: #18181b;
      border: 1px solid #e4e4e7;
      padding: 5px 8px;
      border-radius: 6px;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 3px;
      transition: all 0.15s ease;
    }
    .btn-action:hover {
      background: #e4e4e7;
    }
    .btn-add {
      background: #09090b;
      color: #ffffff;
      border: none;
      padding: 5px 10px;
      border-radius: 6px;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-add:hover { background: #27272a; }
    .toast-banner {
      display: none;
      background: #18181b;
      color: #fafafa;
      font-size: 11px;
      font-weight: 500;
      padding: 7px 14px;
      text-align: center;
      border-bottom: 1px solid #27272a;
    }
    .search-box {
      padding: 10px 14px 0 14px;
    }
    input.search {
      width: 100%;
      padding: 7px 10px;
      border: 1px solid #e4e4e7;
      border-radius: 6px;
      font-size: 12px;
      background: #ffffff;
      outline: none;
    }
    input.search:focus {
      border-color: #09090b;
    }
    .list {
      padding: 10px 14px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      max-height: 360px;
      overflow-y: auto;
    }
    .empty {
      text-align: center;
      padding: 26px 14px;
      color: #71717a;
      font-size: 12px;
      background: #ffffff;
      border: 1px dashed #e4e4e7;
      border-radius: 8px;
    }
    .card {
      background: #ffffff;
      border: 1px solid #e4e4e7;
      border-radius: 8px;
      padding: 9px 10px;
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .card-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .shortcut-tag {
      font-family: monospace;
      font-weight: 700;
      font-size: 12px;
      color: #09090b;
      background: #f4f4f5;
      padding: 2px 6px;
      border-radius: 4px;
    }
    .card-actions {
      display: flex;
      gap: 4px;
    }
    .btn-icon {
      border: none;
      background: transparent;
      color: #71717a;
      cursor: pointer;
      font-size: 11px;
      padding: 3px 6px;
      border-radius: 4px;
    }
    .btn-icon:hover { background: #f4f4f5; color: #09090b; }
    .btn-copy {
      background: #f4f4f5;
      font-weight: 500;
    }
    .card-text {
      color: #27272a;
      font-size: 12px;
      line-height: 1.4;
      white-space: pre-wrap;
      word-break: break-word;
    }
    /* Modal */
    .modal {
      display: none;
      position: fixed;
      inset: 0;
      background: rgba(0,0,0,0.5);
      align-items: center;
      justify-content: center;
      padding: 14px;
      z-index: 10;
    }
    .modal.active { display: flex; }
    .modal-content {
      background: #ffffff;
      width: 100%;
      border-radius: 10px;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .form-group label {
      display: block;
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      color: #52525b;
      margin-bottom: 4px;
    }
    .form-group input, .form-group textarea {
      width: 100%;
      padding: 7px 10px;
      border: 1px solid #d4d4d8;
      border-radius: 6px;
      font-size: 12px;
      font-family: inherit;
      outline: none;
    }
    .form-group input:focus, .form-group textarea:focus {
      border-color: #09090b;
    }
    .modal-actions {
      display: flex;
      justify-content: flex-end;
      gap: 6px;
      margin-top: 4px;
    }
    .btn-secondary {
      background: #f4f4f5;
      border: none;
      padding: 6px 12px;
      border-radius: 6px;
      font-size: 12px;
      cursor: pointer;
    }
    footer {
      border-top: 1px solid #e4e4e7;
      padding: 8px 14px;
      font-size: 11px;
      color: #71717a;
      background: #fafafa;
      display: flex;
      justify-content: space-between;
    }
  </style>
</head>
<body>
  <header>
    <div class="brand">
      <span class="badge">//</span>
      <span class="title">Mensajes Rápidos</span>
    </div>

    <div class="header-actions">
      <input type="file" id="file-import" accept=".json" style="display:none">
      <button id="btn-import" class="btn-action" title="Subir atajos desde archivo JSON">
        <span>↑ Subir</span>
      </button>
      <button id="btn-export" class="btn-action" title="Exportar atajos a archivo JSON">
        <span>↓ Exportar</span>
      </button>
      <button id="btn-add" class="btn-add">+ Añadir</button>
    </div>
  </header>

  <div id="toast" class="toast-banner"></div>

  <div class="search-box">
    <input type="text" id="search" class="search" placeholder="Buscar atajo o mensaje...">
  </div>

  <div id="list" class="list"></div>

  <footer>
    <span>WhatsApp Web & Facebook</span>
    <span id="counter">0 atajos</span>
  </footer>

  <!-- Modal -->
  <div id="modal" class="modal">
    <div class="modal-content">
      <h4 id="modal-title" style="font-size:13px;font-weight:700;">Nuevo mensaje</h4>
      <div class="form-group">
        <label>Atajo (sin espacios)</label>
        <div style="display:flex;align-items:center;border:1px solid #d4d4d8;border-radius:6px;padding:0 8px;background:#f9f9f9;">
          <span style="font-family:monospace;font-weight:bold;color:#71717a;">//</span>
          <input type="text" id="input-shortcut" placeholder="ej: precio" style="border:none;background:transparent;outline:none;padding:7px 4px;width:100%;font-family:monospace;">
        </div>
      </div>
      <div class="form-group">
        <label>Mensaje respuesta</label>
        <textarea id="input-content" rows="4" placeholder="Escribe el mensaje para tus clientes..."></textarea>
      </div>
      <div class="modal-actions">
        <button id="btn-cancel" class="btn-secondary">Cancelar</button>
        <button id="btn-save" class="btn-add">Guardar</button>
      </div>
    </div>
  </div>

  <script src="popup.js"></script>
</body>
</html>`;

  zip.file('popup.html', popupHtml);

  // 4. popup.js - Controller with JSON export and import
  const popupJs = `let messages = [];
let editingId = null;

const listEl = document.getElementById('list');
const searchEl = document.getElementById('search');
const modalEl = document.getElementById('modal');
const modalTitleEl = document.getElementById('modal-title');
const inputShortcut = document.getElementById('input-shortcut');
const inputContent = document.getElementById('input-content');
const btnAdd = document.getElementById('btn-add');
const btnCancel = document.getElementById('btn-cancel');
const btnSave = document.getElementById('btn-save');
const btnExport = document.getElementById('btn-export');
const btnImport = document.getElementById('btn-import');
const fileImport = document.getElementById('file-import');
const toastEl = document.getElementById('toast');
const counterEl = document.getElementById('counter');

function showToast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.style.display = 'block';
  setTimeout(function() {
    toastEl.style.display = 'none';
  }, 2800);
}

function load() {
  chrome.storage.local.get(['quick_messages'], function(res) {
    messages = res.quick_messages || [];
    render();
  });
}

function save(newMessages) {
  messages = newMessages;
  chrome.storage.local.set({ quick_messages: messages }, function() {
    render();
  });
}

function render() {
  const query = (searchEl.value || '').toLowerCase().trim();
  const filtered = messages.filter(function(m) {
    return m.shortcut.toLowerCase().includes(query) || m.content.toLowerCase().includes(query);
  });

  counterEl.textContent = messages.length + (messages.length === 1 ? ' atajo' : ' atajos');

  if (filtered.length === 0) {
    listEl.innerHTML = '<div class="empty">No hay mensajes. Pulsa <b>+ Añadir</b> o <b>↑ Subir</b> para importar tus atajos JSON.</div>';
    return;
  }

  listEl.innerHTML = '';
  filtered.forEach(function(msg) {
    const card = document.createElement('div');
    card.className = 'card';

    const top = document.createElement('div');
    top.className = 'card-top';

    const tag = document.createElement('span');
    tag.className = 'shortcut-tag';
    tag.textContent = '//' + msg.shortcut;
    top.appendChild(tag);

    const actions = document.createElement('div');
    actions.className = 'card-actions';

    const btnCopy = document.createElement('button');
    btnCopy.className = 'btn-icon btn-copy';
    btnCopy.textContent = 'Copiar';
    btnCopy.onclick = function() {
      navigator.clipboard.writeText(msg.content).then(function() {
        btnCopy.textContent = '¡Copiado!';
        setTimeout(function() { btnCopy.textContent = 'Copiar'; }, 1500);
      });
    };
    actions.appendChild(btnCopy);

    const btnEdit = document.createElement('button');
    btnEdit.className = 'btn-icon';
    btnEdit.textContent = 'Editar';
    btnEdit.onclick = function() {
      openModal(msg);
    };
    actions.appendChild(btnEdit);

    const btnDelete = document.createElement('button');
    btnDelete.className = 'btn-icon';
    btnDelete.textContent = '✕';
    btnDelete.title = 'Eliminar';
    btnDelete.onclick = function() {
      save(messages.filter(function(m) { return m.id !== msg.id; }));
    };
    actions.appendChild(btnDelete);

    top.appendChild(actions);
    card.appendChild(top);

    const text = document.createElement('div');
    text.className = 'card-text';
    text.textContent = msg.content;
    card.appendChild(text);

    listEl.appendChild(card);
  });
}

function openModal(msg) {
  if (msg) {
    editingId = msg.id;
    modalTitleEl.textContent = 'Editar mensaje';
    inputShortcut.value = msg.shortcut;
    inputContent.value = msg.content;
  } else {
    editingId = null;
    modalTitleEl.textContent = 'Nuevo mensaje';
    inputShortcut.value = '';
    inputContent.value = '';
  }
  modalEl.classList.add('active');
  inputShortcut.focus();
}

function closeModal() {
  modalEl.classList.remove('active');
  editingId = null;
}

btnAdd.onclick = function() { openModal(); };
btnCancel.onclick = closeModal;

btnSave.onclick = function() {
  const shortcut = inputShortcut.value.trim().replace(/^\\/+/, '').toLowerCase();
  const content = inputContent.value.trim();
  if (!shortcut || !content) {
    alert('Por favor completa el atajo y el mensaje.');
    return;
  }

  if (editingId) {
    const updated = messages.map(function(m) {
      if (m.id === editingId) {
        return { ...m, shortcut: shortcut, content: content, updatedAt: Date.now() };
      }
      return m;
    });
    save(updated);
  } else {
    const newMsg = {
      id: 'qm_' + Date.now(),
      shortcut: shortcut,
      content: content,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    save([newMsg, ...messages]);
  }
  closeModal();
};

// Exportar atajos a JSON
btnExport.onclick = function() {
  if (!messages || messages.length === 0) {
    alert('No tienes atajos guardados para exportar.');
    return;
  }
  const blob = new Blob([JSON.stringify(messages, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'atajos_mensajes_rapidos.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast('✓ ' + messages.length + ' atajos exportados a JSON');
};

// Subir atajos desde archivo JSON (Combinar sin duplicar)
btnImport.onclick = function() {
  fileImport.value = '';
  fileImport.click();
};

fileImport.onchange = function(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(evt) {
    try {
      const data = JSON.parse(evt.target.result);
      if (!Array.isArray(data)) {
        alert('El archivo seleccionado no contiene un formato de atajos válido.');
        return;
      }

      let added = 0;
      let updated = 0;
      const map = {};

      messages.forEach(function(m) {
        const key = (m.shortcut || '').trim().replace(/^\\/+/, '').toLowerCase();
        if (key) {
          map[key] = m;
        }
      });

      data.forEach(function(item, idx) {
        if (!item || typeof item !== 'object') return;
        const rawShortcut = item.shortcut || item.atajo || item.key || '';
        const rawContent = item.content || item.contenido || item.mensaje || item.text || '';

        const s = String(rawShortcut).trim().replace(/^\\/+/, '').toLowerCase();
        const c = String(rawContent).trim();

        if (!s || !c) return;

        if (map[s]) {
          map[s] = {
            id: map[s].id,
            shortcut: s,
            content: c,
            createdAt: map[s].createdAt || Date.now(),
            updatedAt: Date.now()
          };
          updated++;
        } else {
          map[s] = {
            id: item.id || ('qm_' + Date.now() + '_' + idx),
            shortcut: s,
            content: c,
            createdAt: item.createdAt || Date.now(),
            updatedAt: Date.now()
          };
          added++;
        }
      });

      const merged = Object.values(map).sort(function(a, b) {
        return (b.updatedAt || 0) - (a.updatedAt || 0);
      });

      save(merged);
      showToast('✓ ' + added + ' atajos nuevos añadidos, ' + updated + ' actualizados');
    } catch(err) {
      alert('Error al leer el archivo JSON: ' + err.message);
    }
  };
  reader.readAsText(file);
};

searchEl.oninput = render;

chrome.storage.local.get(['quick_messages'], function(res) {
  if (!res || !res.quick_messages || res.quick_messages.length === 0) {
    const initial = ${JSON.stringify(messages)};
    if (initial && initial.length > 0) {
      save(initial);
      return;
    }
  }
  load();
});
`;

  zip.file('popup.js', popupJs);

  // 5. Generate clean icons via Canvas (16, 48, 128)
  const sizes = [16, 48, 128];
  for (const size of sizes) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#09090b';
      const r = Math.floor(size * 0.2);
      ctx.beginPath();
      ctx.moveTo(r, 0);
      ctx.lineTo(size - r, 0);
      ctx.quadraticCurveTo(size, 0, size, r);
      ctx.lineTo(size, size - r);
      ctx.quadraticCurveTo(size, size, size - r, size);
      ctx.lineTo(r, size);
      ctx.quadraticCurveTo(0, size, 0, size - r);
      ctx.lineTo(0, r);
      ctx.quadraticCurveTo(0, 0, r, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${Math.floor(size * 0.55)}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('//', size / 2, size / 2 + (size > 16 ? 1 : 0));

      const dataUrl = canvas.toDataURL('image/png');
      const base64Data = dataUrl.replace(/^data:image\/png;base64,/, '');
      zip.file(`icons/icon${size}.png`, base64Data, { base64: true });
    }
  }

  // 6. README.txt
  const readme = `MENSAJES RÁPIDOS // — Versión ${manifest.version}

Escribe // o parte del atajo, por ejemplo //sal. Selecciona la respuesta con
un clic, Enter o Tab. Si escribes el atajo completo, también puedes pulsar
Espacio. La respuesta sustituye al atajo y conserva el resto del borrador.

PASOS PARA ACTUALIZAR EN CHROME:
1. Descarga el archivo ZIP desde la aplicación web ("Descargar Extensión .ZIP").
2. Descomprímelo reemplazando los archivos en la carpeta de tu extensión.
3. Abre Google Chrome y ve a:
   chrome://extensions
4. En la tarjeta de "Mensajes Rápidos //", haz clic en el botón de RECARGAR (⟳).
5. Ve a Facebook Messenger o WhatsApp Web y recarga la pestaña (F5).

¡LISTO!`;
  zip.file('LEEME_ACTUALIZACION.txt', readme);

  return await zip.generateAsync({ type: 'blob' });
}
