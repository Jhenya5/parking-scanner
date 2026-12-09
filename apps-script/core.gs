// Pure logic for the resident check. No Google services are used here, so it is unit-tested in Node.
// Apps Script loads every .gs file into one global scope; keep everything as plain functions/vars.

var COLUMNS = {
  apartment: 'Номер квартиры',
  entrance: 'Номер подъезда',
  phone: 'Номер Вашего телефона для шлагбаума',
  status: 'Статус проживания',
  plate: 'Номер машины',
};
var MANY_PHONES = 5;
var MANY_CARS = 3;
var LATIN_TO_CYR = { A: 'А', B: 'В', E: 'Е', K: 'К', M: 'М', H: 'Н', O: 'О', P: 'Р', C: 'С', T: 'Т', Y: 'У', X: 'Х' };
var RU_LETTERS = 'АВЕКМНОРСТУХ';
var RU_CAR = new RegExp('^[' + RU_LETTERS + '][0-9]{3}[' + RU_LETTERS + ']{2}[0-9]{2,3}$');
var RU_MOTO = new RegExp('^[0-9]{4}[' + RU_LETTERS + ']{2}[0-9]{2,3}$');
var ARMENIAN = /^[0-9]{2}[A-ZА-Я]{2}[0-9]{3}$/;

function normalizePhone(raw) {
  var d = String(raw == null ? '' : raw).replace(/[^0-9]/g, '');
  if (d.length === 11 && d[0] === '8') d = '7' + d.slice(1);
  else if (d.length === 10) d = '7' + d;
  return d.length === 11 && d[0] === '7' ? d : '';
}

function normalizePlate(raw) {
  return String(raw == null ? '' : raw)
    .toUpperCase()
    .replace(/[^0-9A-ZА-ЯЁ]/g, '')
    .replace(/[A-Z]/g, function (c) { return LATIN_TO_CYR[c] || c; });
}

function normalizeApartment(raw) {
  return String(raw == null ? '' : raw).trim().replace(/^0+(?=[0-9])/, '');
}

