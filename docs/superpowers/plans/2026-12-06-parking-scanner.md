# Сканер номеров для совета дома — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** PWA, которая распознаёт номер машины с камеры, сверяет с таблицей жильцов и показывает квартиру и кнопки «Позвонить»; при нечётком распознавании предлагает похожий номер из базы и спрашивает подтверждение.

**Architecture:** Статическая страница без фреймворков (ES-модули). Чистая логика (нормализация номера, разбор CSV, поиск, поток подтверждения) лежит в `src/` и тестируется на Node (`node --test`). Камера, OCR (Tesseract.js) и DOM — тонкий слой в `app.js`/`src/ocr.js`. Таблица скачивается как CSV и кэшируется в `localStorage`; service worker кэширует оболочку.

**Tech Stack:** HTML/CSS/JS (ES modules), Tesseract.js, Node 26 `node:test` для тестов, статический хостинг по HTTPS (GitHub Pages или аналог).

**Spec:** `docs/2026-12-06-parking-scanner-design.md`

## Global Constraints

- Только чтение таблицы; запись и аккаунты не делаем.
- Номер РФ: шаблон `Б ЦЦЦ ББ ЦЦ[Ц]`, Б ∈ `А В Е К М Н О Р С Т У Х` (кириллица). Латинские `A B E K M H O P C T Y X` приводятся к кириллице.
- Правило разрешения: номер есть в таблице = разрешён. Колонку ФИО не используем (почти пустая).
- Нечёткое совпадение никогда не даёт зелёный без нажатия «Да, это он». До трёх кандидатов по очереди.
- Результат группируется по номеру: все квартиры/подъезды/статусы/телефоны, без дублей.
- Интерфейс на русском, крупные кнопки, тёмная тема. Работает офлайн по кэшу, показывает дату обновления данных.
- Реальные данные жильцов не коммитим: в репозитории и тестах только выдуманные номера и телефоны. `.gitignore` содержит `*.csv` кроме `test/fixtures/`.
- Колонки таблицы по заголовкам: `Номер квартиры`, `Номер подъезда`, `Номер Вашего телефона для шлагбаума`, `Статус проживания`, `Номер машины`.

## Review Focus

- Номер, записанный латиницей/строчными/с пробелами или дефисом в таблице («e777кх154 »), должен находиться так же, как чистый.
- Телефон `79990000009` → ссылка `tel:+79990000009`; телефон с `8` в начале, с пробелами/скобками или пустой не ломает экран (пустой — без кнопки).
- Две строки с одним номером и одним телефоном дают один телефон на экране.
- Строки с пустым номером машины пропускаются; невалидный формат номера в таблице не роняет разбор (хранится как есть, находится ручным вводом).
- OCR вернул мусор из нескольких строк: из него выбирается лучший фрагмент, похожий на номер, либо «не распознано», а не падение.
- Два номера отличаются только регионом (Е777КХ154 / Е777КХ54) — оба кандидаты, ни один не зелёный сам по себе.
- Нет сети и нет кэша: понятное сообщение, а не белый экран; есть сеть, но кэш старый: берётся свежее, при ошибке — кэш с пометкой даты.
- Распознан только номер без региона (6 символов): предлагаются все номера с таким телом.

---

### Task 1: Каркас проекта и нормализация номера

**Files:**
- Create: `package.json` (`"type": "module"`, скрипт `test`: `node --test test/`), `.gitignore`, `src/plate.js`, `test/plate.test.js`

**Interfaces:**
- Produces:
  - `normalizePlate(raw: string): string` — верхний регистр, убрать всё кроме букв/цифр, латинские омоглифы → кириллица.
  - `isValidPlate(p: string): boolean` — полный номер по шаблону (регион 2–3 цифры).
  - `plateBody(p: string): string` — первые 6 символов (буква, 3 цифры, 2 буквы).
  - `extractPlate(ocrText: string): string | null` — из многострочного OCR-текста вернуть нормализованный лучший кандидат: сначала полный валидный номер, иначе валидное тело из 6 символов, иначе `null`.

