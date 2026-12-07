import { existsSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function createConfig(env) {
  const pool = env.VITE_POOL_URL || '';
  const wallet = env.VITE_WALLET || '';
  const algo = env.VITE_ALGO || 'rx/0';
  const name = env.CF_PAGES_PROJECT || 'consent-miner-demo';
  if (!/^[a-z0-9.-]+:[1-9][0-9]{1,4}$/.test(pool) || Number(pool.split(':').at(-1)) > 65535) throw new Error('VITE_POOL_URL must be host:port');
  if (!/^[1-9A-HJ-NP-Za-km-z]{95}$|^[1-9A-HJ-NP-Za-km-z]{106}$/.test(wallet)) throw new Error('Set a real VITE_WALLET');
  if (algo !== 'rx/0') throw new Error('Only RandomX rx/0 is supported');
  if (!/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/.test(name)) throw new Error('Invalid CF_PAGES_PROJECT');
  return `name = ${JSON.stringify(name)}\ncompatibility_date = "2026-12-07"\npages_build_output_dir = "./dist"\n\n[vars]\nPOOL_URL = ${JSON.stringify(pool)}\nWALLET = ${JSON.stringify(wallet)}\n`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (existsSync('.env')) process.loadEnvFile('.env');
  writeFileSync('wrangler.toml', createConfig(process.env));
  console.log('Created local wrangler.toml');
}
