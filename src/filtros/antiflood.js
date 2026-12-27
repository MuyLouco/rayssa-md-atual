import { wrapReply as __rmd_wrap } from "../nucleo/ui_visual.js";
import { getAntifloodModo, getConfig, registrarFlood, contarFlood, limparFlood, resetarFlood } from "../banco/db.js";
import { aplicarPunicao } from "../ajudantes/anti_helpers.js";


// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — filtros/antiflood.js                    \\
//   Conta QUALQUER mensagem real (texto/midia/etc).       \\
// ════════════════════════════════════════════════════════ \\




const _floodAviso = new Map();

async function checkAntiFlood(ctx) {
  const modo = getAntifloodModo();
  if (modo === "off") return false;
  if (ctx.eDono || ctx.eAdminBot) return false;
  if (!ctx.eMensagem) return false;            // só envio real

  const max    = parseInt(getConfig("flood_max",   "5"));
  const janela = parseInt(getConfig("flood_tempo", "5000"));

  registrarFlood(ctx.autorNumber);
  limparFlood(janela);
  const count = contarFlood(ctx.autorNumber, janela);
  if (count < max) return false;

  // Em PV: só avisa
  if (!ctx.eGrupo) {
    const agora = Date.now();
    if (agora - (_floodAviso.get(ctx.autorNumber) || 0) > 10_000) {
      _floodAviso.set(ctx.autorNumber, agora);
      ctx.reply(__rmd_wrap("🩷 *Anti-Flood:* aguarde alguns segundos antes de enviar novas mensagens.")).catch(() => {});
    }
    return true;
  }

  resetarFlood(ctx.autorNumber);
  await aplicarPunicao(ctx, modo, `Flood (${count} msgs em ${janela}ms).`, "ANTI-FLOOD");
  return true;
}

export { checkAntiFlood };
