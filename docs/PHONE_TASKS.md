# Милена — възлагане на задачи от ChatGPT (първи инкремент)

**Само частна симулация.** Тази версия приема и пази чернови, не звъни и не чете Shopify. Не е внедрена или свързана с ChatGPT. Не използвайте реални поръчки или клиентски данни. Не променяйте текущите фийдове, Shopify или автоматичната опашка.

## Проверена граница на API

- `POST /api/phone/tasks/drafts` — синтетичен идентификатор `TEST-...`, тип задача, уникален `request_id`. Повторението със същите аргументи връща същата чернова; промяна на аргументите със същия request ID връща 409.
- `GET /api/phone/tasks/drafts/{task_id}` — статус на черновата. Резултатът изрично има `dialed: false`, `requires_review: true`.
- Разрешени типове: `shipping_update`, `order_confirmation`, `delivery_coordination`, `availability_update`, `callback`. Свободен текст, телефони и действителни номера на поръчки се отхвърлят.
- Отделен token само за чернови; не преизползвайте `PHONE_API_TOKEN`. Публичното демо и pilot режимът винаги връщат 404. При липса на флага API е изключено. Записите са отделно в SQLite, с atomic idempotency, 24-часов срок на достъп, изтриване при следваща операция и лимит 1000 чернови.

В частната симулационна инстанция задайте `PHONE_TASK_DRAFTS=enabled` и `PHONE_TASK_TOKEN` със самостоятелен случаен секрет от поне 32 байта. HTTPS и защитен мрежов вход; token само в secret manager, не в чата или репозитория. Примерен request body:

```json
{"order_ref":"TEST-001","purpose":"shipping_update","request_id":"sample_request_0001"}
```

Проверка:

```bash
PYTHONPATH=patches/worker python -m unittest phone.test_task_drafts phone.test_phone -v
```

## Следващи стъпки преди реален разговор

1. Отделен авторизиран ChatGPT connector (MCP с OAuth/лична идентичност), само draft scope; потвърдете наличността в акаунта и регистрирайте endpoint в staging. Съпоставяне между ChatGPT identity и Hub RBAC, не доверявайте самоличност от input.
2. Операторски екран за преглед на задачите и избор на точната Shopify поръчка. Валидирайте факта за изпращане от Hub/Sendway, не приемайте генериран текст като доказателство за статус. Преглед на точния текст и получател, отделно одобрение и audit trail. Съхранявайте минимален набор данни.
3. Упълномощеното действие за реален разговор да създава отделна задача в съществуващата опашка, проверява актуална поръчка, opt-out, часови прозорец, лимити, състояние и защита от повторение. Режимите след доставка и преди доставка имат различни условия; не заобикаляйте съществуващите preflight проверки с промяна на `skip`.
4. Provider callback: структуриран резултат + необходимост от служител. Без Shopify writes. Без запис по подразбиране. Първо синтетични тестове, после изрично одобрен разговор на собствен номер. Не разрешавайте реални клиентски разговори преди пилот.

Локалният MCP transport е описан по-долу. OAuth и публичен маршрут към Hub не са добавени; те изискват отделна проверка и внедряване на staging. Това е реална основа за тест на draft intake, а не готова интеграция.

## Инкремент 2 — локален MCP bridge (stdio, само тест)

Добавени са `create_milena_test_draft` и `get_milena_test_draft`. Първият създава само синтетична чернова за човешки преглед; вторият чете по върнатия ID. Структурираният резултат съдържа изрично `dialed: false`, `requires_review: true`. MCP клиентът не получава токена, не разполага с инструмент за набиране и не може да предава реална Shopify поръчка или свободен текст за разговор към API. При timeout няма автоматично повторение; повторете със същия request_id само ако е необходимо.

