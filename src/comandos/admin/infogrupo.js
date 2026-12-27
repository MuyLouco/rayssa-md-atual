import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { painel } from "../../ajudantes/visual.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/admin/infogrupo.js
//   Visual System v5.0 (WA-safe)
// ════════════════════════════════════════════════════════



function nomeDoParticipante(jid) {
  if (!jid) return null;
  return String(jid).split("@")[0] || null;
}

export default {
  nome: "infogrupo",
  aliases: ["infogp", "ginfo", "grupoinfo", "gifo"],
  soGrupo: true,
  executar: async (ctx) => {
    try {
      const m      = await ctx.conn.groupMetadata(ctx.jid);
      const parts  = m.participants || [];
      const admins = parts.filter(p => p.admin);

      const ownerJid =
        m.owner ||
        (parts.find(p => p.admin === "superadmin")?.id) ||
        null;
      const pOwner = parts.find(p => p.id === ownerJid || p.lid === ownerJid);
      const realPhone =
        pOwner?.phoneNumber?.replace(/\D/g, "") ||
        pOwner?.phone?.replace(/\D/g, "") ||
        (ownerJid && !ownerJid.endsWith("@lid") ? nomeDoParticipante(ownerJid) : null);
      const ownerNome =
        [pOwner?.name, pOwner?.notify, pOwner?.verifiedName, pOwner?.pushName,
         pOwner?.displayName, pOwner?.shortName].find(v => typeof v === "string" && v.trim()) || null;

      const ownerLinha = realPhone
        ? (ownerNome ? `${ownerNome} — wa.me/${realPhone}` : `wa.me/${realPhone}`)
        : (ownerNome || "_não disponível_");

      let criado = "—";
      if (m.creation) {
        const d = new Date(m.creation * 1000);
        criado = `${d.toLocaleDateString("pt-BR")} • ${d.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}`;
      }

      const corpo = painel({
        titulo: "INFO DO GRUPO",
        emoji:  "📋",
        header: [`🏷️ ${m.subject || "—"}`],
        secoes: [
          {
            emoji: "👑", titulo: "CRIADOR",
            itens: [ownerLinha],
          },
          {
            emoji: "📅", titulo: "CRIAÇÃO",
            itens: [criado],
          },
          {
            emoji: "👥", titulo: "MEMBROS",
            itens: [
              `Participantes: *${parts.length}*`,
              `🛡️ Administradores: *${admins.length}*`,
            ],
          },
          {
            emoji: "📝", titulo: "DESCRIÇÃO",
            itens: [(m.desc || "_sem descrição_").slice(0, 300)],
          },
        ],
      });

      await ctx.conn.sendMessage(ctx.jid, { text: corpo }, { quoted: ctx.msg });
    } catch (e) {
      await ctx.reply(__rmd_wrap(`🩷 Erro ao obter info do grupo: ${e.message}`));
    }
  },
};
