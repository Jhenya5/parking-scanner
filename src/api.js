// text/plain keeps the request "simple", so the browser sends no CORS preflight (Apps Script does not answer one).
export async function callApi(endpoint, body, fetchFn = fetch) {
  if (!endpoint) return { ok: false, error: 'NOT_CONFIGURED' };
  try {
    const res = await fetchFn(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body),
    });
    return JSON.parse(await res.text());
  } catch {
    return { ok: false, error: 'NETWORK' };
  }
}

export function errorMessage(code) {
  switch (code) {
    case 'NOT_VERIFIED':
      return 'Не удалось подтвердить квартиру. Проверьте номер квартиры и укажите последние 4 цифры телефона, который вы вносили в анкету для шлагбаума. Если такого телефона в анкете нет, обратитесь в совет дома.';
    case 'TOO_MANY_ATTEMPTS':
      return 'Слишком много неудачных попыток для этой квартиры. Повторите через час или обратитесь в совет дома.';
    case 'BAD_REQUEST':
      return 'Проверьте введённые данные: сообщение не должно быть пустым или слишком длинным.';
    case 'NOT_CONFIGURED':
      return 'Сервис проверки ещё не подключён. Обратитесь в совет дома.';
    default:
      return 'Не удалось связаться с сервисом. Проверьте интернет и попробуйте ещё раз.';
  }
}
