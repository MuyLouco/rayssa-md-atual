import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { getGrupoTesteRayssaJid, GRUPO_TESTE_RAYSSA_INVITE } from "../../config/grupos.js";
import { logger } from "../../ferramentas/logger.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/dono/envgp.js                      \\
//   Envia a mensagem CITADA pro grupo de testes da Rayssa.   \\
//                                                             \\
//   Estratégia em 3 camadas (conforme pedido):                \\
//     1) Tenta ENCAMINHAR (forward) normalmente.               \\
//     2) Se falhar, NÃO tenta encaminhar de novo — envia o      \\
//        conteúdo "normal" (relay cru, sem marca de              \\
//        encaminhada).                                            \\
//     3) Se isso também falhar, manda o debug mais detalhado       \\
//        possível da mensagem, pra dar pra entender o motivo.       \\
// ════════════════════════════════════════════════════════ \\

function montarDebug({ destino, quotedId, participante, tipoMsg, chaves, erroForward, erroNormal }) {
  return (
    `╭━━━ 🩷 𝐄𝐍𝐕𝐆𝐏 • 𝐃𝐄𝐁𝐔𝐆\n` +
    `│\n` +
    `├› 📍 Destino (JID): ${destino || "—"}\n` +
    `├› 🆔 ID da msg citada: ${quotedId || "—"}\n` +
    `├› 👤 Participante: ${participante || "—"}\n` +
    `├› 🔠 Tipo detectado: ${tipoMsg || "—"}\n` +
    `├› 🗝️ Chaves da mensagem citada: ${chaves || "(nenhuma)"}\n` +
    `│\n` +
    `├› ❌ Erro no encaminhamento:\n├›   ${erroForward || "—"}\n` +
    `├› ❌ Erro no envio normal:\n├›   ${erroNormal || "—"}\n` +
    `│\n` +
    `├› 💡 Com isso dá pra saber se o bot está no\n` +
    `├› grupo, se o JID resolveu certo e se o tipo\n` +
    `├› de mensagem citado é suportado pelo relay.\n` +
    `│\n` +
    `╰› 🩷 Rayssa MD`
  );
}

export default {
  nome: "envgp",
  aliases: ["envgrupo", "envgptestes", "enviargp"],
  soGrupo: false,
  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(__rmd_wrap("👑 Este comando é exclusivo do meu dono."));

    if (!ctx.temCitacao || !ctx.quotedMsg) {
      return ctx.reply(__rmd_wrap(
        `╭━━━ 📡 *ENVGP*\n` +
        `├› Marque (responda) a mensagem que você\n` +
        `├› quer mandar pro grupo de testes e use\n` +
        `├› ${ctx.prefixo}envgp.\n` +
        `│\n` +
        `╰› 🩷 Rayssa MD`
      ));
    }

    let grupoJid = null;
    try { grupoJid = await getGrupoTesteRayssaJid(ctx.conn); } catch (_) {}

    if (!grupoJid) {
      return ctx.reply(__rmd_wrap(
        `🩷 Não consegui localizar o JID do grupo de testes.\n` +
        `Confere se o bot ainda está no grupo:\n${GRUPO_TESTE_RAYSSA_INVITE}`
      ));
    }

    const quotedKey = ctx.quotedKey || {
      remoteJid:   ctx.jid,
      id:          ctx.quotedId,
      participant: ctx.quotedParticipant,
    };

    // ── 1ª tentativa: encaminhar (forward) ──
    let erroForward = null;
    try {
      await ctx.conn.sendMessage(grupoJid, { forward: { key: quotedKey, message: ctx.quotedMsg } });
      return ctx.reply(__rmd_wrap(`🩷 Mensagem encaminhada pro grupo de testes. ✅`));
    } catch (e) {
      erroForward = e?.message || String(e);
      logger.warn(`[ENVGP] forward falhou (${erroForward}) — tentando envio normal`);
    }

    // ── 2ª tentativa: envio "normal" (conteúdo cru, sem tag de encaminhada) ──
    let erroNormal = null;
    try {
      await ctx.conn.relayMessage(grupoJid, ctx.quotedMsg, {});
      return ctx.reply(__rmd_wrap(`🩷 Mensagem enviada pro grupo de testes (formato normal). ✅`));
    } catch (e2) {
      erroNormal = e2?.message || String(e2);
      logger.warn(`[ENVGP] envio normal também falhou (${erroNormal}) — enviando debug`);
    }

    // ── 3ª tentativa: nada funcionou → debug detalhado ──
    const chaves = Object.keys(ctx.quotedMsg || {}).join(", ");
    return ctx.reply(montarDebug({
      destino:      grupoJid,
      quotedId:     ctx.quotedId,
      participante: ctx.quotedParticipant,
      tipoMsg:      ctx.quotedType,
      chaves,
      erroForward,
      erroNormal,
    }));
  },
};
