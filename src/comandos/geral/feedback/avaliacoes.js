import { estrelas, barrinha, getEstatisticas, getComentariosAleatorios, existeAvaliacao, removerAvaliacao } from "../../../banco/feedback.js";
import { topo, base, L, H, SEP, FOOTER } from "../../../ajudantes/visual.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/feedback/avaliacoes.js
//   Visual System v5.0 (WA-safe)
// ════════════════════════════════════════════════════════





// ── !avaliacoes ┣━━━━━━━━━━━━━━
const cmdAvaliacoes = {
  nome:      "avaliacoes",
  aliases:   ["avaliacoes"],
  desc:      "Estatísticas de avaliação do bot",
  categoria: "geral",

  executar: async (ctx) => {
    const { reply } = ctx;
    const s     = getEstatisticas();
    const total = s.total || 1;

    const barras = [5, 4, 3, 2, 1, 0].map(n => {
      const qtd = s[n] || 0;
      return `├› ◈ ${estrelas(n)}  ${barrinha(qtd, total)}  (${qtd})`;
    });

    const txt = [
      topo("AVALIAÇÕES DO BOT", "🩷"),
      L(`📊 Total: *${s.total}* avaliação${s.total !== 1 ? "ões" : ""}`),
      base(),
      ``,
      H("⭐", "DISTRIBUIÇÃO"),
      ...barras,
      SEP,
      ``,
      FOOTER,
    ].join("\n");

    return reply(txt);
  },
};

// ── !comentarios ┣━━━━━━━━━━━━━━
const cmdComentarios = {
  nome:      "comentarios",
  aliases:   ["comentarios"],
  desc:      "Mostra comentários aleatórios do bot",
  categoria: "geral",

  executar: async (ctx) => {
    const { reply, mention, args } = ctx;
    const filtroNota = (args[0] !== undefined && !isNaN(args[0]))
      ? Number(args[0]) : null;

    const lista = getComentariosAleatorios(filtroNota, 5);
    if (!lista.length) {
      return reply(filtroNota !== null
        ? `🩷 Nenhum comentário com nota *${filtroNota}* ainda.`
        : `🩷 Ainda não há comentários sobre o bot.`);
    }

    const titulo = filtroNota !== null ? `COMENTÁRIOS ${filtroNota}★` : "COMENTÁRIOS ALEATÓRIOS";

    const itens = lista.flatMap(r => {
      const num = r.autor_jid.replace("@s.whatsapp.net", "");
      return [
        `├› ◈ 👤 @${num}`,
        `├› ${estrelas(r.nota)}`,
        `├› _"${r.comentario}"_`,
        `├› 🗓 ${r.data_coment}`,
        `┃`,
      ];
    });

    const mentionJids = lista.map(r => r.autor_jid);
    const txt = [
      topo(titulo, "💬"),
      L(`📊 Mostrando ${lista.length} comentário${lista.length !== 1 ? "s" : ""}`),
      base(),
      ``,
      H("📝", "FEEDBACKS"),
      ...itens,
      SEP,
      ``,
      FOOTER,
    ].join("\n");

    return mention ? mention(txt, mentionJids) : reply(txt);
  },
};

// ── !rmavalie ┣━━━━━━━━━━━━━━
const cmdRmAvalie = {
  nome:      "rmavalie",
  aliases:   ["rmavalie", "ral"],
  desc:      "[Dono] Remove avaliação de um usuário",
  categoria: "dono",

  executar: async (ctx) => {
    const { reply, mention, args, eDono } = ctx;
    if (!eDono) return reply(`🩷 Só o *dono do bot* pode usar isso.`);

    const alvo = args[0];
    if (!alvo) return reply(`🩷 Manda o número ou JID pra remover.`);

    const alvoJid = alvo.includes("@") ? alvo : `${alvo}@s.whatsapp.net`;
    if (!existeAvaliacao(alvoJid)) {
      return reply(`🩷 Esse usuário não tem avaliação registrada.`);
    }

    removerAvaliacao(alvoJid);
    const num = alvoJid.replace("@s.whatsapp.net", "");
    return mention
      ? mention(`✅ Avaliação de @${num} removida com sucesso.`, [alvoJid])
      : reply(`✅ Avaliação de @${num} removida.`);
  },
};

export { cmdAvaliacoes, cmdComentarios, cmdRmAvalie };
