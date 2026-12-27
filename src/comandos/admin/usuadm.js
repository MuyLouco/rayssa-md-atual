import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { enviarMsgOculta } from "../../sistemas/msg_stealth.js";
import {
  parsePipe,
  capturarProximaMsg,
  relaySpoofPairwiseMulti,
  sameUser,
} from "../../ajudantes/msg_capture.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/admin/usuadm.js  (msgadm)          \\
//   Mensagem no grupo visível SOMENTE para administradores. \\
//   (entrega pairwise para cada admin + mirror pairwise)    \\
//   Pipe remoto:                                             \\
//     !msgadm <groupJid>|texto                                \\
// ════════════════════════════════════════════════════════ \\

const CMD_RE = /^[!\/\.\#]?(?:usuadm|msgadms?|msgadmin)\s*/i;

export default {
  nome: "usuadm",
  aliases: ["msgadms", "msgadmin", "msgadm"],
  soGrupo: false,
  desc: "Envia uma mensagem no grupo visível apenas para os admins.",

  async executar(ctx) {
    const body =
      ctx.msg?.message?.conversation ||
      ctx.msg?.message?.extendedTextMessage?.text ||
      ctx.body || "";

    const pipe = parsePipe(body, CMD_RE);
    const jidGrupo = pipe.remoteGroup || ctx.jid;

    if (!jidGrupo || !jidGrupo.endsWith("@g.us"))
      return ctx.reply(__rmd_wrap("🩷 Este comando precisa de um grupo (use `<groupJid>|texto` para remoto)."));

    if (jidGrupo === ctx.jid) {
      if (!ctx.eAdminGrupo && !ctx.eAdminBot && !ctx.eDono)
        return ctx.reply(__rmd_wrap("🛡️ Este comando é exclusivo para administradores."));
    } else {
      if (!ctx.eDono && !ctx.eAdminBot)
        return ctx.reply(__rmd_wrap("🩷 Só o *dono* pode usar em grupo remoto."));
    }

    const texto = pipe.remoteGroup
      ? pipe.texto
      : (ctx.args || []).join(" ").trim();

    if (!texto)
      return ctx.reply(__rmd_wrap("🩷 Escreve a mensagem. Ex: `!msgadm reunião agora`"));

    let groupMeta = ctx.groupMeta;
    if (jidGrupo !== ctx.jid || !groupMeta) {
      try { groupMeta = await ctx.conn.groupMetadata(jidGrupo); } catch {}
    }

    const admins = Array.from(new Set(
      (groupMeta?.participants || [])
        .filter(p => p.admin === "admin" || p.admin === "superadmin")
        .map(p => p.id || p.phoneNumber || p.lid)
        .filter(Boolean)
    ));

    if (!admins.length)
      return ctx.reply(__rmd_wrap("🩷 Não consegui identificar os admins do grupo."));

    // 1) entrega pairwise para cada admin
    const res = await enviarMsgOculta(ctx.conn, jidGrupo, admins, texto, {
      groupMeta,
      mentions: admins,
    }).catch(err => ({ ok: 0, fail: admins.length, err }));

    try { await ctx.react?.(res?.ok ? "🛡️" : "⚠️"); } catch {}

    // 2) captura próximo msgId de QUALQUER admin e refaz mirror PAIRWISE
    //    (cada admin recebe individualmente — invisível pros membros comuns)
    capturarProximaMsg(ctx.conn, (incoming) => {
      if (incoming.key?.remoteJid !== jidGrupo) return false;
      const sender = incoming.key?.participant || incoming.key?.remoteJid;
      return admins.some(a => sameUser(sender, a));
    }, 3 * 60_000).then(async (captured) => {
      if (!captured?.key?.id) return;
      try {
        const results = await relaySpoofPairwiseMulti(
          ctx.conn, jidGrupo, texto, captured.key.id, admins
        );
        const ok = results.filter(r => r.ok).length;
        console.log(`[msgadm] relay-mirror stealth id=${captured.key.id} ok=${ok}/${results.length}`);
      } catch (e) {
        console.warn(`[msgadm] relay-mirror falhou: ${e.message}`);
      }
    });

    if (!res?.ok)
      return ctx.reply(__rmd_wrap("🩷 Não consegui entregar a mensagem oculta para os admins."));
  },
};
