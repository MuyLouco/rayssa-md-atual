import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { isBanned, isPremium, countWarns } from "../../banco/db.js";
import { isDono, isAdmin } from "../../ferramentas/permissoes.js";
import { topo, base, L, H, SEP, FOOTER } from "../../ajudantes/visual.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/dono/dados.js
//   Visual System v5.0 (WA-safe)
// ════════════════════════════════════════════════════════





export default {
  nome: "dados", aliases: ["checkuser", "veruser"], soGrupo: false,
  executar: async (ctx) => {
    if (!ctx.eDono && !ctx.eAdminBot) return ctx.reply(__rmd_wrap("🩷 Apenas admins podem usar este comando."));
    const alvo = ctx.getAlvo(ctx.args);
    if (!alvo) return ctx.reply(__rmd_wrap(`🩷 Use: ${ctx.prefixo}dados <número>`));

    const ban  = isBanned(alvo.numero);
    const prem = isPremium(alvo.numero);
    const warns = ctx.eGrupo ? countWarns(alvo.numero, ctx.jid) : 0;
    const nivel =
      isDono(alvo.numero)  ? "👑 Dono"     :
      isAdmin(alvo.numero) ? "⚡ Admin Bot" :
      prem                 ? "💎 Premium"  :
      ban                  ? "🚫 Banido"   : "👤 Usuário";

    const itens = [
      `├› ◈ 📱 @${alvo.numero}`,
      `├› ◈ 📛 Nome: ${alvo.nome}`,
      `├› ◈ 🏅 Nível: ${nivel}`,
      `├› ◈ 🚫 Banido: ${ban ? "Sim ❌" : "Não ✅"}`,
      `├› ◈ 💎 Premium: ${prem ? "Sim ✅" : "Não ❌"}`,
    ];
    if (ctx.eGrupo) itens.push(`├› ◈ ⚠️ Avisos: ${warns}`);

    const txt = [
      topo("DADOS DO USUÁRIO", "🔍"),
      L(`_consulta restrita a admins/dono_`),
      base(),
      ``,
      H("📋", "INFORMAÇÕES"),
      ...itens,
      SEP,
      ``,
      FOOTER,
    ].join("\n");

    await ctx.conn.sendMessage(ctx.jid, { text: txt, mentions: alvo.mention }, { quoted: ctx.msg });
  },
};