В отделна локална Python 3.12 среда инсталирайте зависимостите от PHONE.md и `mcp==1.29.0`. Настройте `PHONE_MODE=simulation`, `PHONE_TASK_DRAFTS=enabled`, `PHONE_MCP_LOCAL=enabled`, `PHONE_MCP_API_PORT=8721` и отделния `PHONE_TASK_TOKEN` чрез защитена среда. Не задавайте PHONE_DEMO. Използвайте отделен временен `PHONE_DIR` с ограничени права; без ключове за ElevenLabs/Shopify. Стартирайте частния FastAPI с `--host 127.0.0.1 --port 8721 --no-access-log`. Локалният MCP клиент стартира `PYTHONPATH=patches/worker python -m phone.mcp_tasks` чрез stdio, със същия draft token от своя secret manager. Няма MCP HTTP listener. Bridge-ът работи само към loopback, не следва redirects и не ползва HTTP proxy от средата.

```bash
PYTHONPATH=patches/worker python -m unittest phone.test_mcp_tasks phone.test_task_drafts phone.test_phone -v
```

Проверката стартира истински local FastAPI HTTP listener на случаен свободен порт и MCP subprocess; SDK клиентът извършва initialize, list tools, create, read, retry, conflict и невалидни заявки. Няма задача в опашката. След теста процесът и временната база се премахват.

Следваща граница: ChatGPT Plugins → Add custom MCP server, само ако акаунтът го позволява. За частен тест проучете Secure MCP Tunnel към stdio; иначе отделен HTTPS Streamable HTTP endpoint със стандартна OAuth защита, identity mapping и RBAC. Не публикувайте локалния токен или незащитен bridge. Връзката към ChatGPT, човешкото одобрение и реалната опашка още не са внедрени. За справка: https://developers.openai.com/plugins/deploy/connect-chatgpt и https://developers.openai.com/plugins/concepts/mcp-server.

## Инкремент 3 — операторски преглед в Hub (частна симулация)

- В съществуващия телефонен раздел се появява таб „Задачи от ChatGPT“ само за `operator` и `admin`, при `PHONE_TASK_DRAFTS=enabled` и отделен `PHONE_TASK_REVIEW=enabled`, само в частна simulation инстанция. Няма достъп от public demo или pilot. Използва настоящия server-side proxy на Hub, без да дава draft token на браузъра.
- Табът показва фиктивната поръчка, целта, дата, срок, броя чакащи и до 100 записи (чакащите първи). Операторът може да отбележи „Прегледана“ или „Отхвърлена“ след потвърждение. Това е административен преглед, **не разрешение за телефонно обаждане**. Записва се псевдонимният Hub actor и момент на преглед, но не се връщат към MCP. Споделеният вход на Hub не доказва самоличност на конкретен служител; индивидуална автентикация остава задължителна за пилота.
- `task_reviews` е добавъчна SQLite миграция, без промяна на старите чернови. Решенията са атомарни, противоречиво повторение връща 409; същото решение е идемпотентно. При изтичане на черновата се чисти и прегледът. Повторно създаване със същия request_id в рамките на срока не нулира решението. MCP вижда draft/reviewed/dismissed и `requires_review` според състоянието; `dialed` винаги е false.
- Тестът за пълния локален протокол вече включва: MCP create → Hub worker authenticated review → MCP get. Няма промяна в Shopify и няма телефонна задача.
- За да включите в частна staging инстанция, първо следвайте отделните инструкции за защитен симулационен deployment от PHONE.md; задайте и двата флага и самостоятелните токени. Отварянето на таба изисква Hub user role. Изключването на PHONE_TASK_REVIEW скрива таба и отказва преглед. Премахването на PHONE_TASK_DRAFTS спира и intake. Не пускайте този код в production до отделно одобрение.

```bash
PYTHONPATH=patches/worker python -m unittest phone.test_task_review phone.test_mcp_tasks phone.test_task_drafts phone.test_phone -v
node --check public/phone/ui.js
node patches/worker/phone/test-review-ui.cjs
# Optional real browser test (requires a working Chromium executable and Playwright):
PHONE_CHROMIUM_EXECUTABLE=/path/to/chromium PYTHONPATH=patches/worker python -m unittest phone.test_review_ui -v
```

Следващата стъпка е частен endpoint или Secure MCP Tunnel, проверка на поддръжката в ChatGPT акаунта и лични права. Публичният sandbox не е подходящ за общата опашка от задачи. Интеграцията в акаунта на ChatGPT и публикуването на staging не се считат за завършени от локалния тест.
