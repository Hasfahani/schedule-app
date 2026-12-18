import { businesses } from './businesses.js';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './config.js';
import { supabaseAdapter, result } from './data-supabase.js';
import { localAdapter } from './data-local.js';

export function openData(params, storage, configured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)) {
  const demo = !configured || params.get('demo') === '1';
  if (!demo) return { demo: false };
  const requested = params.get('business');
  const businessId = Object.hasOwn(businesses, requested) ? requested : 'fixwerk';
  return { demo, businessId, business: businesses[businessId], data: localAdapter(businessId, storage) };
}

export async function openLive(client, userId) {
  const profile = await result(client.from('profiles').select('business_id').eq('user_id', userId).maybeSingle());
  const businessId = profile?.business_id;
  if (!Object.hasOwn(businesses, businessId)) throw new Error('Kein Betrieb zugeordnet. Bitte Profil prüfen.');
  return { demo: false, businessId, business: businesses[businessId], data: supabaseAdapter(client, businessId) };
}

export function subscribeJobs(client, businessId, refresh, connection) {
  const channel = client.channel('jobs-' + businessId);
  for (const event of ['INSERT', 'UPDATE']) {
    channel.on('postgres_changes', {
      event, schema: 'public', table: 'jobs', filter: 'business_id=eq.' + businessId
    }, ({ new: job }) => {
      if (job.business_id === businessId) refresh();
    });
  }
  channel.subscribe(status => {
    const ready = status === 'SUBSCRIBED';
    connection(ready);
    if (ready) refresh(); // Cover initial load and any gap during a reconnect.
  });
  return () => client.removeChannel(channel);
}
