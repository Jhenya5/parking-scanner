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
