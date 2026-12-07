export type WorkerState = {
  phase: string;
  status: string;
  running: boolean;
  hashrate: number;
  accepted: number;
  rejected: number;
  threads: number;
  error?: string;
};

export interface MinerAdapter {
  start(event: MouseEvent): Promise<void>;
  stop(reason?: string): void;
  onHashrate(listener: (rate: number) => void): void;
  onShare(listener: (accepted: boolean) => void): void;
  onState(listener: (state: WorkerState) => void): void;
}

type RxState = WorkerState & { error?: { message?: string } | null };
type RxInstance = {
  state: RxState;
  on(name: string, listener: (value: any) => void): () => void;
  start(event: MouseEvent): boolean;
  stop(reason?: string): void;
};

declare global {
  interface Window {
    RandomXEmbed?: {
      create(config: Record<string, unknown>): RxInstance;
    };
  }
}

let engineLoad: Promise<void> | undefined;
function loadEngine(): Promise<void> {
  if (window.RandomXEmbed) return Promise.resolve();
  if (!engineLoad) engineLoad = new Promise<void>((resolve, reject) => {
    if (!('WebAssembly' in window) || !('Worker' in window)) {
      reject(new Error('Этот браузер не поддерживает WebAssembly или Web Workers.'));
      return;
    }
    const script = document.createElement('script');
    script.src = `${import.meta.env.BASE_URL}vendor/embed.js`;
    script.onload = () => window.RandomXEmbed ? resolve() : reject(new Error('Движок RandomX не загрузился.'));
    script.onerror = () => reject(new Error('Файлы WASM-движка заблокированы или недоступны.'));
    document.head.append(script);
  }).catch(error => { engineLoad = undefined; throw error; });
  return engineLoad!;
}

export class RxMinerAdapter implements MinerAdapter {
  private rx?: RxInstance;
  private generation = 0;
  private previousAccepted = 0;
  private previousRejected = 0;
  private hashListeners: Array<(rate: number) => void> = [];
  private shareListeners: Array<(accepted: boolean) => void> = [];
  private stateListeners: Array<(state: WorkerState) => void> = [];

  onHashrate(listener: (rate: number) => void): void { this.hashListeners.push(listener); }
  onShare(listener: (accepted: boolean) => void): void { this.shareListeners.push(listener); }
  onState(listener: (state: WorkerState) => void): void { this.stateListeners.push(listener); }

  private emit(state: WorkerState): void {
    this.hashListeners.forEach(listener => listener(state.hashrate));
    for (let i = this.previousAccepted; i < state.accepted; i++) this.shareListeners.forEach(listener => listener(true));
    for (let i = this.previousRejected; i < state.rejected; i++) this.shareListeners.forEach(listener => listener(false));
    this.previousAccepted = state.accepted;
    this.previousRejected = state.rejected;
    this.stateListeners.forEach(listener => listener(state));
  }

  async start(event: MouseEvent): Promise<void> {
    const session = ++this.generation;
    const poolUrl = import.meta.env.VITE_POOL_URL || '';
    const wallet = import.meta.env.VITE_WALLET || '';
    const [pool, portText] = poolUrl.split(':');
    if (!pool || !portText || !wallet || wallet === 'YOUR_MONERO_WALLET' || import.meta.env.VITE_ALGO !== 'rx/0') {
      throw new Error('Укажите VITE_POOL_URL, VITE_WALLET и VITE_ALGO=rx/0.');
    }
    const cores = navigator.hardwareConcurrency || 0;
    if (cores < 2) throw new Error('Браузер сообщает меньше двух ядер: лимит 50% соблюсти нельзя.');
    const maxFromEnv = Number(import.meta.env.VITE_THREADS_MAX || '32');
    const threads = Math.min(32, Number.isFinite(maxFromEnv) ? Math.max(1, Math.floor(maxFromEnv)) : 32,
      Math.max(1, Math.floor(cores * 0.5)));
    await loadEngine();
    if (session !== this.generation) return;
    this.rx?.stop();
    this.previousAccepted = 0;
    this.previousRejected = 0;
    const proxy = `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/bridge`;
    const rx = window.RandomXEmbed!.create({
      wallet, pool, port: Number(portText), proxy, routeQuery: false,
      workerName: import.meta.env.VITE_WORKER_NAME || 'browser-demo',
      mode: 'light', replicas: 0, workload: 50, maxThreads: threads,
      memoryCap: 2, assetBase: `${location.origin}${import.meta.env.BASE_URL}vendor/`, headless: true
    });
    this.rx = rx;
    rx.on('state', (state: RxState) => {
      if (session !== this.generation) return;
      this.emit({ phase: state.phase, status: state.status, running: state.running,
        hashrate: Number(state.hashrate || 0), accepted: Number(state.accepted || 0),
        rejected: Number(state.rejected || 0), threads: Number(state.threads || threads),
        error: state.error?.message });
    });
    rx.on('consent-request', (request: { accept: () => boolean }) => {
      if (session === this.generation && !document.hidden) request.accept();
    });
    if (!rx.start(event)) throw new Error('Запуск отклонён браузером. Нажмите кнопку ещё раз.');
  }

  stop(reason = 'Остановлено пользователем'): void {
    ++this.generation;
    this.rx?.stop(reason);
    this.rx = undefined;
    this.emit({ phase: 'stopped', status: reason, running: false, hashrate: 0,
      accepted: this.previousAccepted, rejected: this.previousRejected, threads: 0 });
  }
}
