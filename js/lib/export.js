function cell(value) {
  let text = typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value ?? '');
  // Keep formula-like values and international phone numbers as text in spreadsheets.
  if (/^\s*[=+\-@]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

export function csv(rows) {
  const fields = [...new Set(rows.flatMap(row => Object.keys(row)))];
  return '\uFEFF' + [fields, ...rows.map(row => fields.map(k => row[k]))]
    .map(row => row.map(cell).join(';')).join('\r\n');
}

export function download(filename, text) {
  const a = document.createElement('a');
  const type = filename.endsWith('.csv') ? 'text/csv' : 'application/json';
  a.href = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
