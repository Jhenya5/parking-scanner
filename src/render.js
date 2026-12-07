import { phoneToTel } from './data.js';

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const units = (entry) =>
  `<ul class="units">${entry.units
    .map((u) => `<li>кв. ${esc(u.apartment)}, подъезд ${esc(u.entrance)} <span>${esc(u.status)}</span></li>`)
    .join('')}</ul>`;

const calls = (entry) =>
  entry.phones.map((p) => `<a class="btn call" href="${phoneToTel(p)}">Позвонить +${esc(p)}</a>`).join('');

export function renderScreen(screen) {
  if (screen.type === 'green') {
    return `<section class="result green"><h2>Зарегистрирован</h2><p class="plate">${esc(screen.entry.plate)}</p>${units(screen.entry)}${calls(screen.entry)}</section>`;
  }
  if (screen.type === 'confirm') {
    return `<section class="result yellow"><h2>Это номер ${esc(screen.candidate.plate)}?</h2>
<p>Распознано: <b class="plate">${esc(screen.recognized)}</b></p>
<p>В таблице: <b class="plate">${esc(screen.candidate.plate)}</b></p>
<p class="hint">${screen.index + 1} из ${screen.total}</p>
<button class="btn yes" data-action="confirm">Да, это он</button>
<button class="btn no" data-action="reject">Нет</button></section>`;
  }
  return `<section class="result red"><h2>Нет в таблице</h2><p class="plate">${esc(screen.recognized)}</p><p class="hint">Незарегистрированная машина. Можно сканировать ещё раз или ввести номер вручную.</p></section>`;
}

const apartments = (entry) => [...new Set(entry.units.map((u) => u.apartment).filter(Boolean))];

const phoneLink = (p) => `<a class="phone" href="${phoneToTel(p)}">+${esc(p)}</a>`;

const car = (entry) => {
  const apts = apartments(entry);
  const phones = entry.phones.map(phoneLink).join('');
  return `<li><b>${esc(entry.plate)}</b> <span>${apts.length ? `кв. ${esc(apts.join(', '))}` : 'квартира не указана'}</span><div>${phones || 'телефона нет'}</div></li>`;
};

const cars = (list) => `<ul class="cars">${list.map(car).join('')}</ul>`;

const byApartment = (groups) =>
  groups.map((g) => `<div class="group"><h3>Квартира ${esc(g.apartment)}: машин ${g.cars.length}</h3>${cars(g.cars)}</div>`).join('');

const crowded = (list) =>
  list
    .map((a) => `<div class="group"><h3>Квартира ${esc(a.apartment)} (подъезд ${esc(a.entrances.join(', '))}): телефонов ${a.phones.length}</h3><div>${a.phones.map(phoneLink).join('')}</div><p class="hint">Машины: ${a.cars.length ? esc(a.cars.map((c) => c.plate).join(', ')) : 'нет'}</p></div>`)
    .join('');

export function renderProblems(p) {
  const section = (title, items, body) =>
    `<details class="problem"><summary>${title} (${items.length})</summary>${items.length ? body(items) : '<p class="hint">Нет</p>'}</details>`;
  return [
    section('Одна машина в нескольких квартирах', p.multiApartment, cars),
    section('Похожие номера в одной квартире, возможна опечатка', p.similar, byApartment),
    section('Машины без номера квартиры', p.noApartment, cars),
    section('Нестандартный формат номера', p.badFormat, cars),
    section('Квартиры с 3 и более машинами', p.manyCars, byApartment),
    section('Квартиры с 5 и более телефонами', p.manyPhones, crowded),
  ].join('');
}
