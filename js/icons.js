// Original inline icons on a 24 × 24 grid.
const paths = {
  search: 'M10 3a7 7 0 1 0 .01 0M15 15l6 6',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  bell: 'M5 10a7 7 0 0 1 14 0q0 5 2 7H3q2-2 2-7M10 20q2 2 4 0',
  part: 'm3 7 9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
  undo: 'M8 5 3 10l5 5M3 10h11q7 0 7 9',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  edit: 'M4 16 17 3l4 4-13 13-5 1ZM14 6l4 4',
  photo: 'M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M15 7a1 1 0 1 0 .01 0',
  today: 'M6 4h12a3 3 0 0 1 3 3v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a3 3 0 0 1 3-3M7 2v4m10-4v4M3 9h18m-13 6 3 3 5-6',
  calendar: 'M6 4h12a3 3 0 0 1 3 3v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a3 3 0 0 1 3-3M7 2v4m10-4v4M3 9h18M8 13h.1m4 0h.1m4 0h.1M8 17h.1m4 0h.1',
  inbox: 'M3 14 6 4h12l3 10v6H3zM3 14h5l2 3h4l2-3h5',
  people: 'M15 20v-1a6 5 0 0 0-12 0v1M9 3a4 4 0 1 0 .01 0M16 4a3.5 3.5 0 0 1 0 7m2 3q4 1 4 6',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6 6 18',
  next: 'm9 6 6 6-6 6',
  prev: 'm15 6-6 6 6 6',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  settings: 'M10 2h4l.7 2.4 2 .9 2.3-1.1 2.8 3-1.2 2.2.7 1.8 1.2.5v2l-2 .9-.6 1.6.9 2-2.9 2.5-2.1-.9-1.8.7-.5 1.5h-3l-.9-2-1.8-.7-2 .9-2.8-3 1-2-.7-1.9-1.8-.8V10l2-.8.8-1.8-.9-2L7 3.5l1.5 1ZM12 8.5a3.5 3.5 0 1 0 .01 0',
  phone: 'M6 3h3l1.5 5-2 1.5a13 13 0 0 0 6 6l1.5-2 5 1.5v3a3 3 0 0 1-3 3A17 17 0 0 1 3 6a3 3 0 0 1 3-3Z',
  mail: 'M3 5h18v14H3zM3 6l9 7 9-7',
  wa: 'M4.2 16.7a9.3 9.3 0 1 1 3.1 3.1L3 21zM8.2 8q.4-1 1 0l1 2-1 1q1 2 4 3.5l1-1 2.4 1q.3 2-2 2-6-1-7-7z',
  route: 'M3 10 21 3l-7 18-3-8z',
  pin: 'M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13ZM12 6a3 3 0 1 0 .01 0',
  done: 'm4 12 5 5L20 6',
  star: 'm12 2 3 6.4 7 1-5 5 1.2 7L12 18l-6.2 3.4 1.2-7-5-5 7-1z',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3zM12 10a3.5 3.5 0 1 0 .01 0',
  washer: 'M5 2h14q2 0 2 2v16q0 2-2 2H5q-2 0-2-2V4q0-2 2-2M3 7h18M7 4.5h.2m3 0h.2M12 10a4.5 4.5 0 1 0 .01 0M8 15q2-2 4 0t4 0',
  drop: 'M12 2C8 8 5 10 5 15a7 7 0 0 0 14 0c0-5-3-7-7-13Z',
  truck: 'M2 17V5h12v12H8M2 17h2m10-9h4l4 5v4h-2m-6 0h2M6 15a2 2 0 1 0 .01 0M18 15a2 2 0 1 0 .01 0',
  clock: 'M12 2a10 10 0 1 0 .01 0M12 6v6l4 2'
};

export function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', paths[name]);
  svg.append(path);
  return svg;
}
