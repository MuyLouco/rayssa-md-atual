import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { missingDependencies } from './ensure-dependencies.js';

const root = fileURLToPath(new URL('../', import.meta.url));
let stopping = false;
let child = null;

function stopAll(signal) {
  if (stopping) return;
  stopping = true;
  if (child && child.exitCode === null && child.signalCode === null) child.kill(signal);
}
process.on('SIGTERM', () => stopAll('SIGTERM'));
process.on('SIGINT', () => stopAll('SIGINT'));

function run(command, args) {
  return new Promise((resolve, reject) => {
    child = spawn(command, args, { cwd: root, env: process.env, stdio: 'inherit' });
    child.once('error', reject);
    child.once('exit', (code, signal) => resolve({ code, signal }));
  }).finally(() => { child = null; });
}

async function main() {
  const missing = missingDependencies(root);
  if (missing.length) {
    console.log(`[START] ${missing.length} dependências ausentes ou fora da versão esperada; instalando pelo package-lock.json...`);
    // Instala apenas dependências. Não modifica arquivos de configuração,
    // banco, sessão do WhatsApp ou as permissões de scripts do npm.
    const result = await run('npm', ['ci', '--omit=dev', '--no-fund']);
    if (stopping) return 0;
    if (result.code !== 0) throw new Error(`npm ci falhou: código=${result.code}, sinal=${result.signal}`);
    const remaining = missingDependencies(root);
    if (remaining.length) throw new Error(`Ainda faltam ${remaining.length} dependências obrigatórias após npm ci.`);
  }
  if (stopping) return 0;
  console.log('[START] Dependências disponíveis; iniciando Rayssa MD.');
  const result = await run(process.execPath, ['src/index.js']);
  console.log(`[START] Processo Rayssa encerrado: código=${result.code}, sinal=${result.signal}`);
  return result.code ?? (stopping ? 0 : 1);
}

main().then(code => { process.exitCode = code; }).catch(err => {
  console.error('[START] Falha na inicialização:', err.message);
  process.exitCode = 1;
});
