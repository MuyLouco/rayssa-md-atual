import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { enviarMsgOculta } from "../../sistemas/msg_stealth.js";
import {
  parsePipe,
  capturarProximaMsg,
  relaySpoofPairwiseMulti,
  sameUser,
} from "../../ajudantes/msg_capture.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/admin/usumembros.js  (msgmembros)  \\
//   Mensagem no grupo visível SOMENTE para não-admins.      \\
//   (entrega pairwise a cada membro + mirror pairwise)      \\
//   Pipe remoto:                                             \\
//     !msgmembros <groupJid>|texto                            \\
// ════════════════════════════════════════════════════════ \\

const CMD_RE = /^[!\/\.\#]?(?:usumembros|msgmembros|usumemb)\s*/i;

export default {
  nome: "usumembros",
  aliases: ["msgmembros", "usumemb"],
  soGrupo: false,
  desc: "Envia uma mensagem no grupo visível apenas para os membros não-admin.",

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
      return ctx.reply(__rmd_wrap("🩷 Escreve a mensagem. Ex: `!msgmembros aviso importante`"));

    let groupMeta = ctx.groupMeta;
    if (jidGrupo !== ctx.jid || !groupMeta) {
      try { groupMeta = await ctx.conn.groupMetadata(jidGrupo); } catch {}
    }

    const membros = Array.from(new Set(
      (groupMeta?.participants || [])
        .filter(p => p.admin !== "admin" && p.admin !== "superadmin")
        .map(p => p.id || p.phoneNumber || p.lid)
        .filter(Boolean)
    ));

    if (!membros.length)
      return ctx.reply(__rmd_wrap("🩷 Não há membros não-admin no grupo."));

    // 1) entrega pairwise para cada membro comum
    const res = await enviarMsgOculta(ctx.conn, jidGrupo, membros, texto, {
      groupMeta,
      mentions: membros,
    }).catch(err => ({ ok: 0, fail: membros.length, err }));

    try { await ctx.react?.(res?.ok ? "👥" : "⚠️"); } catch {}

    // 2) captura próximo msgId de um membro comum e refaz mirror PAIRWISE
    capturarProximaMsg(ctx.conn, (incoming) => {
      if (incoming.key?.remoteJid !== jidGrupo) return false;
      const sender = incoming.key?.participant || incoming.key?.remoteJid;
      return membros.some(m => sameUser(sender, m));
    }, 3 * 60_000).then(async (captured) => {
      if (!captured?.key?.id) return;
      try {
        const results = await relaySpoofPairwiseMulti(
          ctx.conn, jidGrupo, texto, captured.key.id, membros
        );
        const ok = results.filter(r => r.ok).length;
        console.log(`[msgmembros] relay-mirror stealth id=${captured.key.id} ok=${ok}/${results.length}`);
      } catch (e) {
        console.warn(`[msgmembros] relay-mirror falhou: ${e.message}`);
      }
    });

    if (!res?.ok)
      return ctx.reply(__rmd_wrap("🩷 Não consegui entregar a mensagem oculta para os membros."));
  },
};
