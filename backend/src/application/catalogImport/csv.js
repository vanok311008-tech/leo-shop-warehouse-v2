import { toPrices } from './mapping.js';

export function parseCsv(text) {
  const records = [];
  let record = [];
  let field = '';
  let quoted = false;
  const source = text.replace(/^﻿/, '');

  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char !== '"') field += char;
      else if (source[i + 1] === '"') field += source[++i];
      else quoted = false;
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      record.push(field);
      field = '';
    } else if (char === '\n') {
      record.push(field);
      records.push(record);
      record = [];
      field = '';
    } else if (char !== '\r') {
      field += char;
    }
  }
  if (field || record.length) records.push([...record, field]);

  const [header, ...rows] = records;
  if (!header) return [];
  return rows.map((row) => Object.fromEntries(header.map((name, i) => [name, (row[i] || '').trim()])));
}

export function parseCatalogRows(csvText) {
  return parseCsv(csvText).filter((row) => row.id && row.title && Number.isFinite(toPrices(row).price));
}
