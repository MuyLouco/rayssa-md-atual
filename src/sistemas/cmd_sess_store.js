// ════════════════════════════════════════════════════════
//   RAYSSA MD — sistemas/cmd_sess_store.js
//   Singleton de Maps de sessão para comandos que são
//   importados tanto estaticamente (bot.js) quanto
//   dinamicamente pelo handler (?v=timestamp).
//   Importar este módulo pelo mesmo URL garante que todos
//   compartilham as mesmas instâncias de Map.
// ════════════════════════════════════════════════════════

export const _agdSess       = new Map(); // agendagp_cmd.js
export const _pack2Sess     = new Map(); // pack2.js
export const _pack3Sess     = new Map(); // pack3.js
export const _copaSess      = new Map(); // copa.js
export const _meubotSess    = new Map(); // meubot.js
export const _transferSess  = new Map(); // transferirsaldo.js
export const _playSess      = new Map(); // play.js
export const _juntarPackSess = new Map(); // setpack.js / addpack.js (pack de destino em construção)