- [ ] **Step 1: `git init`, создать `package.json`, `.gitignore`; Write failing tests в `test/plate.test.js`:**
  `normalizePlate('e777кх 154') === 'Е777КХ154'` (латинская k, кириллическая е); `normalizePlate('A-123-BC-77') === 'А123ВС77'`; `isValidPlate('Е777КХ154')` true, `isValidPlate('Д777КХ154')` false, `isValidPlate('Е777КХ1')` false; `plateBody('Е777КХ154') === 'Е777КХ'`; `extractPlate('мусор\nЕ777КХ154 RUS\n!!') === 'Е777КХ154'`; `extractPlate('Е777КХ') === 'Е777КХ'`; `extractPlate('abc\n12') === null`; `extractPlate('') === null`.
- [ ] **Step 2: Run** `npm test` — Expected: FAIL (модуль не найден).
- [ ] **Step 3: Implement** функции выше в `src/plate.js`; `extractPlate` перебирает строки и окна символов регулярным выражением по уже нормализованному тексту.
- [ ] **Step 4: Run** `npm test` — Expected: все PASS.
- [ ] **Step 5: Commit** `feat: plate normalization and extraction`

---

### Task 2: Разбор CSV и группировка по номеру

**Files:**
- Create: `src/data.js`, `test/data.test.js`, `test/fixtures/sample.csv` (≈10 выдуманных строк с теми же заголовками, включая: дубль номера двумя членами семьи с одним телефоном, латиницу/пробел в номере, пустой номер, телефон с `8…` и пустой, номер с невалидным форматом)

**Interfaces:**
- Consumes: `normalizePlate` из `src/plate.js`.
- Produces:
  - `parseCsv(text: string): Record<string,string>[]` — по заголовкам; кавычки и запятые/переводы строк в кавычках.
  - `buildEntries(rows): Entry[]` где `Entry = { plate: string, units: { apartment: string, entrance: string, status: string }[], phones: string[] }` — по одному на уникальный нормализованный номер; `phones` — только цифры, начинается с `7` (8→7, 10 цифр → +7), уникальные, пустые отброшены; `units` уникальны.
  - `phoneToTel(phone: string): string` → `'tel:+7…'`.

- [ ] **Step 1: Write failing tests** на фикстуре: число записей равно числу уникальных номеров; для дубля — один phone и одна unit; `e777кх 154 ` попадает в `Е777КХ154`; строка с пустым номером пропущена; `89990000009` → `79990000009`; пустой телефон не даёт элемента в `phones`; невалидный номер сохранён как есть (нормализованный); `phoneToTel('79990000009') === 'tel:+79990000009'`; CSV с запятой внутри кавычек парсится.
- [ ] **Step 2: Run** `npm test` — Expected: FAIL.
- [ ] **Step 3: Implement** в `src/data.js` (собственный небольшой разбор CSV, без зависимостей).
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat: csv parsing and grouping by plate`

---

### Task 3: Поиск: точное и нечёткое совпадение

**Files:**
- Create: `src/match.js`, `test/match.test.js`

**Interfaces:**
- Consumes: `Entry` из Task 2; `normalizePlate`, `plateBody` из Task 1.
- Produces:
  - `lookup(entries: Entry[], plate: string): LookupResult` где `LookupResult = { kind: 'exact', entry: Entry } | { kind: 'candidates', candidates: Entry[] } | { kind: 'none' }`.
  - Правила: точное совпадение полного номера → `exact`. Иначе кандидаты, отсортированные по расстоянию Левенштейна, максимум 3: расстояние ≤ 2; либо то же тело, но другой регион; если запрос — только тело (6 символов), кандидаты — все номера с этим телом. Ничего → `none`.

- [ ] **Step 1: Write failing tests** на небольшом наборе записей: точный номер → `exact`; `Е777КХ154` против базы с `Е777КХ54` → `candidates` (регион); `Е77lКХ154`-подобная замена одной цифры → кандидат с расстоянием 1 первым; расстояние 3 → `none`; запрос `Е777КХ` → все с таким телом; не больше 3 кандидатов, порядок по возрастанию расстояния; пустая база → `none`; точный номер не выдаёт при этом `candidates`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** `lookup` и внутренний `editDistance(a,b)` в `src/match.js`.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat: exact and fuzzy plate lookup`

