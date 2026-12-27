import { spawn } from 'node:child_process';

let stopping = false;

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
  if (stopping) process.exit(1);
});

child.on('exit', (code, signal) => {
  console.log(`[START] Processo Rayssa encerrado: código=${code}, sinal=${signal}`);
  if (stopping) process.exit(code ?? 0);
});

function stopAll(signal) {
  if (stopping) return;
  stopping = true;
  console.log(`[START] Recebido ${signal}; encaminhando encerramento ao Rayssa MD...`);

  if (child.exitCode !== null || child.signalCode !== null) {
    process.exit(0);
    return;
  }

  child.kill('SIGTERM');
}

process.on('SIGTERM', () => stopAll('SIGTERM'));
process.on('SIGINT', () => stopAll('SIGINT'));
