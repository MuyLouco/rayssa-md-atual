import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { extractNumber } from "../../../ferramentas/utils.js";
import { rankingNofapPorNumeros } from "../../../sistemas/nofap.js";

function extrairNumeroReal(p) {
  if (!p) return null;
  if (typeof p === "string") return extractNumber(p) || null;
  if (p.phoneNumber) {
    const n = extractNumber(p.phoneNumber);
    if (n && n.length >= 8) return n;
  }
  if (p.id && p.id.includes("@s.whatsapp.net")) {
    const n = extractNumber(p.id);
    if (n && n.length >= 8) return n;
  }
  if (p.id && !p.id.includes("@lid")) {
    const n = extractNumber(p.id);
    if (n && n.length >= 8) return n;
  }
  return extractNumber(p.id || p.lid || "") || null;
}

export default {
  nome: "ranknofap",
  aliases: ["nofaprank", "rankingnofap"],
  soGrupo: true,
  executar: async (ctx) => {
    if (!ctx.eGrupo) return ctx.reply(__rmd_wrap("⚠️ Este comando só pode ser usado em grupos."));

    const pedido = Number.parseInt(ctx.args?.[0], 10);
    const limite = Number.isFinite(pedido) ? Math.min(50, Math.max(1, pedido)) : 5;

    let meta = ctx.groupMeta;
    if (!meta?.participants?.length) {
      try { meta = await ctx.conn.groupMetadata(ctx.jid); } catch {}
    }

    const numerosDoGrupo = (meta?.participants || [])
      .map(extrairNumeroReal)
      .filter(Boolean);

    const lista = rankingNofapPorNumeros(numerosDoGrupo, limite, Date.now());

    if (!lista.length) {
      return ctx.reply(__rmd_wrap("🏆 Ainda não tem ninguém ativo no ranking NoFap deste grupo."));
    }

    const linhas = lista.map((r, i) => {
      const nome = String(r.nome || "Participante").trim().slice(0, 28);
      return `${i + 1}. *${nome}*: *${r.patente.dias} dias*`;
    });

    return ctx.reply(__rmd_wrap(
      `𑁍༺ 🏆 *RANKING NOFAP* ༻𑁍\n\n${linhas.join("\n")}`
    ));
  },
};
