import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { isFigbanAtivo, setFigbanAtivado, getFigban } from "../../sistemas/figban.js";
import { parseBin } from "../../ajudantes/bin_toggle.js";

// ════════════════════════════════════════════════════════ \\
//   !banfig / !figban — liga/desliga sistema figban       \\
// ════════════════════════════════════════════════════════ \\

export default {
  nome: "banfig",
  aliases: ["figban"],
  soGrupo: true,
  executar: async (ctx) => {
    if (!ctx.eAdminBot && !ctx.eAdminGrupo && !ctx.eDono)
      return ctx.reply(__rmd_wrap("🛡️ Este comando é exclusivo para administradores."));

    const arg     = ctx.args[0];
    const parsed  = parseBin(arg);
    const atualOn = isFigbanAtivo(ctx.jid);
    const cfg     = getFigban(ctx.jid);
    const temFig  = !!(cfg && cfg.sha256);
    const p       = ctx.prefixo;

    if (parsed === null) {
      return ctx.reply(__rmd_wrap(
        `╭── 🚫 *FIGBAN* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Use: ${p}banfig *1*  (ativar)\n` +
        `├›      ${p}banfig *0*  (desativar)\n` +
        `├› Estado atual: ${atualOn ? "✅ Ativo" : "❌ Inativo"}\n` +
        `├› Figurinha cadastrada: ${temFig ? "✅" : "❌"}\n` +
        `┃\n` +
        `├› 📖 *Manual:*\n` +
        `├› Permite que admins do grupo\n` +
        `├› banam um usuário marcando a\n` +
        `├› mensagem dele com a figurinha\n` +
        `├› cadastrada via *${p}addfigban*.\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }
    if (parsed === undefined) {
      return ctx.reply(__rmd_wrap(`🩷 Use *${p}banfig 1* ou *${p}banfig 0*.`));
    }

    if (parsed && !temFig) {
      return ctx.reply(__rmd_wrap(
        `🩷 Cadastre a figurinha antes com *${p}addfigban* (marcando a fig).`
      ));
    }

    setFigbanAtivado(ctx.jid, parsed);
    return ctx.reply(__rmd_wrap(
      `╭── 🚫 *FIGBAN* ┣━━━━━━━━━━━━━━╮\n` +
      `├› Estado: ${parsed ? "✅ Ativado" : "❌ Desativado"}\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
  },
};