---

### Task 4: Загрузка таблицы и кэш (с проверкой CORS)

**Files:**
- Create: `src/store.js`, `test/store.test.js`, `docs/data-access.md`
- Modify: `.gitignore`

**Interfaces:**
- Consumes: `parseCsv`, `buildEntries` из Task 2.
- Produces:
  - `loadEntries({ url, fetchFn, storage, now }): Promise<{ entries: Entry[], updatedAt: number, fromCache: boolean }>` — пробует скачать CSV; при успехе сохраняет в `storage` разобранные записи и время; при ошибке берёт кэш (`fromCache: true`); нет сети и нет кэша → бросает `Error('NO_DATA')`.
  - `fetchFn`, `storage` (`getItem/setItem`) и `now` передаются параметрами для тестов.

- [ ] **Step 1: Спайк (не коммитить как код): проверить, читается ли `https://docs.google.com/spreadsheets/d/<ID>/gviz/tq?tqx=out:csv&gid=<GID>` из браузера с другого домена (fetch с локальной страницы на `http://localhost`).** Записать результат в `docs/data-access.md`. Если CORS блокирует — в том же файле описать запасной путь: скрипт Google Apps Script, публикующий CSV только с нужными колонками, и использовать его URL; код `loadEntries` не меняется, меняется только URL.
- [ ] **Step 2: Write failing tests** с подставным `fetchFn`/`storage`: успех → записи, `fromCache:false`, кэш записан; `fetchFn` падает при наличии кэша → `fromCache:true`; падает без кэша → отклонение `NO_DATA`; ответ не CSV (HTML страница входа Google) → считается ошибкой, кэш не затирается.
- [ ] **Step 3: Run** — Expected: FAIL.
- [ ] **Step 4: Implement** `loadEntries` в `src/store.js`. URL данных не хранится в коде: приложение спрашивает его при первом запуске и кладёт в `localStorage` (ссылку члены совета получают в закрытом чате) — данные жильцов не попадают в публичный хостинг.
- [ ] **Step 5: Run** — Expected: PASS. **Commit** `feat: sheet loading with offline cache`

---

### Task 5: Поток подтверждения (логика экранов)

**Files:**
- Create: `src/flow.js`, `test/flow.test.js`

**Interfaces:**
- Consumes: `lookup`, `LookupResult` (Task 3).
- Produces: `createFlow(entries: Entry[])` с методами, возвращающими состояние `Screen`:
  - `submit(plate: string): Screen`, `confirm(): Screen`, `reject(): Screen`.
  - `Screen = { type: 'green', entry: Entry } | { type: 'confirm', recognized: string, candidate: Entry, index: number, total: number } | { type: 'red', recognized: string }`.
  - Правила: `exact` → `green`; `candidates` → `confirm` с первым кандидатом; `confirm()` → `green` с этим кандидатом; `reject()` → следующий кандидат, а после последнего — `red`; `none` → `red`.

