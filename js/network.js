import { h, btn } from './ui.js';

let enabled = false;
let failed = false;
let realtimeDown = false;
let retry;
const banner = h('div', { class: 'connection', role: 'status' });

export function syncNetwork() {
  if (!enabled) return;
  const offline = !navigator.onLine;
  const message = offline ? 'Offline · Speichern erst wieder mit Internet möglich.' :
    failed ? 'Keine Verbindung zum Server.' :
    realtimeDown ? 'Live-Updates unterbrochen.' : '';
  if (message) {
    banner.replaceChildren(message);
    if (!offline && retry) banner.append(btn('Aktualisieren', retry, 'plain'));
    const dialog = document.querySelector('dialog[open] .sheet-head');
    if (dialog) dialog.after(banner);
    else document.querySelector('#bar').after(banner);
  } else banner.remove();

  for (const control of document.querySelectorAll('[data-write]')) {
    if (control.tagName === 'A') control.setAttribute('aria-disabled', String(offline));
    else control.disabled = offline || control.hasAttribute('aria-busy');
  }
}

export function networkFailure(value = true) {
  failed = value;
  syncNetwork();
}

export function realtimeConnection(ready) {
  realtimeDown = !ready;
  syncNetwork();
}

export function monitorConnection(onRetry) {
  enabled = true;
  retry = onRetry;
  window.addEventListener('offline', syncNetwork);
  window.addEventListener('online', () => {
    networkFailure(false);
    retry();
  });
  document.addEventListener('click', event => {
    if (!navigator.onLine && event.target.closest('[data-write]')) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
  syncNetwork();
}
