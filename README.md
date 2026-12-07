# Miner Demo

Учебный сайт с явным согласием на RandomX-майнинг в браузере. Страница статическая; для соединения WebSocket браузера с TCP Stratum-пулом нужна одна Cloudflare Pages Function (`functions/bridge.js`). Движок — [RandomX-bonanza v0.3.0](https://github.com/aa022/RandomX-bonanza), готовые WASM-файлы находятся в `public/vendor/` вместе с лицензиями.

## Ограничения

- Запуск только по кнопке. Стоп, закрытие или скрытие вкладки отключают майнер. Для возобновления нужен новый клик.
- Максимум `Math.max(1, Math.floor(navigator.hardwareConcurrency * 0.5))` потоков, дополнительно не более `VITE_THREADS_MAX` и 32. При одном доступном ядре запуск запрещён.
- На мобильных майнинг выключен. Если браузер не даёт Battery API или устройство работает от батареи, запуск запрещён; при переходе на батарею сеанс прекращается. Используйте Chromium на настольной системе с питанием от сети.
- Режим RandomX `rx/0` поддерживает только совместимые задания. MoneroOcean может выбирать монеты внутри этого алгоритма и выплачивать XMR; полноценное переключение **между алгоритмами** требует другого многoалгоритмного майнера. Обещать «самую прибыльную монету среди всех» только с этим WASM-движком нельзя.
- Кошелёк и пул, указанные как `VITE_*`, попадают в публичный JS-код. GitHub Secrets защищают их в CI, но **не делают скрытыми от посетителей**. Не используйте приватные ключи или seed-фразу.

## Локально (Arch Linux)

```bash
sudo pacman -S --needed nodejs npm git github-cli librsvg xdg-utils glib2
cd outputs/miner-demo
npm ci
cp .env.example .env
# Отредактируйте .env: VITE_WALLET должен быть вашим адресом XMR.
set -a; source .env; set +a
npm run dev:full
```

Откройте адрес, показанный Wrangler, обычно `http://localhost:8788`. Обычный `npm run dev` показывает интерфейс, но не запускает Pages Function. Для ручной сборки: `npm ci && npm run build`. Проверки: `node --test scripts/write-wrangler.test.mjs && npm run build`.

## GitHub + Cloudflare Pages

1. `git init -b main && git add . && git commit -m "Initial consent miner demo"`
2. `gh auth login` (если ещё не выполнено), затем `gh repo create miner-demo-consent --public --source=. --remote=origin --push`.
3. В Cloudflare создайте API Token с правом **Account → Cloudflare Pages → Edit**, узнайте Account ID. Установите Wrangler CLI (`npm ci` уже включает его), выполните `npx wrangler login`, затем `npx wrangler pages project create consent-miner-demo --production-branch main`.
4. Добавьте GitHub Secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `VITE_POOL_URL` (`gulf.moneroocean.stream:10001`) и `VITE_WALLET` (ваш XMR-адрес). При желании задайте GitHub Variables `CF_PAGES_PROJECT`, `VITE_WORKER_NAME`, `VITE_THREADS_MAX`.
5. `gh workflow run deploy.yml` или запушьте коммит в `main`. Дождитесь `gh run watch`. Адрес: `https://consent-miner-demo.pages.dev` при стандартном имени проекта.

GitHub Action собирает сайт, генерирует игнорируемый `wrangler.toml` из CI-переменных и публикует `dist/` вместе с Pages Function. Чтобы сменить пул, измените **один GitHub Secret** `VITE_POOL_URL`; для кошелька — `VITE_WALLET`, затем запустите workflow повторно. Мост фиксирует именно эти значения и не позволяет браузеру выбрать произвольный TCP-адрес.

## Проверка и ярлык

```bash
curl -I https://consent-miner-demo.pages.dev
rsvg-convert -w 256 -h 256 public/icon.svg -o "$HOME/.local/share/icons/miner-demo.png"
bash scripts/install-desktop.sh https://consent-miner-demo.pages.dev
```

Откройте сайт в Chromium с питанием от сети. Нажмите «Начать майнинг»: проверьте статус `Майнинг`, затем ненулевой хешрейт. Принятых шар может не быть долго из-за низкой производительности. Скрытие вкладки, отключение питания от сети и кнопка «Стоп» должны сбрасывать хешрейт в ноль. В DevTools → Network проверьте WebSocket `/bridge` и загрузку `randomx_st.wasm`. Если блокировщик режет WASM или WS, сайт покажет ошибку; для диагностики временно отключите расширение только для этого сайта.

Windows: установите Node.js 24 и Git, выполните `npm ci`, настройте `.env` и запускайте `npm run dev:full`. Для ярлыка выполните `powershell -ExecutionPolicy Bypass -File scripts/install-desktop.ps1 -Url https://consent-miner-demo.pages.dev`.

## Риски и лимиты

Доходность браузерного майнинга обычно низкая; RandomX в WebAssembly потребляет заметную память и работает медленнее нативного майнера. Антивирусы и блокировщики могут помечать WASM-майнер или WebSocket-трафик. Сравнивайте хешрейт в интерфейсе с приёмом шар в пуле, смотрите ошибки DevTools и не обещайте прибыль до реального теста.
