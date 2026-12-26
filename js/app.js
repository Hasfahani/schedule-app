import { openData, openLive, subscribeJobs } from './data.js';
import { authenticate } from './auth.js';
import { ConnectionError } from './data-supabase.js';
import { monitorConnection, networkFailure, realtimeConnection, syncNetwork } from './network.js';
import { today, berlinTime } from './lib/dates.js';
import { h, box, btn, span, statuses, gallery } from './ui.js';
import { icon } from './icons.js';
import { todayScreen } from './screens/today.js';
import { enquiries } from './screens/enquiries.js';
import { customers, customerPage } from './screens/customers.js';
import { detail } from './screens/job-detail.js';
import { jobForm } from './screens/new-job.js';
import { settings } from './screens/settings.js';
import { install } from './install.js';

const main = document.querySelector('main');
const nav = document.querySelector('nav');
const dialog = document.querySelector('dialog');
const notice = document.querySelector('#notice');
const pages = { today: todayScreen, enquiries, customers, settings, customer: customerPage };
// Two tabs and a big „Neu“. Other days are on Heute, customers behind the magnifier at the top.
const tabs = [['today', 'today', 'Heute'], ['enquiries', 'inbox', 'Anfragen']];
let timer;
function notify(text, undo) {
  clearTimeout(timer);
  const sheet = dialog.querySelector('.detail .sheet-content');
  if (undo && sheet) sheet.prepend(notice);
  else (dialog.open ? dialog : document.body).append(notice);
  notice.replaceChildren(span('', text));
  if (undo) notice.append(btn([icon('undo'), 'Rückgängig'], () => {
    notice.hidden = true;
    run(async () => {
      if (ctx.beforeClose) await ctx.beforeClose();
      await undo();
    });
  }, 'plain', { 'data-write': true }));
  syncNetwork();
  notice.hidden = false;
  timer = setTimeout(() => { notice.hidden = true; }, undo ? 7000 : 4000);
}

function ask(text, action) {
  return new Promise(resolve => {
    const prompt = h('dialog', { class: 'prompt', 'aria-label': text },
      h('p', {}, text), box('pair',
        btn('Zurück', () => prompt.close()), btn(action, () => prompt.close('yes'), 'solid')));
    prompt.onclose = () => {
      prompt.remove();
      resolve(prompt.returnValue === 'yes');
    };
    document.body.append(prompt);
    prompt.showModal();
  });
}

async function run(action, button) {
  if (button) {
    button.setAttribute('aria-busy', 'true');
    button.disabled = true;
  }
  try {
    await action();
  } catch (error) {
    if (error instanceof ConnectionError) return networkFailure();
    notify(error instanceof TypeError || error instanceof DOMException
      ? 'Daten nicht verfügbar. Bitte Verbindung und Browserspeicher prüfen.' : error.message);
  } finally {
    if (button) {
      button.removeAttribute('aria-busy');
      button.disabled = false;
    }
    syncNetwork();
  }
}

function show(title, content) {
  notice.hidden = true;
  ctx.dirty = false;
  const footer = content.querySelector('.footer');
  const body = box('sheet-content stack', [...content.children].filter(child => child !== footer));
  content.replaceChildren(body, footer);
  dialog.replaceChildren(box('sheet-head', h('h2', { id: 'sheet-title', tabindex: '-1' }, title),
    btn(icon('close'), close, 'plain', { 'aria-label': 'Schließen' })), content);
  if (!dialog.open) dialog.showModal();
  syncNetwork();
  dialog.scrollTop = 0;
  document.querySelector('#sheet-title').focus();
}

function close() {
  run(async () => {
    if (ctx.beforeClose) await ctx.beforeClose();
    else if (ctx.dirty && !await ask('Ungespeicherte Eingaben verwerfen?', 'Verwerfen')) return;
    ctx.dirty = false;
    ctx.beforeClose = null;
    ctx.detailId = null;
    if (dialog.contains(notice)) document.body.append(notice);
    dialog.close();
    dialog.replaceChildren();
  });
}

dialog.oncancel = event => { event.preventDefault(); close(); };
window.addEventListener('beforeunload', event => {
  if (ctx.dirty) { event.preventDefault(); event.returnValue = true; }
});

