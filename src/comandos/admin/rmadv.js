import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { removeOneWarn, getWarns, getConfig, clearWarns, clearWarnsGroup, listWarnsByGroup } from "../../banco/db.js";




export default {
  nome: "rmadv",
  aliases: ["rvadv", "removeradv", "retiradv", "rmadvs"],
  soGrupo: true,

  executar: async (ctx) => {
    const args=(ctx.args||[]).map(x=>String(x));
    const allFlag=args.some(x=>x.toLowerCase()==="all");
    const argsSemAll=args.filter(x=>x.toLowerCase()!=="all");

    // @usuario tem prioridade; se não houver @, a citação funciona normalmente.
    const alvo = ctx.getAlvo(argsSemAll);

    // !rmadv all sem alvo/citação = zera TODA a lista do grupo.
    if(allFlag && !alvo){
      const antes=listWarnsByGroup(ctx.jid);
      const totalUsuarios=antes.length;
      const totalAdvs=antes.reduce((s,x)=>s+Number(x.total||0),0);

      if(totalAdvs===0)
        return ctx.reply(__rmd_wrap("🩷 Este grupo não possui advertências para remover."));

      clearWarnsGroup(ctx.jid);
      return ctx.reply(__rmd_wrap(
        `╭── ✅ *ADVS DO GRUPO ZERADAS* ┣━━━━━━━━━━━━━━╮\n` +
        `├› 👥 Usuários limpos: *${totalUsuarios}*\n` +
        `├› ⚠️ Advertências removidas: *${totalAdvs}*\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    if(!alvo)
      return ctx.reply(__rmd_wrap(
        `🩷 Use:\n` +
        `• ${ctx.prefixo}rmadv @usuario — remove 1\n` +
        `• ${ctx.prefixo}rmadv @usuario all — zera o usuário\n` +
        `• Cite uma mensagem e use ${ctx.prefixo}rmadv all\n` +
        `• ${ctx.prefixo}rmadv all — zera o grupo inteiro`
      ));

    const antes=getWarns(alvo.numero,ctx.jid).length;
    if(antes===0){
      return ctx.conn.sendMessage(ctx.jid,{
        text:`🩷 @${alvo.numero} _(${alvo.nome})_ não possui advertências.`,
        mentions:alvo.mention,
      },{quoted:ctx.msg});
    }

    const max=parseInt(getConfig("warn_max","3"));

    if(allFlag){
      clearWarns(alvo.numero,ctx.jid);
      return ctx.conn.sendMessage(ctx.jid,{
        text:
          `╭── ✅ *ADVS ZERADAS* ┣━━━━━━━━━━━━━━╮\n` +
          `├› 👤 @${alvo.numero} _(${alvo.nome})_\n` +
          `├› 🧹 Removidas: *${antes}*\n` +
          `├› 📊 Advertências: *0/${max}*\n` +
          `╰┣━━━━━━━━━━━━━━╯`,
        mentions:alvo.mention,
      },{quoted:ctx.msg});
    }

    removeOneWarn(alvo.numero,ctx.jid);
    const depois=getWarns(alvo.numero,ctx.jid).length;

    await ctx.conn.sendMessage(ctx.jid,{
      text:
        `╭── ✅ *ADV REMOVIDA* ┣━━━━━━━━━━━━━━╮\n` +
        `├› 👤 @${alvo.numero} _(${alvo.nome})_\n` +
        `├› 📊 Advertências: *${depois}/${max}*\n` +
        `╰┣━━━━━━━━━━━━━━╯`,
      mentions:alvo.mention,
    },{quoted:ctx.msg});
  },
};
