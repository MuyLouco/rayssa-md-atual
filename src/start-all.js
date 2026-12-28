import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
let stopping = false;
const child = spawn(process.execPath, ['src/index.js'], {
  cwd: root, env: process.env, stdio: 'inherit'
});

console.log(`[START] Rayssa MD: PID ${child.pid}`);
child.on('error', err => {
  console.error('[ERRO] Rayssa MD:', err.message);
  process.exitCode = 1;
});
child.on('exit', (code, signal) => {
  console.log(`[START] Processo Rayssa encerrado: código=${code}, sinal=${signal}`);
  process.exit(code ?? (stopping ? 0 : 1));
});
function stopAll(signal) {
  if (stopping) return;
  stopping = true;
  if (child.exitCode !== null || child.signalCode !== null) return;
  child.kill(signal);
}
process.on('SIGTERM', () => stopAll('SIGTERM'));
process.on('SIGINT', () => stopAll('SIGINT'));
