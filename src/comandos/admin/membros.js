import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { getParticipantId, extractNumber } from "../../ferramentas/utils.js";
import { topo, base, L, H, SEP, FOOTER } from "../../ajudantes/visual.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/admin/membros.js
//   Visual System v5.0 (WA-safe)
// ════════════════════════════════════════════════════════




export default {
  nome: "membros",
  aliases: ["lista", "participantes", "listar"],
  soGrupo: true,
  executar: async (ctx) => {
    try {
      const m     = await ctx.conn.groupMetadata(ctx.jid);
      const parts = m.participants || [];

      const linhas = parts.map((p, i) => {
        const jid = getParticipantId(p);
        const n   = extractNumber(jid) || "?";
        const tag = p.admin === "superadmin" ? " 👑" : p.admin ? " ⭐" : "";
        return `├› ◈ ${String(i + 1).padStart(2, "0")}. @${n}${tag}`;
      });

      const mentions = parts.map(p => {
        const n = extractNumber(getParticipantId(p));
        return n ? `${n}@s.whatsapp.net` : null;
      }).filter(Boolean);

      const txt = [
        topo("MEMBROS DO GRUPO", "👥"),
        L(`🏷️ ${m.subject || "—"}`),
        L(`📊 Total: *${parts.length}*`),
        base(),
        ``,
        H("👤", "PARTICIPANTES"),
        ...linhas,
        SEP,
        ``,
        FOOTER,
      ].join("\n");

      await ctx.conn.sendMessage(ctx.jid, {
        text: txt, mentions,
      }, { quoted: ctx.msg });
    } catch (e) {
      await ctx.reply(__rmd_wrap(`🩷 Erro ao listar membros: ${e.message}`));
    }
  },
};
