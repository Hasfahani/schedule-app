import { openData } from './data.js';
import { today } from './lib/dates.js';
import { h, box, btn, span } from './ui.js';
import { icon } from './icons.js';
import { todayScreen } from './screens/today.js';
import { enquiries } from './screens/enquiries.js';
import { calendar } from './screens/calendar.js';
import { customers, customerPage } from './screens/customers.js';
import { detail } from './screens/job-detail.js';
import { jobForm } from './screens/new-job.js';
import { settings } from './screens/settings.js';
import { install } from './install.js';

const main = document.querySelector('main');
const nav = document.querySelector('nav');
const dialog = document.querySelector('dialog');
const notice = document.querySelector('#notice');
const pages = { today: todayScreen, enquiries, calendar, customers, settings, customer: customerPage };
const tabs = [
  ['today', 'today', 'Heute'], ['enquiries', 'inbox', 'Anfragen'],
  ['calendar', 'calendar', 'Kalender'], ['customers', 'people', 'Kunden']
];
let timer;
function notify(text) {
  clearTimeout(timer);
  (dialog.open ? dialog : document.body).append(notice);
  notice.textContent = text;
  notice.hidden = false;
  timer = setTimeout(() => { notice.hidden = true; }, 4000);
}

async function run(action, button) {
  if (button) button.disabled = true;
  try {
    await action();
  } catch (error) {
    notify(error instanceof TypeError || error instanceof DOMException
      ? 'Daten nicht verfügbar. Bitte Verbindung und Browserspeicher prüfen.' : error.message);
  } finally {
    if (button) button.disabled = false;
  }
}

function show(title, content) {
  notice.hidden = true;
  ctx.dirty = false;
  dialog.replaceChildren(box('sheet-head', h('h2', { id: 'sheet-title', tabindex: '-1' }, title),
    btn(icon('close'), close, 'plain', { 'aria-label': 'Schließen' })), content);
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  document.querySelector('#sheet-title').focus();
}

function close() {
  run(async () => {
    if (ctx.beforeClose) await ctx.beforeClose();
    else if (ctx.dirty && !confirm('Ungespeicherte Eingaben verwerfen?')) return;
    ctx.dirty = false;
    ctx.beforeClose = null;
    dialog.close();
    dialog.replaceChildren();
  });
}

dialog.oncancel = event => { event.preventDefault(); close(); };
window.addEventListener('beforeunload', event => {
  if (ctx.dirty) { event.preventDefault(); event.returnValue = true; }
});

const ctx = {
  run, notify, page: 'today', query: '', calendar: { date: today(), week: false },
  customer(id) { return ctx.customers.find(c => c.id === id); },
  showCustomer(id) { ctx.customerId = id; ctx.go('customer'); },
  detail(id, preview = false) {
    const job = ctx.jobs.find(j => j.id === id);
    show(ctx.customer(job.customer_id).name, detail(ctx, job, preview));
  },
  form(job, customer) {
    ctx.beforeClose = null;
    show(job ? 'Auftrag bearbeiten' : 'Neuer Auftrag', jobForm(ctx, job, customer));
  },
  complete(job) {
    run(async () => {
      await ctx.data.saveJob({ id: job.id, status: 'erledigt' });
      await ctx.refresh();
      notify('Als erledigt markiert.');
    });
  },
  go(page) {
    ctx.page = page;
    render();
    main.scrollTop = 0;
    main.focus({ preventScroll: true });
  },
  async refresh(page) {
    [ctx.jobs, ctx.customers, ctx.photos] = await Promise.all([
      ctx.data.listJobs(), ctx.data.listCustomers(), ctx.data.listPhotos()
    ]);
    ctx.newCount = ctx.jobs.filter(j => j.status === 'neu').length;
    if (page) ctx.go(page);
    else render();
  }
};

function render() {
  main.replaceChildren(pages[ctx.page](ctx, ctx.customerId));
  nav.replaceChildren(...tabs.map(([page, symbol, label]) => {
    const active = page === ctx.page || (page === 'customers' && ctx.page === 'customer');
    const badge = page === 'enquiries' && ctx.newCount > 0 && span('badge', ctx.newCount);
    return btn([span('symbol', icon(symbol), badge), label], () => ctx.go(page), 'tab', {
      'aria-current': active ? 'page' : null
    });
  }), btn([icon('plus'), span('add-text', 'Neuer Auftrag')], () => ctx.form(), 'solid add', { 'aria-label': 'Neuer Auftrag' }));
}

async function start() {
  Object.assign(ctx, openData(new URLSearchParams(location.search)));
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
    span('demo', 'Demo'),
    btn(icon('settings'), () => ctx.go('settings'), 'plain gear', { 'aria-label': 'Einstellungen' })));
  await ctx.refresh();
  install(ctx).catch(() => notify('Offline-Installation nicht verfügbar.'));
  let current = today();
  function checkDate() {
    if (current !== today()) {
      if (ctx.calendar.date === current) ctx.calendar.date = today();
      current = today();
      run(() => ctx.refresh());
    }
  }
  setInterval(checkDate, 60000);
  document.addEventListener('visibilitychange', checkDate);
}
start().catch(error => {
  main.replaceChildren(box('stack narrow', error instanceof DOMException
    ? 'Bitte den Browserspeicher freigeben, um die Demo zu starten.' : 'Laden fehlgeschlagen. ' + error.message,
    btn('Erneut versuchen', () => location.reload())));
});
