import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createConfig } from './write-wrangler.mjs';

const wallet = '4AEm9oe64pUY2saKdCQfSrg5Xy5N8TgGcecM8qZhcri1FSWdvJ4mFAzhfS3my4Cca7dNyZea7BRb2KannBpRBY1yGytE5fv';

test('deployment config pins the pool and wallet to server variables', () => {
  const config = createConfig({
    VITE_POOL_URL: 'gulf.moneroocean.stream:10001',
    VITE_WALLET: wallet,
    VITE_ALGO: 'rx/0',
    CF_PAGES_PROJECT: 'consent-miner-demo'
  });
  assert.match(config, /POOL_URL = "gulf\.moneroocean\.stream:10001"/);
  assert.match(config, /WALLET = "4AEm9oe/);
});

test('deployment config rejects placeholders and unsupported algorithms', () => {
  assert.throws(() => createConfig({ VITE_POOL_URL: 'gulf.moneroocean.stream:10001', VITE_WALLET: 'YOUR_MONERO_WALLET', VITE_ALGO: 'rx/0' }));
  assert.throws(() => createConfig({ VITE_POOL_URL: 'gulf.moneroocean.stream:10001', VITE_WALLET: wallet, VITE_ALGO: 'cn/r' }));
});
