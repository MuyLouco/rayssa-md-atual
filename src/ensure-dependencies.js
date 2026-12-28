import { readFileSync } from 'node:fs';
import path from 'node:path';

// O painel pode iniciar uma versão recém-publicada sem node_modules.
// Valida o lockfile, incluindo dependências transitivas obrigatórias,
// sem importar módulos nem rodar scripts durante a verificação.
export function missingDependencies(root) {
  const lock = JSON.parse(readFileSync(path.join(root, 'package-lock.json'), 'utf8'));
  if (!lock.packages) throw new Error('package-lock.json sem lista de dependências.');
  const missing = [];
  for (const [rel, entry] of Object.entries(lock.packages)) {
    if (!rel.startsWith('node_modules/') || entry.dev || entry.optional || entry.devOptional || entry.link || !entry.version) continue;
    try {
      const installed = JSON.parse(readFileSync(path.join(root, rel, 'package.json'), 'utf8'));
      if (installed.version !== entry.version) missing.push(rel);
    } catch {
      missing.push(rel);
    }
  }
  return missing;
}