function editDistance(a, b) {
  var prev = [];
  for (var j = 0; j <= b.length; j++) prev.push(j);
  for (var i = 1; i <= a.length; i++) {
    var cur = [i];
    for (j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

function isKnownPlateFormat(plate) {
  return RU_CAR.test(plate) || RU_MOTO.test(plate) || ARMENIAN.test(plate);
}

function similarPlates(a, b) {
  return editDistance(a, b) <= 1 || a.slice(0, 6) === b.slice(0, 6);
}

// values: 2D array from Sheet.getValues(); the first row holds the column headers.
function rowsFromValues(values) {
  if (!values || !values.length) return [];
  var header = values[0].map(function (h) { return String(h).trim(); });
  var at = {};
  Object.keys(COLUMNS).forEach(function (k) { at[k] = header.indexOf(COLUMNS[k]); });
  var cell = function (row, k) { return at[k] < 0 || row[at[k]] == null ? '' : row[at[k]]; };
  var rows = [];
  for (var i = 1; i < values.length; i++) {
    var row = {
      apartment: normalizeApartment(cell(values[i], 'apartment')),
      entrance: String(cell(values[i], 'entrance')).trim(),
      phone: normalizePhone(cell(values[i], 'phone')),
      plate: normalizePlate(cell(values[i], 'plate')),
      status: String(cell(values[i], 'status')).trim(),
    };
    if (row.apartment || row.phone || row.plate) rows.push(row);
  }
  return rows;
}

// The phone on file that the resident proved: either the whole number or its last 4 digits.
// Returns the full phone (11 digits) or '' when the apartment/phone pair does not match.
function findVerifiedPhone(rows, apartment, phone) {
  var apt = normalizeApartment(apartment);
  if (!apt) return '';
  var digits = String(phone == null ? '' : phone).replace(/[^0-9]/g, '');
  var full = normalizePhone(phone);
  var match = rows.filter(function (r) {
    if (r.apartment !== apt || !r.phone) return false;
    if (digits.length === 4) return r.phone.slice(-4) === digits;
    return full !== '' && r.phone === full;
  })[0];
  return match ? match.phone : '';
}

function verifyResident(rows, apartment, phone) {
  return findVerifiedPhone(rows, apartment, phone) !== '';
}

function countBy(list) {
  var order = [];
  var counts = {};
  list.forEach(function (v) {
    if (!v) return;
    if (!(v in counts)) { counts[v] = 0; order.push(v); }
    counts[v]++;
  });
  return { order: order, counts: counts };
}

// The report of ONE apartment. It states that a phone or car also exists in "another apartment",
// but never says which one and never includes data of other apartments.
function buildReport(rows, apartment) {
  var apt = normalizeApartment(apartment);
  var own = rows.filter(function (r) { return r.apartment === apt; });
  var others = rows.filter(function (r) { return r.apartment !== apt; });
  var elsewhere = function (key, value) {
    return others.some(function (r) { return r[key] === value; });
  };

  var ph = countBy(own.map(function (r) { return r.phone; }));
  var phones = ph.order.map(function (p) {
    return { phone: p, count: ph.counts[p], otherApartment: elsewhere('phone', p) };
  });
  var cr = countBy(own.map(function (r) { return r.plate; }));
  var cars = cr.order.map(function (p) {
    return { plate: p, count: cr.counts[p], otherApartment: elsewhere('plate', p), nonStandard: !isKnownPlateFormat(p) };
  });

  var findings = [];
  phones.forEach(function (p) {
    if (p.count > 1) findings.push({ code: 'DUPLICATE_PHONE', phone: p.phone, times: p.count });
    if (p.otherApartment) findings.push({ code: 'PHONE_IN_OTHER_APARTMENT', phone: p.phone });
  });
  cars.forEach(function (c) {
    if (c.count > 1) findings.push({ code: 'DUPLICATE_CAR', plate: c.plate, times: c.count });
    if (c.otherApartment) findings.push({ code: 'CAR_IN_OTHER_APARTMENT', plate: c.plate });
    if (c.nonStandard) findings.push({ code: 'NON_STANDARD_PLATE', plate: c.plate });
  });
  for (var i = 0; i < cars.length; i++) {
    for (var j = i + 1; j < cars.length; j++) {
      if (similarPlates(cars[i].plate, cars[j].plate)) {
        findings.push({ code: 'SIMILAR_CARS', plates: [cars[i].plate, cars[j].plate] });
      }
    }
  }
  var entrances = [];
  own.forEach(function (r) { if (r.entrance && entrances.indexOf(r.entrance) < 0) entrances.push(r.entrance); });
  if (entrances.length > 1) findings.push({ code: 'MIXED_ENTRANCE', entrances: entrances });
  if (phones.length >= MANY_PHONES) findings.push({ code: 'MANY_PHONES', count: phones.length });
  if (cars.length >= MANY_CARS) findings.push({ code: 'MANY_CARS', count: cars.length });

  return { apartment: apt, entrances: entrances, rows: own.length, phones: phones, cars: cars, findings: findings };
}

// Whole table for the council app: only the working columns, under their original header names.
function recordsFromValues(values) {
  if (!values || !values.length) return [];
  var header = values[0].map(function (h) { return String(h).trim(); });
  var names = Object.keys(COLUMNS).map(function (k) { return COLUMNS[k]; });
  var records = [];
  for (var i = 1; i < values.length; i++) {
    var rec = {};
    var filled = false;
    names.forEach(function (name) {
      var at = header.indexOf(name);
      var v = at < 0 || values[i][at] == null ? '' : String(values[i][at]).trim();
      rec[name] = v;
      if (v) filled = true;
    });
    if (filled) records.push(rec);
  }
  return records;
}
