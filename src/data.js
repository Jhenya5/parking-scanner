import { normalizePlate } from './plate.js';

export function parseCsv(text) {
  const records = [];
  let row = [];
  let field = '';
  let quoted = false;
  const src = text.replace(/^﻿/, '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(field); field = '';
      records.push(row); row = [];
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); records.push(row); }
  const [header, ...body] = records.filter((r) => r.some((v) => v.trim() !== ''));
  if (!header) return [];
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), (r[i] ?? '').trim()])));
}

function normalizePhone(raw) {
  let d = String(raw ?? '').replace(/[^0-9]/g, '');
  if (d.length === 11 && d[0] === '8') d = '7' + d.slice(1);
  else if (d.length === 10) d = '7' + d;
  return d.length === 11 && d[0] === '7' ? d : '';
}

export function buildEntries(rows) {
  const map = new Map();
  for (const r of rows) {
    const plate = normalizePlate(r['Номер машины']);
    if (!plate) continue;
    let e = map.get(plate);
    if (!e) { e = { plate, units: [], phones: [] }; map.set(plate, e); }
    const unit = {
      apartment: r['Номер квартиры'] ?? '',
      entrance: r['Номер подъезда'] ?? '',
      status: r['Статус проживания'] ?? '',
    };
    if (!e.units.some((u) => u.apartment === unit.apartment && u.entrance === unit.entrance && u.status === unit.status)) {
      e.units.push(unit);
    }
    const phone = normalizePhone(r['Номер Вашего телефона для шлагбаума']);
    if (phone && !e.phones.includes(phone)) e.phones.push(phone);
  }
  return [...map.values()];
}

export function phoneToTel(phone) {
  return `tel:+${phone}`;
}

// Phones per apartment, taken from every row (also rows without a car).
export function buildApartments(rows) {
  const map = new Map();
  for (const r of rows) {
    const apartment = r['Номер квартиры'] ?? '';
    if (!apartment) continue;
    let a = map.get(apartment);
    if (!a) { a = { apartment, entrances: [], phones: [] }; map.set(apartment, a); }
    const entrance = r['Номер подъезда'] ?? '';
    if (entrance && !a.entrances.includes(entrance)) a.entrances.push(entrance);
    const phone = normalizePhone(r['Номер Вашего телефона для шлагбаума']);
    if (phone && !a.phones.includes(phone)) a.phones.push(phone);
  }
  return [...map.values()];
}
