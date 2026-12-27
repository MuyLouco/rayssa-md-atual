import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { criarEnquete, getEnqueteAtiva } from "../../../banco/db.js";
import { painel, card } from "../../../ajudantes/visual.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — geral/enquete/enquete.js
//   Visual System v5.0 (WA-safe)
// ════════════════════════════════════════════════════════




export default {
  nome: "enquete", aliases: ["poll", "votacao", "pergunta"], soGrupo: true,
  executar: async (ctx) => {
    if (!ctx.eAdminBot && !ctx.eAdminGrupo)
      return ctx.reply(__rmd_wrap("🩷 Apenas admins podem criar enquetes."));

    const txt = ctx.args.join(" ");
    if (!txt.includes("|")) {
      return ctx.reply(__rmd_wrap(card({
        titulo: "USO DA ENQUETE",
        emoji:  "📊",
        linhas: [
          `${ctx.prefixo}enquete <pergunta>|<op1>|<op2>|...`,
          ``,
          `_exemplo:_`,
          `${ctx.prefixo}enquete Cor favorita?|Verde|Azul|Vermelho`,
        ],
      })));
    }

    if (getEnqueteAtiva(ctx.jid))
      return ctx.reply(__rmd_wrap("🩷 Já existe uma enquete ativa! Use *!finalizarenquete* primeiro."));

    const [pergunta, ...opcoes] = txt.split("|").map(s => s.trim());
    const opts = opcoes.filter(Boolean);
    if (opts.length < 2) return ctx.reply(__rmd_wrap("🩷 Informe ao menos 2 opções separadas por `|`."));

    criarEnquete(ctx.jid, pergunta, opts, ctx.autorNumber);

    // ── Envia ENQUETE REAL do WhatsApp ─────────────────
    try {
      await ctx.conn.sendMessage(ctx.jid, {
        poll: {
          name: pergunta,
          values: opts.slice(0, 12),
          selectableCount: 1,
        },
      }, { quoted: ctx.msg });
    } catch (e) {
      // fallback texto se o cliente não suportar
      await ctx.reply(__rmd_wrap("🩷 Não consegui enviar a enquete nativa, segue o painel:"));
    }

    await ctx.reply(__rmd_wrap(painel({
      titulo: "ENQUETE CRIADA",
      emoji:  "📊",
      header: [`❓ *${pergunta}*`],
      secoes: [
        {
          emoji: "🗳️", titulo: "OPÇÕES",
          itens: opts.map((o, i) => `${i + 1}. ${o}`),
        },
        {
          emoji: "✅", titulo: "COMO VOTAR",
          itens: [
            `Toque na enquete acima _ou_`,
            `${ctx.prefixo}votar (número da opção)`,
            `${ctx.prefixo}finalizarenquete _quando terminar_`,
          ],
        },
      ],
    })));
  },
};
