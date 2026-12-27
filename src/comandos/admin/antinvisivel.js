import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { getAntiInvisivel, setAntiInvisivel } from "../../filtros/mensagem_invisivel.js";

export default {
  nome: "antinvisivel",
  aliases: ["antiinvisivel", "antimsgoculta", "antighost"],
  soGrupo: true,
  desc: "Liga/desliga o detector de mensagens invisíveis (aparecem para membros mas ficam ocultas pra admins). Quando detectado, o bot alerta os admins.",

  async executar(ctx) {
    if (!ctx.eGrupo) return ctx.reply(__rmd_wrap("🩷 Este comando só funciona em grupos."));
    if (!ctx.eAdminGrupo && !ctx.eAdminBot && !ctx.eDono)
      return ctx.reply(__rmd_wrap("🩷 Apenas *admins* podem configurar isso."));

    const arg = (ctx.args[0] || "").toLowerCase();
    const atual = getAntiInvisivel(ctx.jid);
    let novo;
    if (arg === "1") novo = true;
    else if (arg === "0") novo = false;
    else novo = !atual;

    setAntiInvisivel(ctx.jid, novo);
    const estado = novo ? "✅ *ATIVADO*" : "❌ *DESATIVADO*";
    const descr = novo
      ? "Mensagens com texto invisível ou padding oculto serão sinalizadas aos admins."
      : "Detecção de mensagens invisíveis desligada.";

    return ctx.reply(__rmd_wrap(
      `╭── 👻 *ANTI-MENSAGEM INVISÍVEL* ──╮\n` +
      `┃\n` +
      `├› Estado: ${estado}\n` +
      `┃\n` +
      `├› ${descr}\n` +
      `┃\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
  },
};
