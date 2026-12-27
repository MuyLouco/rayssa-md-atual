
import { spawn } from 'node:child_process';

const child = spawn(
  process.execPath,
  ['src/index.js'],
  {
    cwd: '/home/container',
    env: process.env,
    stdio: 'inherit'
  }
);

console.log(`[START] Rayssa MD: PID ${child.pid}`);

child.on('error', err => {
  console.error('[ERRO] Rayssa MD:', err.message);
});

function stopAll() {
  child.kill('SIGTERM');
}

process.on('SIGTERM', stopAll);
process.on('SIGINT', stopAll);