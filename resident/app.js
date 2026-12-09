import { ENDPOINT } from '../src/endpoint.js';
import { callApi, errorMessage } from '../src/api.js';
import { renderReport } from './render.js';

const $ = (id) => document.getElementById(id);
let credentials = null; // kept in memory only, never stored

function showReport(on) {
  $('login').hidden = on;
  $('report').hidden = !on;
}

$('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const apartment = $('apartment').value.trim();
  const phone = $('phone').value.trim();
  if (!/^[0-9]{4}$/.test(phone)) {
    $('login-message').textContent = 'Введите ровно 4 последние цифры телефона из анкеты.';
    return;
  }
  $('login-message').textContent = 'Проверяю...';
  const res = await callApi(ENDPOINT, { action: 'check', apartment, phone });
  if (!res.ok) {
    $('login-message').textContent = errorMessage(res.error);
    return;
  }
  credentials = { apartment, phone };
  $('login-message').textContent = '';
  $('report-body').innerHTML = renderReport(res.report);
  $('fix-message-out').textContent = '';
  showReport(true);
  window.scrollTo(0, 0);
});

$('fix-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('fix-message-out').textContent = 'Отправляю...';
  const res = await callApi(ENDPOINT, {
    action: 'report',
    ...credentials,
    message: $('fix-message').value,
    contact: $('fix-contact').value,
  });
  if (res.ok) {
    $('fix-message-out').textContent = 'Спасибо! Заявка отправлена совету дома. Данные в таблице исправят после проверки.';
    $('fix-message').value = '';
  } else {
    $('fix-message-out').textContent = errorMessage(res.error);
  }
});

$('logout').addEventListener('click', () => {
  credentials = null;
  $('phone').value = '';
  $('report-body').innerHTML = '';
  showReport(false);
});
