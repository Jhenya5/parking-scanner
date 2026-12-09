const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function formatPhone(p) {
  const m = String(p).match(/^7([0-9]{3})([0-9]{3})([0-9]{2})([0-9]{2})$/);
  return m ? `+7 (${m[1]}) ${m[2]}-${m[3]}-${m[4]}` : `+${p}`;
}

const times = (n) => `${n} ${n % 10 >= 2 && n % 10 <= 4 && (n < 12 || n > 14) ? 'раза' : 'раз'}`;

export function describeFinding(f) {
  switch (f.code) {
    case 'DUPLICATE_PHONE':
      return `Телефон ${formatPhone(f.phone)} записан ${times(f.times)}. Это дубль: достаточно одной записи.`;
    case 'PHONE_IN_OTHER_APARTMENT':
      return `Телефон ${formatPhone(f.phone)} записан также в другой квартире. Проверьте, что он указан верно.`;
    case 'DUPLICATE_CAR':
      return `Машина ${f.plate} записана ${times(f.times)}. Это дубль: достаточно одной записи.`;
    case 'SIMILAR_CARS':
      return `Номера ${f.plates[0]} и ${f.plates[1]} очень похожи. Возможно, это одна машина, записанная с опечаткой.`;
    case 'CAR_IN_OTHER_APARTMENT':
      return `Машина ${f.plate} записана также в другой квартире. Проверьте, что она указана верно.`;
    case 'MIXED_ENTRANCE':
      return `Для вашей квартиры указаны разные подъезды: ${f.entrances.join(', ')}.`;
    case 'NON_STANDARD_PLATE':
      return `Номер ${f.plate} записан в необычном формате. Проверьте, нет ли лишних символов или пропущенных цифр.`;
    case 'MANY_PHONES':
      return `Записано телефонов: ${f.count}. Если часть из них устарела, сообщите, какие удалить.`;
    case 'MANY_CARS':
      return `Записано машин: ${f.count}. Проверьте, что все они относятся к вашей квартире.`;
    default:
      return 'Требует проверки.';
  }
}

const flags = (item, extra = []) => {
  const list = [...extra];
  if (item.count > 1) list.push(`записан ${times(item.count)}`);
  if (item.otherApartment) list.push('есть и в другой квартире');
  return list.length ? ` <span class="flag">${list.map(esc).join(', ')}</span>` : '';
};

export function renderReport(report) {
  const phones = report.phones.length
    ? `<ul>${report.phones.map((p) => `<li><b>${esc(formatPhone(p.phone))}</b>${flags(p)}</li>`).join('')}</ul>`
    : '<p class="hint">Телефонов нет.</p>';
  const cars = report.cars.length
    ? `<ul>${report.cars.map((c) => `<li><b>${esc(c.plate)}</b>${flags(c, c.nonStandard ? ['необычный формат'] : [])}</li>`).join('')}</ul>`
    : '<p class="hint">Машин нет.</p>';
  const findings = report.findings.length
    ? `<h3>Замечаний: ${report.findings.length}</h3><ul class="findings">${report.findings.map((f) => `<li>${esc(describeFinding(f))}</li>`).join('')}</ul>`
    : '<p class="ok">✔ Замечаний нет. Ваши данные выглядят верно.</p>';
  const entrance = report.entrances.length ? `, подъезд ${esc(report.entrances.join(', '))}` : '';
  return `<section class="result ${report.findings.length ? 'yellow' : 'green'}">
<h2>Квартира ${esc(report.apartment)}${entrance}</h2>
<p class="hint">Анкет по вашей квартире: ${report.rows}</p>
${findings}
<h3>Телефоны, которые открывают шлагбаум</h3>${phones}
<h3>Машины</h3>${cars}
</section>`;
}
