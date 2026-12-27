import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { setBV2, getBV2 } from "../../banco/db.js";
import { unwrapMessageContent } from "../../ferramentas/utils.js";
import { LISTA_VARS } from "../../ajudantes/bv_vars.js";






export default {
  nome: "legendabv2", aliases: ["setlegendabv2", "bv2texto"], soGrupo: true,
  executar: async (ctx) => {
    const txt = ctx.args.join(" ").trim();
    const atual = getBV2(ctx.jid);
    if (!txt) {
      return ctx.reply(__rmd_wrap(
        `╭── 🖼️ *LEGENDA BV2* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Atual:\n├› ${atual?.mensagem || "_(padrão)_"}\n┃\n` +
        `├› Use: ${ctx.prefixo}legendabv2 <texto>\n` +
        `├› 💡 Para definir a foto: envie\n` +
        `├› uma imagem com a legenda\n` +
        `├› ${ctx.prefixo}legendabv2 <texto>\n` +
        `╰┣━━━━━━━━━━━━━━╯\n\n` +
        LISTA_VARS
      ));
    }

    // Se enviou junto de uma imagem, salva o id da imagem como referência
    let img = atual?.imagem_url || "";
    const media = unwrapMessageContent(ctx.msg.message || {});
    if (ctx.eFoto && media?.imageMessage?.url) {
      img = media.imageMessage.url;
    }
    setBV2(ctx.jid, txt, img);
    return ctx.reply(__rmd_wrap(`🩷 Legenda do *bem-vindo 2* atualizada. ✅\n\n${txt}`));
  },
};
