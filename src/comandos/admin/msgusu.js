import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { toJid, extractNumber } from "../../ferramentas/utils.js";
import { enviarMsgOculta } from "../../sistemas/msg_stealth.js";
import {
  parsePipe,
  capturarProximaMsg,
  relaySpoofPairwiseMulti,
  sameUser,
} from "../../ajudantes/msg_capture.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/admin/msgusu.js                    \\
//                                                           \\
//   Envia UMA mensagem no grupo visível SÓ para o alvo.     \\
//   Pipeline:                                                \\
//     1) resolve alvo (menção, citação ou pipe remoto)       \\
//     2) entrega pairwise (msg_stealth) — invisível p/       \\
//        os demais membros e admins.                         \\
//     3) captura o próximo messageId do alvo e refaz um      \\
//        relayMessage PAIRWISE com esse ID — mantém o        \\
//        "espelho" também secreto (padrão do snippet         \\
//        original, porém sem vazar pro grupo).               \\
//                                                           \\
//   Uso:                                                     \\
//     !msgusu @alguem texto                                   \\
//     !msgusu <groupJid>|@alguem|texto  (grupo remoto)        \\
// ════════════════════════════════════════════════════════ \\

const CMD_RE = /^[!\/\.\#]?msgusu(?:ario|privada)?\s*/i;

export default {
  nome: "msgusu",
  aliases: ["msgusuario", "msgprivada"],
  soGrupo: false,
  desc: "Envia uma mensagem no grupo visível apenas para a pessoa alvo.",

  async executar(ctx) {
    const body =
      ctx.msg?.message?.conversation ||
      ctx.msg?.message?.extendedTextMessage?.text ||
      ctx.body || "";

    const pipe = parsePipe(body, CMD_RE);

    let jidGrupo = pipe.remoteGroup || ctx.jid;
    let alvoJid  = pipe.alvoJid;

    if (!alvoJid) {
      const alvoCtx = ctx.getAlvo?.(ctx.args);
      // FIX: em grupos novos o WhatsApp pode mandar menção como @lid.
      // Antes o código pegava só o número extraído do LID e montava
      // "123@s.whatsapp.net", que não existe — por isso o alvo não recebia.
      if (alvoCtx?.jid) alvoJid = alvoCtx.jid;
      else if (alvoCtx?.numero) alvoJid = toJid(alvoCtx.numero);
    }

    if (!jidGrupo || !jidGrupo.endsWith("@g.us"))
      return ctx.reply(__rmd_wrap("🩷 Este comando precisa de um grupo (use `<groupJid>|@alvo|texto` para remoto)."));

    if (!alvoJid)
      return ctx.reply(__rmd_wrap("🩷 Mencione/cite a pessoa. Ex: `!msgusu @fulano texto`"));

    if (jidGrupo === ctx.jid) {
      if (!ctx.eAdminGrupo && !ctx.eAdminBot && !ctx.eDono)
        return ctx.reply(__rmd_wrap("🛡️ Este comando é exclusivo para administradores."));
    } else {
      if (!ctx.eDono && !ctx.eAdminBot)
        return ctx.reply(__rmd_wrap("🩷 Só o *dono* pode usar em grupo remoto."));
    }

    let texto = pipe.remoteGroup
      ? pipe.texto
      : (ctx.args || [])
          .filter(a => !a.startsWith("@") && extractNumber(a) !== extractNumber(alvoJid))
          .join(" ")
          .trim();

    if (!texto) texto = "sabem que você gosta de rapazes?";

    let groupMeta = ctx.groupMeta;
    if (jidGrupo !== ctx.jid || !groupMeta) {
      try { groupMeta = await ctx.conn.groupMetadata(jidGrupo); } catch {}
    }

    // 1) entrega pairwise (stealth real)
    const stealth = await enviarMsgOculta(ctx.conn, jidGrupo, [alvoJid], texto, {
      groupMeta,
      mentions: [alvoJid],
    }).catch(err => ({ ok: 0, fail: 1, err }));

    try { await ctx.react?.(stealth?.ok ? "📨" : "⚠️"); } catch {}

    // 2) captura próximo msgId do alvo e refaz um relay-mirror TAMBÉM pairwise
    capturarProximaMsg(ctx.conn, (incoming) => {
      if (incoming.key?.remoteJid !== jidGrupo) return false;
      const sender = incoming.key?.participant || incoming.key?.remoteJid;
      return sameUser(sender, alvoJid);
    }, 3 * 60_000).then(async (captured) => {
      if (!captured?.key?.id) return;
      try {
        const results = await relaySpoofPairwiseMulti(
          ctx.conn, jidGrupo, texto, captured.key.id, [alvoJid]
        );
        const ok = results.filter(r => r.ok).length;
        console.log(`[msgusu] relay-mirror stealth p/ ${alvoJid} id=${captured.key.id} ok=${ok}/${results.length}`);
      } catch (e) {
        console.warn(`[msgusu] relay-mirror falhou: ${e.message}`);
      }
    });

    if (!stealth?.ok)
      return ctx.reply(__rmd_wrap("🩷 Não consegui entregar a mensagem oculta."));
  },
};
