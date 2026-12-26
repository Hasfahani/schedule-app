import { fixwerkExamples, plumberExamples } from './examples.js';
import { berlinAreas, berlinDistricts } from './areas-berlin.js';

const electric = 'Nur Elektrogeräte, keine Gasgeräte';
const hours = (start, end) => Array.from({ length: 7 }, () => [start, end]);

const fixwerk = {
  name: 'Fixwerk Haushaltsgeräte Service Berlin',
  shortName: 'Fixwerk',
  city: 'Berlin',
  website: 'fixwerkserviceberlin.de',
  phone: '0178 6202365',
  reviewLink: 'https://g.page/r/CfmgUHl26DtgEAE/review',
  theme: '#a33f1d',
  logo: 'washer',
  language: 'de',
  serviceLabel: 'Gerät',
  // words: what customers write for a service, so a pasted WhatsApp message picks it.
  services: [
    { name: 'Waschmaschine', en: 'Washing machine', words: ['waschmaschine', 'washing machine', 'washer', 'waschtrockner'] },
    { name: 'Geschirrspüler', en: 'Dishwasher', words: ['geschirrspüler', 'spülmaschine', 'spüli', 'dishwasher'] },
    { name: 'Backofen', en: 'Oven', hint: electric, words: ['backofen', 'ofen', 'oven'] },
    { name: 'Herd/Kochfeld', en: 'Cooker/hob', hint: electric, words: ['herd', 'kochfeld', 'ceranfeld', 'induktion', 'cooker', 'stove', 'hob'] },
    { name: 'Trockner', en: 'Dryer', words: ['trockner', 'dryer'] },
    { name: 'Dunstabzugshaube', en: 'Extractor hood', words: ['dunstabzug', 'abzugshaube', 'extractor hood', 'cooker hood'] },
    { name: 'Kochfeld mit Abzug', detail: 'BORA/Miele', en: 'Hob with integrated extractor', highValue: true,
      words: ['kochfeld mit abzug', 'kochfeldabzug', 'muldenlüfter', 'bora'] }
  ],
  brands: ['Miele', 'Bosch', 'Siemens', 'AEG', 'Neff', 'Bauknecht', 'BORA', 'Samsung', 'LG', 'Beko', 'Gorenje', 'Sonstige'],
  areas: [
    { name: 'Berlin', fee: 9.99, places: ['Mitte', 'Friedrichshain-Kreuzberg', 'Pankow',
      'Charlottenburg-Wilmersdorf', 'Spandau', 'Steglitz-Zehlendorf', 'Tempelhof-Schöneberg',
      'Neukölln', 'Treptow-Köpenick', 'Marzahn-Hellersdorf', 'Lichtenberg', 'Reinickendorf'] },
    { name: 'Umland', fee: 28.99, places: ['Potsdam', 'Teltow', 'Kleinmachnow', 'Falkensee',
      'Bernau', 'Schönefeld', 'Königs Wusterhausen', 'Hennigsdorf', 'Oranienburg', 'Sonstiges Umland'] }
  ],
  // Ortsteil shown after the postcode, e.g. "13351 Berlin (Wedding)".
  areasByZip: berlinAreas,
  districts: berlinDistricts,
  hours: { ...hours('08:00', '20:00'), 0: null },
  // The technician's own windows. They may overlap, and each takes any number of jobs
  // (capacity null). length is the default for an own time he types in.
  slots: {
    windows: [['10:00', '12:00'], ['11:00', '14:00'], ['12:00', '15:00'], ['14:00', '16:00'],
      ['15:00', '18:00'], ['16:00', '18:00'], ['17:00', '19:00']],
    length: 120, capacity: null, exact: false
  },
  sources: ['Website', 'Telefon', 'WhatsApp', 'Google', 'Google Ads', 'Stammkunde', 'Empfehlung', 'Sonstiges'],
  flags: { partnerJobs: true, compact: false },
  examples: fixwerkExamples,
  templates: {
    de: {
      confirmation: 'Guten Tag {name}, hier ist Fixwerk Haushaltsgeräte Service Berlin. Ihr Termin für das Gerät „{service}“ ist am {weekday}, {date}, zwischen {slot_start} und {slot_end} Uhr. Anfahrt und Diagnose: {fee} €. Bei Fragen erreichen Sie uns unter {phone}. Viele Grüße, Ihr Fixwerk-Team',
      reminder: 'Guten Tag {name}, wir erinnern Sie an Ihren Termin morgen, {weekday}, {date}, zwischen {slot_start} und {slot_end} Uhr. Sollte Ihnen etwas dazwischenkommen, geben Sie uns bitte kurz Bescheid. Viele Grüße, Ihr Fixwerk-Team',
      onTheWay: 'Guten Tag {name}, ich bin jetzt auf dem Weg zu Ihnen. Bis gleich und viele Grüße von Fixwerk!',
      review: 'Guten Tag {name}, vielen Dank für Ihren Auftrag. Wir freuen uns, wenn Sie Ihre Erfahrung bei Google teilen: {review_link} Viele Grüße, Ihr Fixwerk-Team'
    },
    en: {
      confirmation: 'Hello {name}, this is Fixwerk Haushaltsgeräte Service Berlin. Your appointment for {service} is on {weekday}, {date}, between {slot_start} and {slot_end}. Travel and diagnosis: €{fee}. For questions, please call {phone}. Best regards, the Fixwerk team',
      reminder: 'Hello {name}, a quick reminder of your appointment tomorrow, {weekday}, {date}, between {slot_start} and {slot_end}. Please let us know if anything changes. Best regards, the Fixwerk team',
      onTheWay: 'Hello {name}, I am on my way to you now. See you soon! Best regards, Fixwerk',
      review: 'Hello {name}, thank you for choosing Fixwerk. We would appreciate your feedback on Google: {review_link} Best regards, the Fixwerk team'
    }
  }
};

