// npm test requiere Google Chrome instalado. Usa un perfil temporal sin cuentas.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { build } from 'esbuild';
import JSZip from 'jszip';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const saludo = '¡Hola! 🌞';
const varias = 'Uno\nDos\n\nTres/';
const messages = [
  { id: '1', shortcut: 'saludo', content: saludo },
  { id: '2', shortcut: 'varias', content: varias },
];
let browser, server, contentScript, lexical;

before(async () => {
  server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
  browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage();
  await page.goto(server.resolvedUrls.local[0]);
  await page.getByRole('button', { name: 'Descargar extensión ZIP' }).click();
  const download = page.waitForEvent('download');
  await page.locator('#btn-download-zip').click();
  const zip = await JSZip.loadAsync(await readFile(await (await download).path()));
  contentScript = await zip.file('content.js').async('string');
  await page.close();

  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(),
      contents: `
        import { createEditor, $getRoot } from 'lexical';
        import { registerPlainText } from '@lexical/plain-text';
        const editor = createEditor({ onError(error) { throw error; } });
        registerPlainText(editor);
        editor.setRootElement(document.querySelector('#chat'));
        window.readDraft = () => editor.getEditorState().read(() => $getRoot().getTextContent());
      `,
    },
    bundle: true,
    write: false,
  });
  lexical = bundle.outputFiles[0].text;
});

after(async () => {
  await browser?.close();
  await server?.close();
});

const cases = [
  ['lexical', '//sa', 'Enter', saludo],
  ['lexical', '//', 'click', saludo],
  ['lexical', 'Hola //saludo', 'Space', 'Hola ' + saludo + ' '],
  ['lexical', '//var', 'Tab', varias],
  ['lexical', '//saludo', 'Enter inmediato', saludo],
  ['rich', '//sa', 'click', saludo],
  ['rich', '//', 'Tab', saludo],
  ['rich', 'Mi URL https://abc.co/ //sa', 'Enter', 'Mi URL https://abc.co/ ' + saludo],
  ['rich', '//va', 'Enter', varias],
  ['rich', '<span>https://abc.co/a</span> <b>/</b><i>/sa</i>| después/', 'click', 'https://abc.co/a ' + saludo + ' después/'],
  ['rich', '<p>Inicio</p><p>//sa|</p>', 'Enter', 'Inicio\n\n' + saludo],
  ['rich', 'Inicio<br>//sa|', 'Enter', 'Inicio\n' + saludo],
  ['rich', 'Texto /\u200B/s\u200Ba\u200B| listo', 'Enter', 'Texto ' + saludo + ' listo'],
  ['textarea', '//sA', 'Enter', saludo],
  ['input', '//saludo', 'Space', saludo + ' '],
  ['textarea', 'Hola //sa| /otro', 'Tab', 'Hola ' + saludo + ' /otro'],
  ['textarea', 'https://abc.co/ //sa', 'click', 'https://abc.co/ ' + saludo],
  ['rich', '/saludo', 'Space', saludo + ' '],
  ['rich', '//sa ', 'Enter', saludo],
];

// El símbolo | marca la posición inicial del cursor en borradores ya escritos.
function setDraft(chat, draft) {
  const pos = draft.indexOf('|');
  if (chat.isContentEditable) {
    chat.innerHTML = draft.replace('|', '<em id="cursor"></em>');
    const marker = chat.querySelector('#cursor');
    getSelection().collapse(marker.parentNode, [...marker.parentNode.childNodes].indexOf(marker));
    marker.remove();
  } else {
    chat.value = draft.replace('|', '');
    chat.setSelectionRange(pos, pos);
  }
  chat.dispatchEvent(new Event('input', { bubbles: true }));
}

for (const [type, draft, key, expected] of cases) {
  test([type, draft, key].join(' '), async (t) => {
    const page = await browser.newPage();
    t.after(() => page.close());
    page.setDefaultTimeout(3000);
    const plain = type === 'input' || type === 'textarea';
    await page.setContent(plain ? '<' + type + ' id="chat">' :
      '<div id="chat" contenteditable="true" style="white-space:pre-wrap"></div>');
    if (type === 'lexical') await page.addScriptTag({ content: lexical });
    await page.evaluate((quick_messages) => {
      window.chrome.storage = { local: { get(keys, callback) { callback({ quick_messages }); } } };
    }, messages);
    await page.addScriptTag({ content: contentScript });
    const chat = page.locator('#chat');
    await chat.click();
    if (draft.includes('|')) await chat.evaluate(setDraft, draft);
    else await page.keyboard.type(draft);

    const option = page.locator('#qm-items-list .qm-preview').first();
    if (key !== 'Space' && key !== 'Enter inmediato') await option.waitFor();
    if (key === 'click') await option.click();
    else await page.keyboard.press(key === 'Enter inmediato' ? 'Enter' : key);

    // Esperar a que el editor procese los cambios y vuelva a pintar el borrador.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const text = plain ? await chat.inputValue() : await chat.innerText();
    assert.equal(text.replace(/\u00a0/g, ' '), expected);
    if (type === 'lexical') assert.equal(await page.evaluate(() => window.readDraft()), expected);
  });
}

test('El simulador conserva los enlaces y las barras del borrador', async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.goto(server.resolvedUrls.local[0]);
  await page.evaluate(items => localStorage.setItem('quick_messages_items_v1', JSON.stringify(items)), messages);
  await page.reload();
  const chat = page.locator('#textarea-simulator');
  await chat.fill('https://abc.co/ //sa');
  await page.locator('#suggestion-1').click();
  assert.equal(await chat.inputValue(), 'https://abc.co/ ' + saludo + ' ');
});