- [ ] **Step 1: Write failing tests:** точный → green; один кандидат + confirm → green с его записью; два кандидата: reject → confirm индекс 1, reject → red; `index`/`total` корректны; `none` → red; `confirm()`/`reject()` вне состояния confirm не ломаются (возвращают текущий экран).
- [ ] **Step 2: Run** — Expected: FAIL. **Step 3: Implement** `createFlow` в `src/flow.js`. **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat: confirmation flow for fuzzy matches`

---

### Task 6: Интерфейс, камера и OCR

**Files:**
- Create: `index.html`, `styles.css`, `app.js`, `src/ocr.js`, `src/render.js`, `test/render.test.js`

**Interfaces:**
- Consumes: `loadEntries` (Task 4), `createFlow`, `Screen` (Task 5), `extractPlate`, `normalizePlate` (Task 1), `phoneToTel` (Task 2).
- Produces:
  - `renderScreen(screen: Screen): string` (HTML-строка; чистая функция, тестируется на Node): green — «Зарегистрирован», список «кв. N, подъезд M, статус», кнопка-ссылка «Позвонить» на каждый телефон; confirm — «Это номер X?» + распознанный номер рядом, кнопки «Да, это он» / «Нет», «2 из 3»; red — «Нет в таблице» + распознанный номер.
  - `recognize(canvas: HTMLCanvasElement): Promise<string>` в `src/ocr.js` — Tesseract.js, whitelist `АВЕКМНОРСТУХABEKMHOPCTYX0123456789`, одна строка.

- [ ] **Step 1: Write failing tests** `renderScreen`: green содержит `href="tel:+7…"` для каждого телефона и каждую квартиру; confirm содержит распознанный и предлагаемый номера и кнопки с `data-action="confirm"` и `data-action="reject"`; red содержит распознанный номер; значения из таблицы экранируются (подставной номер `<b>` не создаёт тег); запись без телефонов — без кнопки «Позвонить».
- [ ] **Step 2: Run** — Expected: FAIL. **Step 3: Implement** `renderScreen` и HTML-страницу: поток видео с задней камерой (`facingMode: 'environment'`), рамка-прицел, кнопка «Сканировать» (вырезает рамку в canvas → `recognize` → `extractPlate` → `flow.submit`), поле «ввести номер вручную», первый запуск — поле для ссылки на данные, строка «Данные обновлены: дата» (с пометкой «из кэша»). Если `extractPlate` вернул `null` — сообщение «Номер не распознан, попробуйте ещё раз или введите вручную». **Step 4: Run** `npm test` — Expected: PASS.
- [ ] **Step 5: Ручная проверка:** `npx serve .`, открыть на телефоне через HTTPS-туннель или после Task 7; навести на любой номер, убедиться, что экран результата появляется.
- [ ] **Step 6: Commit** `feat: scanner UI with camera and OCR`

---

### Task 7: PWA, офлайн, публикация и проверка на реальных фото

**Files:**
- Create: `manifest.webmanifest`, `sw.js`, `icons/` (192 и 512 px), `docs/ocr-check.md`
- Modify: `index.html`, `app.js` (регистрация service worker)

**Interfaces:**
- Consumes: всё из Task 1–6.

- [ ] **Step 1:** `manifest.webmanifest` (название «Парковка», `display: standalone`, тёмная тема, иконки) и `sw.js`: кэшировать оболочку (html/css/js/src/Tesseract.js и его языковые данные — положить локально в `vendor/`), сеть для CSV не перехватывать.
- [ ] **Step 2: Опубликовать** на статический HTTPS-хостинг (например GitHub Pages) — без данных жильцов в репозитории. Проверить установку «На экран Домой» на Android и iPhone Safari.
- [ ] **Step 3: Проверка офлайна:** после первой загрузки включить авиарежим — страница открывается, поиск по кэшу работает, видна дата обновления.
- [ ] **Step 4: Проверка OCR на 20–30 реальных фото номеров** (день/вечер, угол): записать в `docs/ocr-check.md` долю точного распознавания, долю «предложено похожее» и долю провалов. Если точное+похожее ниже 80% — улучшить предобработку кадра (градации серого, контраст, увеличение) и повторить; если не помогает — вернуться к варианту B из дизайна.
- [ ] **Step 5: Commit** `feat: PWA shell, offline cache, ocr check`
