import { loadEntries, loadFromService } from './src/store.js';
import { ENDPOINT, COUNCIL_VIA_SERVICE } from './src/endpoint.js';
import { createFlow } from './src/flow.js';
import { renderScreen, renderProblems } from './src/render.js';
import { findProblems } from './src/problems.js';
import { normalizePlate, extractPlate } from './src/plate.js';
import { recognize, preload } from './src/ocr.js';
import { toDataUrl } from './src/sheeturl.js';
import { variants, cropRect } from './src/image.js';

const $ = (id) => document.getElementById(id);
const URL_KEY = 'parking.url';
const CODE_KEY = 'parking.code';
// With a service address the data comes from the Apps Script service and the council code is asked for;
// without it the app still reads the shared sheet link, as before.
const serviceMode = Boolean(ENDPOINT) && COUNCIL_VIA_SERVICE;
let flow = null;
let data = [];
let flats = [];
let twoRow = false;

function show(section) {
  $('setup').hidden = section !== 'setup';
  $('scanner').hidden = section !== 'scanner';
  $('problems').hidden = section !== 'problems';
}

function say(text) { $('message').textContent = text; }

function showScreen(screen) {
  say('');
  $('result').innerHTML = screen ? renderScreen(screen) : '';
}

const credential = () => (serviceMode ? localStorage.getItem(CODE_KEY) : toDataUrl(localStorage.getItem(URL_KEY)));

function prepareSetup() {
  if (!serviceMode) return;
  $('setup-title').textContent = 'Код доступа совета';
  $('setup-text').textContent = 'Введите код доступа, который дал совет дома. Он сохранится только на этом телефоне.';
  $('url-input').type = 'password';
  $('url-input').placeholder = 'Код доступа';
  $('change-url').textContent = 'Сменить код доступа';
}

async function loadData() {
  if (!credential()) { prepareSetup(); show('setup'); return; }
  show('scanner');
  $('status').textContent = 'Загружаю данные...';
  try {
    const { entries, apartments, updatedAt, fromCache } = serviceMode
      ? await loadFromService({ endpoint: ENDPOINT, code: credential(), storage: localStorage })
      : await loadEntries({ url: credential(), storage: localStorage });
    flow = createFlow(entries);
    data = entries;
    flats = apartments;
    const when = new Date(updatedAt).toLocaleString('ru-RU');
    $('status').textContent = `Данные обновлены: ${when}${fromCache ? ' (из кэша, нет связи)' : ''}. Записей: ${entries.length}`;
  } catch (err) {
    flow = null;
    const text = {
      BAD_CODE: 'Неверный код доступа. Нажмите «Сменить код доступа» и введите код ещё раз.',
      NOT_CONFIGURED: 'Сервис ещё не настроен: в нём не задан код доступа совета. Обратитесь к тому, кто подключал сервис.',
    }[err?.message];
    $('status').textContent = text ?? (serviceMode
      ? 'Не удалось загрузить данные. Проверьте интернет и повторите.'
      : 'Не удалось загрузить таблицу. Проверьте интернет и ссылку (таблица должна быть открыта «всем, у кого есть ссылка») и нажмите «Сменить ссылку на данные».');
  }
}

async function startCamera() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } },
      audio: false,
    });
    $('video').srcObject = stream;
    preload();
  } catch {
    say('Камера недоступна. Разрешите доступ к камере или введите номер вручную.');
  }
}

function captureFrame() {
  const v = $('video');
  if (!v.videoWidth) return null;
  const { sx, sy, sw, sh } = cropRect(
    { width: v.videoWidth, height: v.videoHeight },
    v.getBoundingClientRect(),
    document.querySelector('.frame').getBoundingClientRect(),
  );
  const scale = Math.min(2, 900 / sw);
  const c = document.createElement('canvas');
  c.width = Math.round(sw * scale);
  c.height = Math.round(sh * scale);
  c.getContext('2d').drawImage(v, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return c;
}

function showDebug(crop, lines) {
  const box = $('debug-crop');
  box.width = crop.width;
  box.height = crop.height;
  box.getContext('2d').drawImage(crop, 0, 0);
  $('debug-text').textContent = lines.join(' || ');
}

function submit(plate) {
  if (!flow) { say('Данные не загружены.'); return; }
  showScreen(flow.submit(plate));
}

$('scan').addEventListener('click', async () => {
  const canvas = captureFrame();
  if (!canvas) { say('Камера ещё не готова.'); return; }
  say('Распознаю...');
  showScreen(null);
  const log = [];
  try {
    for (const v of variants(canvas)) {
      const raw = await recognize(v.canvas, twoRow ? '6' : '7');
      log.push(`${v.name}: «${raw.trim().split(/\s*\n\s*/).join(' / ')}»`);
      const plate = extractPlate(raw);
      if (plate) { showDebug(canvas, log); submit(plate); return; }
    }
    showDebug(canvas, log);
    say('Номер не распознан. Подойдите ближе, чтобы номер занимал всю рамку, и повторите, либо введите вручную.');
  } catch (err) {
    showDebug(canvas, [...log, `ошибка: ${err?.message ?? err}`]);
    say('Ошибка распознавания. Введите номер вручную.');
  }
});

$('manual').addEventListener('submit', (e) => {
  e.preventDefault();
  const plate = normalizePlate($('manual-input').value);
  if (plate.length < 6) { say('Введите номер полностью, например Е777КХ154.'); return; }
  submit(plate);
});

$('result').addEventListener('click', (e) => {
  const action = e.target.closest('[data-action]')?.dataset.action;
  if (!action || !flow) return;
  showScreen(action === 'confirm' ? flow.confirm() : flow.reject());
});

$('url-save').addEventListener('click', () => {
  if (serviceMode) {
    const code = $('url-input').value.trim();
    if (code.length < 8) return;
    localStorage.setItem(CODE_KEY, code);
    localStorage.removeItem(URL_KEY); // the shared sheet link is no longer needed
  } else {
    const url = toDataUrl($('url-input').value);
    if (!url.startsWith('https://')) return;
    localStorage.setItem(URL_KEY, url);
  }
  localStorage.removeItem('parking.cache');
  $('url-input').value = '';
  loadData();
  startCamera();
});

$('change-url').addEventListener('click', () => {
  localStorage.removeItem(serviceMode ? CODE_KEY : URL_KEY);
  prepareSetup();
  show('setup');
});

loadData();
if (credential()) startCamera();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

// When a new version of the app takes over, reload once so the user never runs stale code.
if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloaded) return;
    reloaded = true;
    location.reload();
  });
}

$('mode').addEventListener('click', () => {
  twoRow = !twoRow;
  document.querySelector('.cam').classList.toggle('two-row', twoRow);
  $('mode').textContent = twoRow ? 'Номер в 2 строки: включено' : 'Номер в 2 строки: выключено';
});

$('open-problems').addEventListener('click', () => {
  $('problems-status').textContent = $('status').textContent;
  $('problems-list').innerHTML = flow ? renderProblems(findProblems(data, flats)) : '';
  show('problems');
  window.scrollTo(0, 0);
});

$('close-problems').addEventListener('click', () => show('scanner'));
