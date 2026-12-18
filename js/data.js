import { businesses } from './businesses.js';
import { supabaseAnonKey, supabaseUrl } from './config.js';
import { localAdapter } from './data-local.js';

export function openData(params, storage) {
  const demo = !supabaseUrl || !supabaseAnonKey || params.get('demo') === '1';
  if (!demo) throw new Error('Der Livebetrieb ist noch nicht eingerichtet.');
  const requested = params.get('business');
  const businessId = Object.hasOwn(businesses, requested) ? requested : 'fixwerk';
  return { demo, businessId, business: businesses[businessId], data: localAdapter(businessId, storage) };
}
