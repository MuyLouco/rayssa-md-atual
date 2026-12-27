import { wrapReply as __rmd_wrap } from "../nucleo/ui_visual.js";
import { registrarFlood, contarFlood, limparFlood, getConfig } from "../banco/db.js";


// ════════════════════════════════════════════════════════ \\
//           RAYSSA MD — middlewares/flood.js             \\
//   Anti-flood/spam genérico — usado por handler de cmds.  \\
//   Conta QUALQUER mensagem real (texto, mídia, fig, etc). \\
// ════════════════════════════════════════════════════════ \\



// Mapa de avisos (em memória) para não spammar aviso de flood
const _avisou = new Map();

function verificarFlood(ctx) {
  if (!ctx) return false;
  if (ctx.eDono || ctx.eAdminBot) return false;       // imunes
  // Se o ctx expõe eMensagem, respeitamos. Caso contrário, conta tudo.
  if (ctx.eMensagem === false) return false;

  const max    = parseInt(getConfig("flood_max", "5"));
  const janela = parseInt(getConfig("flood_tempo", "5000")); // ms

  registrarFlood(ctx.autorNumber);
  limparFlood(janela);

  const count = contarFlood(ctx.autorNumber, janela);

  if (count >= max) {
    const agora    = Date.now();
    const ultimoAv = _avisou.get(ctx.autorNumber) || 0;

    if (agora - ultimoAv > 10_000) {
      _avisou.set(ctx.autorNumber, agora);
      ctx.reply(__rmd_wrap(
        `🩷 *Anti-Flood Rayssa*\n\n` +
        `⚠️ Você está enviando mensagens muito rápido!\n` +
        `Aguarde alguns segundos antes de continuar.`
      )).catch(() => {});
    }
    return true; // bloqueado
  }
  return false;
}

export { verificarFlood };