const ctx = {
  run, notify, ask, page: 'today', query: '', day: today(),
  customer(id) { return ctx.customers.find(c => c.id === id); },
  showCustomer(id) { ctx.customerId = id; ctx.go('customer'); },
  detail(id, preview = false) {
    ctx.detailId = id;
    ctx.preview = preview;
    const job = ctx.jobs.find(j => j.id === id);
    show(ctx.customer(job.customer_id).name, detail(ctx, job, preview));
  },
  form(job, customer) {
    ctx.beforeClose = null;
    ctx.detailId = null;
    show(job?.id ? 'Auftrag bearbeiten' : 'Neuer Auftrag', jobForm(ctx, job, customer));
  },
  changeStatus(job, changes) {
    return run(async () => {
      const updated = await ctx.data.saveJob({ id: job.id, ...changes });
      await ctx.refresh();
      if (ctx.detailId === job.id) ctx.detail(job.id, updated.status === 'geplant');
      ctx.offerUndo(job, updated);
    });
  },
  offerUndo(before, after) {
    const { id, status, appointment_date, slot_start, slot_end } = before;
    const label = after.status === 'geplant' ? 'Termin gespeichert' :
      after.status === 'erledigt' ? 'Als erledigt markiert' : statuses[after.status];
    notify(label, async () => {
      const current = await ctx.data.getJob(id);
      if (current.status !== after.status || current.appointment_date !== after.appointment_date ||
          current.slot_start !== after.slot_start || current.slot_end !== after.slot_end) {
        throw new Error('Der Auftrag wurde inzwischen geändert.');
      }
      await ctx.data.saveJob({ id, status, appointment_date, slot_start, slot_end });
      await ctx.refresh();
      if (ctx.detailId === id) ctx.detail(id);
    });
  },
  go(page) {
    notice.hidden = true;
    ctx.page = page;
    render();
    main.scrollTop = 0;
    main.focus({ preventScroll: true });
  },
  refresh(page) {
    // Serialize foreground, write and Realtime refreshes so old responses cannot win.
    const next = refreshQueue.then(() => reload(page));
    refreshQueue = next.catch(() => {});
    return next;
  }
};

let refreshQueue = Promise.resolve();
async function reload(page) {
  const before = ctx.jobs;
  const jobs = await ctx.data.listJobs();
  // Read customers after jobs so a concurrently inserted job always has a name.
  const [customers, photos] = await Promise.all([ctx.data.listCustomers(), ctx.data.listPhotos()]);
  Object.assign(ctx, { jobs, customers, photos, newCount: jobs.filter(j => j.status === 'neu').length });
  networkFailure(false);
  if (page) ctx.go(page);
  else render();
  if (ctx.demo || !before) return;
  const existing = new Map(before.map(job => [job.id, job]));
  // Updating the lists must never replace a draft, slot choice or unsaved notes.
  const active = jobs.find(job => job.id === ctx.detailId);
  if (active && !ctx.dirty && !dialog.querySelector('textarea:focus') && active.updated_at !== existing.get(active.id)?.updated_at) {
    ctx.detail(active.id, ctx.preview && active.status === 'geplant');
  } else if (active) {
    dialog.querySelector('.photos')?.replaceWith(gallery(ctx, active.id));
  }
  const enquiry = jobs.find(job => job.status === 'neu' && (job.enquiry_phone || job.enquiry_email) && !existing.has(job.id));
  if (enquiry) notify('Neue Anfrage: ' + ctx.customer(enquiry.customer_id).name);
}

function render() {
  const search = main.querySelector('input[type=search]:focus');
  const caret = search?.selectionStart;
  main.replaceChildren(pages[ctx.page](ctx, ctx.customerId));
  if (search) {
    const field = main.querySelector('input[type=search]');
    field?.focus({ preventScroll: true });
    field?.setSelectionRange(caret, caret);
  }
  nav.replaceChildren(...tabs.map(([page, symbol, label]) => {
    const badge = page === 'enquiries' && ctx.newCount > 0 && span('badge', ctx.newCount);
    return btn([span('symbol', icon(symbol), badge), label], () => {
      // „Heute“ always opens today, also after browsing other days.
      if (page === 'today') ctx.day = today();
      ctx.go(page);
    }, 'tab', { 'aria-current': page === ctx.page ? 'page' : null });
  }), btn([icon('plus'), 'Neu'], () => ctx.form(), 'solid add', { 'aria-label': 'Neue Anfrage' }));
  syncNetwork();
}

