// Preload for the built-in lyrics browser: adds one floating button that sends the page
// (or the text the operator selected) to Deepam. Nothing else from Deepam is exposed to web pages.
const { ipcRenderer } = require('electron');

function addButton() {
  if (window.top !== window || document.getElementById('__deepam_use')) return;
  const host = document.createElement('div');
  host.id = '__deepam_use';
  Object.assign(host.style, { position: 'fixed', right: '18px', bottom: '18px', zIndex: '2147483647' });
  const root = host.attachShadow({ mode: 'open' });
  const b = document.createElement('button');
  b.textContent = '✓ Use these lyrics in Deepam';
  b.title = 'Select the lyrics first to take only that part, or just press to take the whole page';
  Object.assign(b.style, { font: '600 14px system-ui, sans-serif', padding: '11px 18px', borderRadius: '999px', border: '1px solid rgba(255,255,255,.25)', background: 'rgba(30,26,46,.82)', color: '#ffd27a', cursor: 'pointer', boxShadow: '0 8px 28px rgba(0,0,0,.35)', backdropFilter: 'blur(14px)' });
  b.addEventListener('mousedown', (e) => e.preventDefault()); // keep the selection
  b.addEventListener('click', () => {
    const selection = String(window.getSelection() || '');
    ipcRenderer.send('web:use', { url: location.href, title: document.title, selection, html: document.documentElement.outerHTML });
    b.textContent = '✓ Sent to Deepam';
    setTimeout(() => { b.textContent = '✓ Use these lyrics in Deepam'; }, 2500);
  });
  root.append(b);
  document.documentElement.append(host);
}
window.addEventListener('DOMContentLoaded', addButton);
