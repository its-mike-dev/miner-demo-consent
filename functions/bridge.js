import { connect } from 'cloudflare:sockets';

export async function onRequest(context) {
  const request = context.request;
  if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('WebSocket required', { status: 426 });
  const origin = request.headers.get('Origin');
  if (!origin || new URL(origin).host !== new URL(request.url).host) return new Response('Origin denied', { status: 403 });

  const match = /^([a-z0-9.-]+):([1-9][0-9]{1,4})$/i.exec(context.env.POOL_URL || '');
  if (!match || Number(match[2]) > 65535 || !context.env.WALLET) return new Response('Pool not configured', { status: 503 });

  let socket;
  try {
    socket = connect({ hostname: match[1], port: Number(match[2]) });
    await socket.opened;
  } catch {
    return new Response('Pool unavailable', { status: 502 });
  }

  const [client, server] = Object.values(new WebSocketPair());
  server.accept();
  const writer = socket.writable.getWriter();
  let pending = Promise.resolve();
  let loggedIn = false;
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    try { server.close(1000, 'Session ended'); } catch { /* already closed */ }
    try { socket.close(); } catch { /* already closed */ }
  };

  server.addEventListener('message', (event) => {
    if (typeof event.data !== 'string' || event.data.length > 8192) { close(); return; }
    let message;
    try { message = JSON.parse(event.data); } catch { close(); return; }
    if (!message || typeof message !== 'object') { close(); return; }
    if (message.method === 'login') {
      if (loggedIn || message.params?.login !== context.env.WALLET ||
          !Array.isArray(message.params?.algo) || message.params.algo.length !== 1 || message.params.algo[0] !== 'rx/0') {
        close(); return;
      }
      loggedIn = true;
    } else if (!loggedIn || !['submit', 'keepalived'].includes(message.method)) {
      close(); return;
    }
    pending = pending.then(() => writer.write(new TextEncoder().encode(JSON.stringify(message) + '\n'))).catch(close);
  });
  server.addEventListener('close', close);
  server.addEventListener('error', close);

  context.waitUntil((async () => {
    const reader = socket.readable.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    try {
      while (!closed) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        if (buffer.length > 65536) break;
        let end;
        while ((end = buffer.indexOf('\n')) >= 0) {
          const line = buffer.slice(0, end).trim();
          buffer = buffer.slice(end + 1);
          if (line) server.send(line);
        }
      }
    } catch { /* pool or client disconnected */ }
    close();
  })());

  return new Response(null, { status: 101, webSocket: client });
}
