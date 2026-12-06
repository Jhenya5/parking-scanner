import { loadEntries } from './src/store.js';
import { createFlow } from './src/flow.js';
import { renderScreen } from './src/render.js';
import { normalizePlate, extractPlate } from './src/plate.js';
import { recognize, preload } from './src/ocr.js';
import { toDataUrl } from './src/sheeturl.js';

const $ = (id) => document.getElementById(id);
const URL_KEY = 'parking.url';
let flow = null;

function show(section) {
  $('setup').hidden = section !== 'setup';
  $('scanner').hidden = section !== 'scanner';
}

function say(text) { $('message').textContent = text; }

function showScreen(screen) {
  say('');
  $('result').innerHTML = screen ? renderScreen(screen) : '';
}

async function loadData() {
  const url = toDataUrl(localStorage.getItem(URL_KEY));
  if (!url) { show('setup'); return; }
  show('scanner');
  $('status').textContent = 'Загружаю данные...';
  try {
    const { entries, updatedAt, fromCache } = await loadEntries({ url, storage: localStorage });
    flow = createFlow(entries);
    const when = new Date(updatedAt).toLocaleString('ru-RU');
    $('status').textContent = `Данные обновлены: ${when}${fromCache ? ' (из кэша, нет связи)' : ''}. Записей: ${entries.length}`;
  } catch {
    flow = null;
    $('status').textContent = 'Не удалось загрузить таблицу. Проверьте интернет и ссылку (таблица должна быть открыта «всем, у кого есть ссылка») и нажмите «Сменить ссылку на данные».';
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
  const sx = v.videoWidth * 0.1, sy = v.videoHeight * 0.375;
  const sw = v.videoWidth * 0.8, sh = v.videoHeight * 0.25;
  const scale = Math.min(1, 900 / sw);
  const c = document.createElement('canvas');
  c.width = Math.round(sw * scale);
  c.height = Math.round(sh * scale);
  const ctx = c.getContext('2d');
  ctx.drawImage(v, sx, sy, sw, sh, 0, 0, c.width, c.height);
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  let lo = 255, hi = 0;
  for (let i = 0; i < d.length; i += 4) {
    const g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    d[i] = g; if (g < lo) lo = g; if (g > hi) hi = g;
  }
  const range = Math.max(1, hi - lo);
  for (let i = 0; i < d.length; i += 4) {
    const g = ((d[i] - lo) * 255) / range;
    d[i] = d[i + 1] = d[i + 2] = g;
  }
  ctx.putImageData(img, 0, 0);
  return c;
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
  try {
    const plate = extractPlate(await recognize(canvas));
    if (!plate) { say('Номер не распознан. Попробуйте ещё раз или введите вручную.'); return; }
    submit(plate);
  } catch {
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
  const url = toDataUrl($('url-input').value);
  if (!url.startsWith('https://')) return;
  localStorage.setItem(URL_KEY, url);
  localStorage.removeItem('parking.cache');
  loadData();
  startCamera();
});

$('change-url').addEventListener('click', () => {
  localStorage.removeItem(URL_KEY);
  show('setup');
});

loadData();
if (localStorage.getItem(URL_KEY)) startCamera();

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
