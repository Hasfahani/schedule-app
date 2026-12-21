// Fictional records. Day offsets are relative to the first launch or reset.
export const plumberExamples = [
  { name: 'Katrin Hoffmann', phone: '0176 23456781', street: 'Neusser Str. 145', area: 'Nippes',
    service: 'Verstopfung', source: 'Website', problem: 'Toilette verstopft, Wasser läuft kaum noch ab. Pümpel hat nicht geholfen.' },
  { name: 'Mehmet Yılmaz', phone: '+49 152 98765432', street: 'Kalker Hauptstr. 78', area: 'Kalk',
    service: 'Warmwasser/Boiler', source: 'WhatsApp', problem: 'Durchlauferhitzer im Bad gibt kein warmes Wasser mehr. Sicherung ist drin.' },
  { name: 'Ingrid Schäfer', phone: '0221 4471230', street: 'Dürener Str. 233', area: 'Lindenthal',
    service: 'Wartung', source: 'Telefon', problem: 'Jährliche Wartung der Gastherme. Gern vormittags, sie ist ab 9 Uhr zu Hause.' },
  { name: 'Thomas Becker', phone: '0171 5550123', street: 'Venloer Str. 412', area: 'Ehrenfeld',
    service: 'Bad & Sanitär', source: 'Telefon', problem: 'Wasser tropft unter der Spüle, Siphon vermutlich undicht.', day: 0, start: '08:00',
    done: 'Siphon und Dichtung getauscht. 1 Std. Arbeitszeit + Material.' },
  { name: 'Laura Wagner', phone: '0157 31234567', street: 'Berrenrather Str. 156', area: 'Sülz',
    service: 'Heizung', source: 'Website', problem: 'Heizung bleibt kalt, obwohl Thermostat auf 5 steht. Druck an der Therme nur 0,5 bar.', day: 0, start: '10:30' },
  { name: 'Stefan Neumann', phone: '0160 7788990', street: 'Siegburger Str. 59', area: 'Deutz',
    service: 'Rohrbruch', source: 'WhatsApp', problem: 'Feuchter Fleck an der Kellerdecke, Wasser tropft aus einer Leitung. Haupthahn ist zu.', day: 0, start: '13:00' },
  { name: 'Petra Klein', phone: '0221 3804415', street: 'Hauptstr. 88', area: 'Rodenkirchen',
    service: 'Bad & Sanitär', source: 'Telefon', problem: 'Spülkasten läuft ständig nach, nachts hört man das Wasser rauschen.', day: 0, start: '15:30' },
  { name: 'Jürgen Weber', phone: '0173 2468024', street: 'Frankfurter Str. 301', area: 'Mülheim',
    service: 'Warmwasser/Boiler', source: 'Website', problem: 'Boiler macht laute Knackgeräusche, Wasser wird nur noch lauwarm.', day: 1, start: '09:00' },
  { name: 'Anna Lehmann', phone: '0151 11223344', street: 'Aachener Str. 520', area: 'Braunsfeld',
    service: 'Bad & Sanitär', source: 'Telefon', problem: 'Wasserhahn in der Küche tropft, Dichtung vermutlich defekt.', day: 1, start: '11:30' }
];

export const fixwerkExamples = [
  { name: 'Lena Fischer', street: 'Kollwitzstraße 38', area: 'Pankow', source: 'Google Ads',
    raw_enquiry: { page_url: 'https://fixwerkserviceberlin.de/geschirrspueler', utm_source: 'google', utm_medium: 'cpc' },
    service: 'Geschirrspüler', brand: 'Miele', problem: 'Fehler F11, das Wasser steht unten in der Maschine.' },
  { name: 'David Klein', street: 'Berliner Straße 45', area: 'Teltow', source: 'WhatsApp',
    service: 'Kochfeld mit Abzug', brand: 'BORA', problem: 'Abzug startet nicht mehr.' },
  { name: 'Emine Yıldız', street: 'Hermannstraße 23', area: 'Neukölln', source: 'Telefon',
    service: 'Backofen', brand: 'Neff', problem: 'Umluft bleibt kalt.' },
  { name: 'Anna Becker', street: 'Linienstraße 82', area: 'Mitte', source: 'Website',
    service: 'Waschmaschine', brand: 'Bosch', problem: 'Pumpt nicht ab, Fehler E18 im Display.', day: 0, start: '15:00' },
  { name: 'Markus Weber', street: 'Gregor-Mendel-Straße 17', area: 'Potsdam', source: 'Telefon',
    service: 'Kochfeld mit Abzug', brand: 'BORA', problem: 'Lüfter läuft laut und zieht kaum noch Luft.', day: 0, start: '10:00' },
  { name: 'Sofia Nguyen', street: 'Grunewaldstraße 41', area: 'Tempelhof-Schöneberg', source: 'Google',
    service: 'Geschirrspüler', brand: 'Siemens', problem: 'Wasser tritt an der Tür aus.', day: 0, start: '14:00' },
  { name: 'Tobias Hoffmann', street: 'Danziger Straße 13', area: 'Pankow', source: 'Stammkunde',
    service: 'Backofen', brand: 'AEG', problem: 'Temperatur schwankt stark.', day: 0, start: '15:00' },
  { name: 'Julia Schneider', street: 'Kantstraße 18', area: 'Charlottenburg-Wilmersdorf', source: 'Telefon',
    service: 'Trockner', brand: 'Miele', problem: 'Wäsche bleibt feucht.', day: 1, start: '10:00' },
  { name: 'Daniel Martin', street: 'Warschauer Straße 67', area: 'Friedrichshain-Kreuzberg', source: 'Website',
    language: 'en', service: 'Herd/Kochfeld', brand: 'Bosch', problem: 'Rechte Kochzone defekt.', day: 1, start: '12:00' }
];
