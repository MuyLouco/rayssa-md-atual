import { wrapReply } from "../../../nucleo/ui_visual.js";
import { PLANOS_VIP, PLANOS_VIPGP } from "../../../sistemas/vip.js";
import { MOEDA_ABREV, MOEDA_EMOJI } from "../../../sistemas/saldo.js";





const SUPORTE_NUM = String(process.env.SUPORTE_NUM || "559991412263").replace(/\D/g, "");

export default [
  // ── !beneficiosvip ── benefícios do VIP individual ─────────────────────
  {
    nome:    "beneficiosvip",
    aliases: ["benefvip", "vipbeneficios", "benvip"],
    desc:    "Mostra todos os benefícios do VIP individual",

    executar: async (ctx) => {
      const p = ctx.prefixo || "!";

      const planosTexto = PLANOS_VIP
        .map(pl => `├›   • ${MOEDA_EMOJI} *${pl.precoRC} ${MOEDA_ABREV}* — ${pl.label}`)
        .join("\n");

      const texto = [
        `╭━━━ 💎 *BENEFÍCIOS DO VIP INDIVIDUAL*`,
        `│`,
        `├› O VIP individual é o seu passe pessoal`,
        `├› para desbloquear o melhor da Rayssa MD!`,
        `│`,
        `┣━━━ 📲 *USO NO PRIVADO (PV)*`,
        `├› 🔓 Use os comandos disponíveis *diretamente no PV*`,
        `├›   do bot, sem precisar estar em nenhum grupo!`,
        `├› 🔍 Use comandos, jogos e recursos do bot, e`,
        `├›   muito mais, tudo no seu chat particular.`,
        `│`,
        `┣━━━ 🎮 *ENTRETENIMENTO E RECURSOS*`,
        `├› Jogos locais, comandos de grupo e recursos do bot`,
        `├› Alguns comandos externos estão temporariamente indisponíveis.`,
        `│`,
        `┣━━━ 🛡️ *SUPORTE E ATUALIZAÇÕES*`,
        `├› 🔄 Acesso a *todos os novos comandos VIP*`,
        `├›   assim que forem lançados`,
        `├› 💬 Suporte prioritário pelo dono`,
        `├› 🚀 Sempre novas funcionalidades em breve!`,
        `│`,
        `┣━━━ 💰 *PLANOS DISPONÍVEIS*`,
        `│`,
        planosTexto,
        `│`,
        `├› 💳 Pague com *Raycoin (RC)* — recarregue`,
        `├›   com \`${p}recarga\` e assine com \`${p}comprarvip\``,
        `│`,
        `├› 💬 Suporte wa.me/${SUPORTE_NUM}`,
        `╰› _© Muylouco Labs · Rayssa MD 🩷_`,
      ].join("\n");

      await ctx.reply(wrapReply(texto));
    },
  },

  // ── !beneficiosvipgp ── benefícios do VIP de grupo ─────────────────────
  {
    nome:    "beneficiosvipgp",
    aliases: ["benefvipgp", "vipgpbeneficios", "benvipgp", "beneficiosgp"],
    desc:    "Mostra todos os benefícios do VIP de grupo",
    soGrupo: true,

    executar: async (ctx) => {
      const p = ctx.prefixo || "!";

      const planosTexto = PLANOS_VIPGP
        .map(pl => `├›   • ${MOEDA_EMOJI} *${pl.precoRC} ${MOEDA_ABREV}* — ${pl.label}`)
        .join("\n");

      const texto = [
        `╭━━━ 👑 *BENEFÍCIOS DO VIP DE GRUPO*`,
        `│`,
        `├› Com o VIP de grupo, *todos os membros*`,
        `├› ganham acesso a comandos exclusivos!`,
        `│`,
        `┣━━━ 👥 *ACESSO PARA TODOS DO GRUPO*`,
        `├› 🔓 *Qualquer membro* pode usar os comandos`,
        `├›   VIP dentro do grupo, sem pagar nada extra`,
        `├› 🔍 Jogos, comandos e muito mais`,
        `├›   disponíveis para toda a galera!`,
        `│`,
        `┣━━━ 🎮 *ENTRETENIMENTO E RECURSOS*`,
        `├› Jogos locais, comandos de grupo e recursos do bot`,
        `├› Alguns comandos externos estão temporariamente indisponíveis.`,
        `│`,
        `┣━━━ 🛡️ *SUPORTE E ATUALIZAÇÕES*`,
        `├› 🔄 Acesso a *todos os novos comandos VIP*`,
        `├›   assim que forem lançados`,
        `├› 💬 Suporte prioritário pelo dono`,
        `├› 🚀 Sempre novas funcionalidades em breve!`,
        `│`,
        `┣━━━ 💰 *PLANOS DISPONÍVEIS*`,
        `│`,
        planosTexto,
        `│`,
        `├› 💳 Pague com *Raycoin (RC)* — recarregue`,
        `├›   com \`${p}recarga\` e assine com \`${p}comprarvipgp\``,
        `│`,
        `├› 💬 Suporte wa.me/${SUPORTE_NUM}`,
        `╰› _© Muylouco Labs · Rayssa MD 🩷_`,
      ].join("\n");

      await ctx.reply(wrapReply(texto));
    },
  },
];
