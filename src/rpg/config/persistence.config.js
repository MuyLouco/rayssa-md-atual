// ════════════════════════════════════════════════════════
//   RPG — config/persistence.config.js
//   Config de persistência do RPG em SQLite.
// ════════════════════════════════════════════════════════

export const persistenceConfig = {
  backups: {
    enabled: true,
    maxBackups: 20,
    keepCriticalBackups: true,
    autoCleanup: true,
    // Cria backup automático no máximo 1x por este intervalo, em operações críticas.
    minIntervalMs: 5 * 60 * 1000,
  },

  // Operações que exigem salvamento IMEDIATO (F2.010 §35), sem debounce.
  criticalSaveDebounceMs: 0,
  // Demais alterações (ex.: leitura que cria jogador padrão) podem usar debounce curto.
  batchSaveDebounceMs: 400,

  currentVersion: 2,
};

export default persistenceConfig;
