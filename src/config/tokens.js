// ════════════════════════════════════════════════════════
//   RAYSSA MD — src/config/tokens.js
//   Tokens e chaves de API centralizados.
//   Segredos são lidos do ambiente e nunca ficam versionados.
// ════════════════════════════════════════════════════════

// SystemZone — API usada pelos comandos de IA (!nano, !nano2, !ia / menção ao bot)
export const SYS_API_BASE = 'https://systemzone.store'
export const SYS_API_KEY  = 'freekey'   // <- troque pela sua apikey paga se tiver uma

// CloudPanel — Integrações & Tokens (controle remoto do servidor)
// Gere em: https://console.cloudpaniel.com.br  (aba Integrações)
// O token aparece UMA vez só — guarde direito.
export const CPK_TOKEN = 'cpk_xxxxxxxxxxxxxxxxxxx'     // <- cole seu token cpk_ aqui
export const CPK_BASE  = 'https://console.cloudpaniel.com.br'
export const CPK_SERVE_ID = 'bot_mpq3d05g_qioclf'      // <- serveId do bot no painel

// Compatibilidade com comandos antigos que ainda importam TOKEN_CP.
export const TOKEN_CP = CPK_TOKEN;
