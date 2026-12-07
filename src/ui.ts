import type { WorkerState } from './miner';

const element = (id: string): HTMLElement => {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing UI element: ${id}`);
  return found;
};

export const startButton = element('start') as HTMLButtonElement;
export const stopButton = element('stop') as HTMLButtonElement;

export function showMessage(message: string): void { element('message').textContent = message; }

export function showState(state: WorkerState): void {
  element('status').textContent = state.phase === 'mining' ? 'Майнинг' :
    state.phase === 'error' ? 'Ошибка' : state.phase === 'stopped' ? 'Остановлен' :
    state.phase === 'idle' ? 'Не запущен' : 'Подключение';
  element('status-pill').classList.toggle('active', state.phase === 'mining');
  element('status-pill').classList.toggle('error', state.phase === 'error');
  element('worker').textContent = `Воркер: ${state.phase === 'mining' ? 'активен' : state.phase === 'error' ? 'ошибка' : 'ожидание'}`;
  element('hashrate').innerHTML = `${state.hashrate.toFixed(1)} <small>H/s</small>`;
  element('accepted').textContent = String(state.accepted);
  element('rejected').textContent = String(state.rejected);
  element('total').textContent = String(state.accepted + state.rejected);
  showMessage(state.error || state.status);
  stopButton.disabled = !state.running && !['connecting', 'initializing', 'loading', 'reconnecting', 'mining'].includes(state.phase);
  startButton.disabled = !stopButton.disabled;
}

export function showUptime(seconds: number): void {
  const minutes = Math.floor(seconds / 60);
  element('uptime').textContent = `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}
