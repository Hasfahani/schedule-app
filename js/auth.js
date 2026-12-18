import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
import { h, box, btn } from './ui.js';
import { icon } from './icons.js';
import { networkFailure, syncNetwork } from './network.js';
import { ConnectionError } from './data-supabase.js';

async function loadClient() {
  // Load only in live mode, and verify the exact bytes before execution.
  const script = h('script', {
    src: 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/dist/umd/supabase.js',
    integrity: 'sha384-FwcSWLQVADltHPNUvAcFYVAWQOxfo21+ooyn1d4/w2k41CctUzs4Fn9o3nO11RE7',
    crossorigin: 'anonymous'
  });
  await new Promise((resolve, reject) => {
    script.onload = resolve;
    script.onerror = () => reject(new ConnectionError());
    document.head.append(script);
  });
  return window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' }
  });
}

function accountForm(main, auth, mode, initialEmail = '', message = '') {
  return new Promise(resolve => {
    const reset = mode === 'reset';
    const forgot = mode === 'forgot';
    const title = reset ? 'Neues Passwort' : forgot ? 'Passwort vergessen' : 'Anmelden';
    const email = h('input', { type: 'email', autocomplete: 'email', name: 'email', required: true, value: initialEmail });
    const password = h('input', { type: 'password', required: true, name: 'password',
      autocomplete: reset ? 'new-password' : 'current-password', minlength: reset ? 8 : null });
    const submit = h('button', { type: 'submit', class: 'solid', 'data-write': true },
      reset ? 'Passwort speichern' : forgot ? 'Link senden' : 'Anmelden');
    const status = h('p', { class: 'warning', role: 'status' }, message);
    const change = btn(forgot ? 'Zurück zur Anmeldung' : 'Passwort vergessen', () =>
      resolve(accountForm(main, auth, forgot ? 'login' : 'forgot', email.value)), 'plain');
    const form = h('form', { class: 'stack card account' },
      box('inline', icon('calendar'), h('h1', {}, 'Planer')), h('h2', {}, title),
      !reset && h('label', {}, 'E-Mail', email),
      !forgot && h('label', {}, reset ? 'Neues Passwort (mind. 8 Zeichen)' : 'Passwort', password),
      status, submit, !reset && change);
    form.onsubmit = async event => {
      event.preventDefault();
      if (submit.disabled) return;
      submit.disabled = change.disabled = true;
      submit.setAttribute('aria-busy', 'true');
      status.textContent = '';
      try {
        const address = email.value.trim();
        const { data, error } = forgot
          ? await auth.resetPasswordForEmail(address, { redirectTo: new URL('./', location.href).href })
          : reset ? await auth.updateUser({ password: password.value })
            : await auth.signInWithPassword({ email: address, password: password.value });
        if (error) {
          if (!error.status || error.status >= 500) throw new ConnectionError();
          status.textContent = error.status === 429 ? 'Bitte kurz warten und erneut versuchen.' :
            reset ? 'Passwort nicht geändert. Bitte ein anderes Passwort oder einen neuen Link verwenden.' :
            forgot ? 'Link konnte nicht gesendet werden. Bitte E-Mail prüfen.' : 'Bitte E-Mail und Passwort prüfen.';
          return;
        }
        networkFailure(false);
        if (forgot) {
          resolve(accountForm(main, auth, 'login', address, 'Bitte den Link in der E-Mail öffnen.'));
        } else {
          sessionStorage.removeItem('planer:recovery');
          resolve(data.user);
        }
      } catch {
        networkFailure();
      } finally {
        submit.removeAttribute('aria-busy');
        submit.disabled = change.disabled = false;
        syncNetwork();
      }
    };
    main.replaceChildren(form);
    syncNetwork();
  });
}

export async function authenticate(main) {
  document.title = 'Planer';
  window.addEventListener('hashchange', () => {
    if (new URLSearchParams(location.hash.slice(1)).get('type') === 'recovery') location.reload();
  });
  const fragment = new URLSearchParams(location.hash.slice(1));
  const recovery = fragment.get('type') === 'recovery';
  const client = await loadClient();
  const { auth } = client;
  const { data, error } = await auth.getSession();
  if (error) throw new ConnectionError();
  const invalid = fragment.has('error') || (recovery && !data.session);
  if (invalid) history.replaceState(null, '', location.pathname);
  if (recovery && data.session) sessionStorage.setItem('planer:recovery', '1');
  let user = data.session?.user;
  if (!user || invalid) {
    user = await accountForm(main, auth, 'login', '', invalid ? 'Link abgelaufen. Bitte einen neuen Link anfordern.' : '');
  } else if (sessionStorage.getItem('planer:recovery')) {
    user = await accountForm(main, auth, 'reset');
  }

  let signingOut = false;
  auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT' || (session && session.user.id !== user.id)) {
      // Clear any open sheet and business information, including in other tabs.
      document.body.replaceChildren();
      if (!signingOut) location.replace('./');
    }
  });
  const logout = async () => {
    // The SDK clears its local session before revoking the refresh token.
    // Navigating on SIGNED_OUT would cancel that second request.
    signingOut = true;
    try {
      await auth.signOut({ scope: 'local' });
    } finally {
      location.replace('./');
    }
  };
  return { client, user, logout };
}
