import './styles.css';
import { RxMinerAdapter, type WorkerState } from './miner';
import { startButton, stopButton, showMessage, showState, showUptime } from './ui';

type Battery = { charging: boolean; addEventListener(name: 'chargingchange', callback: () => void): void };
type BatteryNavigator = Navigator & { getBattery?: () => Promise<Battery> };

const miner = new RxMinerAdapter();
let battery: Battery | undefined;
let activeSince: number | undefined;
let lastState: WorkerState = { phase: 'idle', status: 'Не запущен', running: false, hashrate: 0, accepted: 0, rejected: 0, threads: 0 };
const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

function blockedReason(): string | undefined {
  if (mobile) return 'На мобильных устройствах майнинг по умолчанию отключён.';
  if (document.hidden) return 'Вкладка скрыта. Вернитесь к ней для запуска.';
  if (!battery) return 'Браузер не сообщает состояние батареи: запуск отключён.';
  if (!battery.charging) return 'Устройство работает от батареи. Майнинг приостановлен.';
  if ((navigator.hardwareConcurrency || 0) < 2) return 'Для ограничения нагрузки нужны минимум два доступных ядра.';
  if (!import.meta.env.VITE_WALLET || import.meta.env.VITE_WALLET === 'YOUR_MONERO_WALLET') return 'Укажите свой XMR-кошелёк в VITE_WALLET.';
  return undefined;
}

function refreshPolicy(): void {
  const reason = blockedReason();
  if (reason && (lastState.running || !stopButton.disabled)) miner.stop(reason);
  if (reason) {
    startButton.disabled = true;
    showMessage(reason);
  } else if (stopButton.disabled) {
    startButton.disabled = false;
  }
}

miner.onState(state => {
  lastState = state;
  showState(state);
  if (state.phase === 'mining' && activeSince === undefined) activeSince = Date.now();
  if (!state.running) activeSince = undefined;
  refreshPolicy();
});

startButton.addEventListener('click', async event => {
  const reason = blockedReason();
  if (reason) { showMessage(reason); return; }
  startButton.disabled = true;
  stopButton.disabled = false;
  showMessage('Загрузка WASM-движка…');
  try { await miner.start(event); }
  catch (error) {
    miner.stop(error instanceof Error ? error.message : 'Не удалось запустить майнер.');
  }
});
stopButton.addEventListener('click', () => miner.stop());
document.addEventListener('visibilitychange', refreshPolicy);
window.addEventListener('pagehide', () => miner.stop('Страница закрыта'));
setInterval(() => showUptime(activeSince ? Math.floor((Date.now() - activeSince) / 1000) : 0), 1000);

showState(lastState);
refreshPolicy();
const getBattery = (navigator as BatteryNavigator).getBattery;
if (getBattery) {
  getBattery.call(navigator).then(result => {
    battery = result;
    battery.addEventListener('chargingchange', refreshPolicy);
    refreshPolicy();
  }).catch(() => refreshPolicy());
}
