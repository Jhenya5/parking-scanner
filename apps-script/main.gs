// Web app entry points. Deploy as: Execute as "Me", access "Anyone". See README.md in this folder.
// The data sheet is never exposed: residents are checked by apartment + one of its own phones,
// the council by an access code kept in Script properties.

var DATA_SHEET_GID = 1029792478;          // the form-answers tab with the gate-phone survey
var REQUESTS_SHEET_NAME = 'Заявки';       // corrections sent by residents are collected here
var MAX_FAILURES = 5;                     // wrong attempts per apartment before it is locked (only 4 digits are asked, so guessing must stay slow)
var LOCK_SECONDS = 21600;                 // how long a failure counter lives (6 hours, the CacheService maximum)
var MAX_MESSAGE_LENGTH = 500;
var MAX_CONTACT_LENGTH = 100;
var MIN_COUNCIL_CODE_LENGTH = 8;         // shorter codes are refused: they could be guessed

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function loadValues() {
  var sheets = SpreadsheetApp.getActiveSpreadsheet().getSheets();
  for (var i = 0; i < sheets.length; i++) {
    if (sheets[i].getSheetId() === DATA_SHEET_GID) return sheets[i].getDataRange().getValues();
  }
  return [];
}

function loadRows() {
  return rowsFromValues(loadValues());
}

function failureKey(apartment) { return 'fail:' + apartment; }

function failuresOf(apartment) {
  return Number(CacheService.getScriptCache().get(failureKey(apartment)) || 0);
}

function addFailure(apartment) {
  CacheService.getScriptCache().put(failureKey(apartment), failuresOf(apartment) + 1, LOCK_SECONDS);
}

function clearFailures(apartment) {
  CacheService.getScriptCache().remove(failureKey(apartment));
}

function saveRequest(apartment, phone, message, contact) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(REQUESTS_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(REQUESTS_SHEET_NAME);
    sheet.appendRow(['Время', 'Квартира', 'Телефон', 'Сообщение', 'Контакт', 'Статус']);
  }
  sheet.appendRow([new Date(), apartment, phone, message, contact, 'Новая']);
}

function doGet() {
  return json({ ok: true, service: 'resident-check' });
}

// The council code lives in Script properties (Project settings), never in the code or on GitHub.
function councilAnswer(code) {
  var expected = PropertiesService.getScriptProperties().getProperty('COUNCIL_CODE');
  if (!expected || expected.length < MIN_COUNCIL_CODE_LENGTH) return { ok: false, error: 'NOT_CONFIGURED' };
  if (String(code == null ? '' : code) !== expected) return { ok: false, error: 'NOT_VERIFIED' };
  return { ok: true, records: recordsFromValues(loadValues()) };
}

function doPost(e) {
  var req;
  try {
    req = JSON.parse(e.postData.contents);
  } catch (err) {
    return json({ ok: false, error: 'BAD_REQUEST' });
  }
  var action = req && req.action;
  if (action === 'council') return json(councilAnswer(req.code));
  var apartment = normalizeApartment(req && req.apartment);
  if (!apartment || (action !== 'check' && action !== 'report')) return json({ ok: false, error: 'BAD_REQUEST' });

  if (failuresOf(apartment) >= MAX_FAILURES) return json({ ok: false, error: 'TOO_MANY_ATTEMPTS' });

  var rows = loadRows();
  if (!verifyResident(rows, apartment, req.phone)) {
    addFailure(apartment);
    return json({ ok: false, error: 'NOT_VERIFIED' });
  }
  clearFailures(apartment);

  if (action === 'check') return json({ ok: true, report: buildReport(rows, apartment) });

  var message = String(req.message == null ? '' : req.message).trim();
  var contact = String(req.contact == null ? '' : req.contact).trim();
  if (!message || message.length > MAX_MESSAGE_LENGTH || contact.length > MAX_CONTACT_LENGTH) {
    return json({ ok: false, error: 'BAD_REQUEST' });
  }
  saveRequest(apartment, findVerifiedPhone(rows, apartment, req.phone), message, contact);
  return json({ ok: true, saved: true });
}