const plumber = {
  name: 'Binfet Rohrreinigung',
  shortName: 'Binfet',
  city: 'Köln',
  website: '',
  phone: '0221 9876543',
  reviewLink: 'https://example.com/binfet-bewertung',
  theme: '#0f4c81',
  logo: 'drop',
  language: 'de',
  serviceLabel: 'Leistung',
  services: [
    { name: 'Rohrbruch', en: 'Burst pipe' },
    { name: 'Verstopfung', en: 'Blockage', words: ['verstopf', 'abfluss', 'läuft nicht ab'] },
    { name: 'Heizung', en: 'Heating', words: ['heizung', 'therme', 'heizkörper'] },
    { name: 'Warmwasser/Boiler', en: 'Hot water/Boiler', words: ['warmwasser', 'boiler', 'durchlauferhitzer'] },
    { name: 'Bad & Sanitär', en: 'Bathroom & sanitary' },
    { name: 'Wartung', en: 'Maintenance' },
    { name: 'Notdienst', en: 'Emergency' }
  ],
  brands: [],
  areas: [{ name: 'Köln', fee: null, places: ['Altstadt', 'Ehrenfeld', 'Nippes', 'Lindenthal', 'Sülz',
    'Braunsfeld', 'Deutz', 'Kalk', 'Mülheim', 'Rodenkirchen', 'Bayenthal', 'Porz'] }],
  hours: hours('08:00', '17:00'),
  slots: { length: 30, capacity: 1, exact: true },
  sources: ['Website', 'Telefon', 'WhatsApp'],
  flags: { partnerJobs: false, compact: true },
  examples: plumberExamples,
  templates: {
    de: {
      confirmation: 'Guten Tag {name},\n\nvielen Dank für Ihre Anfrage. Hiermit bestätigen wir Ihren Termin:\n\n📅 {weekday}, {date}, {slot_start} Uhr\n🔧 {service}\n\nFalls etwas dazwischenkommt, geben Sie uns bitte kurz Bescheid.\n\nViele Grüße\nBinfet Rohrreinigung',
      reminder: 'Guten Tag {name},\n\nkurze Erinnerung an Ihren Termin morgen:\n\n📅 {weekday}, {date}, {slot_start} Uhr\n🔧 {service}\n\nPasst der Termin noch? Eine kurze Antwort genügt.\n\nViele Grüße\nBinfet Rohrreinigung',
      onTheWay: 'Guten Tag {name}, ich bin jetzt auf dem Weg zu Ihnen. Bis gleich!\n\nViele Grüße\nBinfet Rohrreinigung',
      review: 'Guten Tag {name}, vielen Dank für Ihren Auftrag. Wir freuen uns über Ihre Bewertung bei Google: {review_link}\n\nViele Grüße\nBinfet Rohrreinigung'
    },
    en: {
      confirmation: 'Hello {name},\n\nthank you for your enquiry. We are happy to confirm your appointment:\n\n📅 {weekday}, {date}, {slot_start}\n🔧 {service}\n\nIf anything changes, please let us know.\n\nKind regards\nBinfet Rohrreinigung',
      reminder: 'Hello {name},\n\na quick reminder of your appointment tomorrow:\n\n📅 {weekday}, {date}, {slot_start}\n🔧 {service}\n\nDoes the time still suit you? A short reply is enough.\n\nKind regards\nBinfet Rohrreinigung',
      onTheWay: 'Hello {name}, I am on my way to you now. See you soon!\n\nKind regards\nBinfet Rohrreinigung',
      review: 'Hello {name}, thank you for choosing us. We would appreciate your review on Google: {review_link}\n\nKind regards\nBinfet Rohrreinigung'
    }
  }
};

export const businesses = { fixwerk, plumber };

export function areaFee(business, area) {
  return business.areas.find(group => group.places.includes(area))?.fee ?? null;
}