async function start() {
  Object.assign(ctx, openData(new URLSearchParams(location.search)));
  let client;
  if (!ctx.demo) {
    monitorConnection(() => {
      if (ctx.jobs) run(() => ctx.refresh());
      else if (main.querySelector('.account')) networkFailure(false);
      else if (main.querySelector('.retry')) location.reload();
    });
    const auth = await authenticate(main);
    client = auth.client;
    ctx.logout = auth.logout;
    main.replaceChildren(box('skeleton', box(''), box(''), box('')));
    Object.assign(ctx, await openLive(client, auth.user.id));
  }
  const b = ctx.business;
  document.title = b.name + ' · Terminplaner';
  document.documentElement.lang = b.language;
  document.documentElement.style.setProperty('--brand', b.theme);
  document.body.classList.toggle('compact', b.flags.compact);
  document.querySelector('meta[name=theme-color]').content = b.theme;
  document.querySelector('#bar').append(box('top',
    span('logo', icon(b.logo)),
    box('identity', h('strong', {}, b.flags.compact ? b.name : b.shortName),
      span('subtitle', b.flags.compact ? 'Terminplaner' : b.name.slice(b.shortName.length).trim())),
    ctx.demo && span('demo', 'Demo'),
    btn(icon('search'), () => ctx.go('customers'), 'plain gear', { 'aria-label': 'Kunden suchen' }),
    btn(icon('settings'), () => ctx.go('settings'), 'plain gear', { 'aria-label': 'Einstellungen' })));
  await ctx.refresh();
  if (client) {
    const refresh = () => run(() => ctx.refresh());
    const unsubscribe = subscribeJobs(client, ctx.businessId, refresh, realtimeConnection);
    window.addEventListener('pagehide', event => { if (!event.persisted) unsubscribe(); });
    // Renew short-lived photo links while the app stays open.
    setInterval(() => {
      if (!document.hidden && navigator.onLine && ctx.photos.length) refresh();
    }, 840000);
  }
  install(ctx).catch(() => notify('Offline-Installation nicht verfügbar.'));
  let current = today();
  let minute = berlinTime();
  function checkDate() {
    if (current !== today()) {
      if (ctx.day === current) ctx.day = today();
      current = today();
      run(() => ctx.refresh());
    } else if (minute !== berlinTime() && ['today', 'enquiries'].includes(ctx.page) && !dialog.open) {
      minute = berlinTime();
      main.replaceChildren(pages[ctx.page](ctx));
      syncNetwork();
    }
  }
  setInterval(checkDate, 60000);
  // A new version took over: load it as soon as nothing is open or being typed.
  let updated = false;
  if (navigator.serviceWorker?.controller) {
    navigator.serviceWorker.addEventListener('controllerchange', () => { updated = true; applyUpdate(); });
  }
  function applyUpdate() {
    if (!updated || ctx.dirty || dialog.open || document.activeElement?.matches('input, textarea')) return false;
    location.reload();
    return true;
  }
  setInterval(applyUpdate, 5000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (applyUpdate()) return;
    // An app left open for days also looks for a new version.
    navigator.serviceWorker?.getRegistration().then(found => found?.update()).catch(() => {});
    if (!ctx.demo && current === today()) run(() => ctx.refresh());
    else checkDate();
  });
}
start().catch(error => {
  if (error instanceof ConnectionError) networkFailure();
  main.replaceChildren(box('stack narrow retry', !ctx.demo
    ? (error.message?.startsWith('Kein Betrieb') ? error.message : 'Laden fehlgeschlagen. Bitte Verbindung und Anmeldung prüfen.')
    : error instanceof DOMException
    ? 'Bitte den Browserspeicher freigeben, um die Demo zu starten.' : 'Laden fehlgeschlagen. ' + error.message,
    btn('Erneut versuchen', () => location.reload()),
    ctx.logout && btn('Abmelden', () => run(ctx.logout), 'plain')));
});
