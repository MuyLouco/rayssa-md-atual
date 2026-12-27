import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import {
  listAluguel, listAluguelClientes, listAluguelDono,
  getLastList, getAluguel, formatarTempo, formatarTempoDetalhado,
  transferirCliente,
} from "../../../sistemas/aluguel.js";
import { nomeDoGrupo } from "../../../ajudantes/numero_exib.js";
import { resolverNumeroReal } from "../../../ajudantes/resolver_lid.js";
import { enviarBotoes, enviarBottomSheet, btn } from "../../../ajudantes/botoes.js";
import { modoTexto } from "../../../ajudantes/sessao_escolha.js";
import { box } from "../../../sistemas/box.js";
import { extractNumber } from "../../../ferramentas/utils.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — dono/aluguel/veraluguel.js  (v2)
//
//   !veraluguel X            → menu (lista interativa)
//   !veraluguel X aviso      → envia aviso de expiração
//   !veraluguel X dados      → exibe dados completos
//   !veraluguel X transferir → pede um novo número e
//                              transfere o cliente do plano
//   !veraluguel X transferir 5511999...  → transfere direto
// ════════════════════════════════════════════════════════

// Sessões em memória para "transferir número"
const _sessTransfNum = new Map(); // userJid → { groupJid, expiresAt }
const TRANSF_TTL = 5 * 60_000;

function abrirSessao(userJid, groupJid) {
  _sessTransfNum.set(userJid, { groupJid, expiresAt: Date.now() + TRANSF_TTL });
}
function pegarSessao(userJid) {
  const s = _sessTransfNum.get(userJid);
  if (!s) return null;
  if (Date.now() > s.expiresAt) { _sessTransfNum.delete(userJid); return null; }
  return s;
}
function fecharSessao(userJid) { _sessTransfNum.delete(userJid); }

function _ehJidUser(ctx) { return ctx.autorJid || ctx.from || ctx.jid; }

function resolverJidPorIndice(idx, userJid) {
  const last = getLastList(userJid);
  if (last && last.items && idx >= 0 && idx < last.items.length) {
    return last.items[idx];
  }
  const todos = listAluguel();
  if (idx >= 0 && idx < todos.length) return todos[idx].group_jid;
  return null;
}

export default {
  nome: "veraluguel",
  aliases: ["veraluguer", "rentver", "verrent"],
  apenasDono: true,

  // export para o handler de PV processar resposta da sessão de transferência
  temSessaoTransfNum: (userJid) => !!pegarSessao(userJid),
  processarRespostaTransfNum: async (ctx, texto) => {
    const s = pegarSessao(ctx.autorJid);
    if (!s) return false;
    if (/^cancelar$/i.test(String(texto || "").trim())) {
      fecharSessao(ctx.autorJid);
      await ctx.reply(__rmd_wrap("🩷 Transferência de número cancelada."));
      return true;
    }
    const num = extractNumber(texto);
    if (!num || num.length < 8) {
      await ctx.reply(__rmd_wrap("🩷 Número inválido. Envie só o número (ex: 5511999999999) ou *cancelar*."));
      return true;
    }
    const r = transferirCliente(s.groupJid, num);
    fecharSessao(ctx.autorJid);
    if (!r.ok) {
      await ctx.reply(__rmd_wrap(`🩷 Falha: ${r.msg}`));
      return true;
    }
    await ctx.reply(__rmd_wrap(box("🔁 NÚMERO TRANSFERIDO", [
      `📍 Grupo:    \`${s.groupJid.split("@")[0]}\``,
      r.anterior ? `👤 Anterior: wa.me/${extractNumber(r.anterior) || r.anterior}` : "",
      `👤 Novo:     wa.me/${r.novo}`,
    ].filter(Boolean))));
    return true;
  },

  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(__rmd_wrap("👑 Este comando é exclusivo do meu dono."));

    const userJid = _ehJidUser(ctx);
    const sub     = (ctx.args[1] || "").toLowerCase();
    const idxArg  = parseInt(ctx.args[0], 10);

    if (!idxArg || isNaN(idxArg) || idxArg < 1) {
      return ctx.reply(__rmd_wrap(
        box("📋 VERALUGUEL — COMO USAR", [
          `!veraluguel X`,
          `!veraluguel X aviso`,
          `!veraluguel X dados`,
          `!veraluguel X transferir [novo_numero]`,
          ``,
          `X é o índice exibido pelo !listrent.`,
        ])
      ));
    }

    const jid = resolverJidPorIndice(idxArg - 1, userJid);
    if (!jid) {
      return ctx.reply(__rmd_wrap("🩷 Índice inválido. Use *!listrent* para gerar a lista novamente."));
    }

    const reg = getAluguel(jid);
    if (!reg) {
      return ctx.reply(__rmd_wrap("🩷 Este grupo não está mais no aluguel."));
    }

    if (["aviso", "avisar", "expiracao", "expiração"].includes(sub)) {
      return enviarAvisoExpiracao(ctx, jid, reg);
    }
    if (["dados", "data", "info"].includes(sub)) {
      return verDados(ctx, jid, reg);
    }
    if (["transferir", "trocar", "transf"].includes(sub)) {
      if (reg.dono) {
        return ctx.reply(__rmd_wrap("🩷 Aluguel do *dono* não tem número de cliente."));
      }
      const novoNum = extractNumber(ctx.args[2] || "");
      if (novoNum && novoNum.length >= 8) {
        const r = transferirCliente(jid, novoNum);
        if (!r.ok) return ctx.reply(__rmd_wrap(`🩷 Falha: ${r.msg}`));
        return ctx.reply(__rmd_wrap(box("🔁 NÚMERO TRANSFERIDO", [
          `📍 Grupo:    \`${jid.split("@")[0]}\``,
          r.anterior ? `👤 Anterior: wa.me/${extractNumber(r.anterior) || r.anterior}` : "",
          `👤 Novo:     wa.me/${r.novo}`,
        ].filter(Boolean))));
      }
      abrirSessao(userJid, jid);
      return ctx.reply(__rmd_wrap(box("🔁 TRANSFERIR NÚMERO DO CLIENTE", [
        `📍 Grupo: \`${jid.split("@")[0]}\``,
        `Envie agora o *novo número* do cliente`,
        `(somente dígitos, ex: 5511999999999).`,
        ``,
        `Envie *cancelar* para desistir.`,
        `⏰ 5 minutos.`,
      ])));
    }

    // iOS / sem botões → texto direto com as opções
    if (modoTexto(ctx)) {
      const temTransferir = !reg.dono;
      return ctx.reply(__rmd_wrap(
        `╭━━━ 📋 𝐀𝐋𝐔𝐆𝐔𝐄𝐋 #${idxArg}\n` +
        `├› ${nomeDoGrupo(jid, reg.nome_grupo)}\n` +
        `├› ⏳ Restante: *${formatarTempo(reg.horas)}*\n` +
        `├› Opções:\n` +
        `├› • *${ctx.prefixo}veraluguel ${idxArg} aviso* — Enviar aviso expiração\n` +
        `├› • *${ctx.prefixo}veraluguel ${idxArg} dados* — Ver dados completos\n` +
        (temTransferir ? `├› • *${ctx.prefixo}veraluguel ${idxArg} transferir* — Transferir número\n` : '') +
        `╰› 🩷 Rayssa MD`
      ));
    }

    await enviarBottomSheet(ctx, {
      body:
        `╭━━━ 📋 𝐀𝐋𝐔𝐆𝐔𝐄𝐋 #${idxArg}\n` +
        `├› ${nomeDoGrupo(jid, reg.nome_grupo)}\n` +
        `├› ⏳ Restante: *${formatarTempo(reg.horas)}*\n` +
        `├› Escolha uma opção abaixo:\n` +
        `╰› `,
      footer:    `_© Muylouco Labs · Rayssa MD 🩷_`,
      listTitle: 'Selecionar',
      sections:  [{
        title: '𝐎𝐩çõ𝐞𝐬',
        rows: [
          { title: '📨 Enviar aviso expiração', description: 'Avisa o assinante no grupo',     id: `${ctx.prefixo}veraluguel ${idxArg} aviso` },
          { title: '📊 Ver dados',              description: 'Dados completos do plano',         id: `${ctx.prefixo}veraluguel ${idxArg} dados` },
          ...(!reg.dono ? [{ title: '🔁 Transferir número', description: 'Trocar o assinante deste grupo', id: `${ctx.prefixo}veraluguel ${idxArg} transferir` }] : []),
        ],
      }],
    });
  },
};

async function enviarAvisoExpiracao(ctx, jid, reg) {
  if (reg.dono) {
    return ctx.reply(__rmd_wrap("🩷 Este grupo é do *dono* — não há assinante para avisar."));
  }
  if (!reg.cliente) {
    return ctx.reply(__rmd_wrap("🩷 Este grupo não tem um cliente vinculado para avisar."));
  }

  const numeroReal = await resolverNumeroReal(ctx.conn, jid, reg.cliente);
  if (!numeroReal) {
    return ctx.reply(__rmd_wrap("🩷 Não consegui identificar o número do assinante para mencionar."));
  }

  const mention = `${numeroReal}@s.whatsapp.net`;
  const dias    = Math.max(0, Math.floor(reg.horas / 24));
  const tempo   = formatarTempo(reg.horas);

  const texto = box("⏰ AVISO DE EXPIRAÇÃO", [
    `Olá @${numeroReal}!`,
    ``,
    reg.horas <= 0
      ? `❌ Seu plano já *expirou*.`
      : dias > 0
        ? `⏳ Faltam *${dias} dia${dias !== 1 ? "s" : ""}* (${tempo}) para o fim do seu plano.`
        : `⏳ Faltam apenas *${tempo}* para o fim do seu plano.`,
    ``,
    `🔁 Use *!alugar* ou fale com o suporte para renovar`,
    `e evitar que o bot saia do grupo.`,
  ]);

  try {
    await ctx.conn.sendMessage(jid, { text: __rmd_wrap(texto), mentions: [mention] });
    return ctx.reply(__rmd_wrap("🩷 ✅ Aviso de expiração enviado no grupo!"));
  } catch (e) {
    return ctx.reply(__rmd_wrap(`🩷 Não consegui enviar o aviso: ${e.message}`));
  }
}

async function verDados(ctx, jid, reg) {
  let clienteLinha = "_(dono)_";
  const mentions = [];
  if (!reg.dono && reg.cliente) {
    const numeroReal = await resolverNumeroReal(ctx.conn, jid, reg.cliente);
    if (numeroReal) {
      mentions.push(`${numeroReal}@s.whatsapp.net`);
      clienteLinha = `@${numeroReal} (wa.me/${numeroReal})`;
    } else {
      clienteLinha = "ID interno (não resolvido)";
    }
  }

  const addedAt = reg.added_at ? new Date(reg.added_at * 1000).toLocaleString("pt-BR") : "—";

  const texto = box("📊 DADOS DO ALUGUEL", [
    `📍 Grupo:    \`${jid.split("@")[0]}\``,
    reg.nome_grupo ? `📛 Nome:     ${reg.nome_grupo}` : null,
    `👤 Cliente:  ${clienteLinha}`,
    `👑 Tipo:     ${reg.dono ? "Dono" : "Cliente"}`,
    `🎁 Cortesia: ${reg.cortesia ? "Sim" : "Não"}`,
    `⏳ Restante: *${formatarTempoDetalhado(reg.horas)}*`,
    `📦 Total contratado: *${formatarTempoDetalhado(reg.horas_total)}*`,
    `🕒 Adicionado em: ${addedAt}`,
  ].filter(Boolean));

  return ctx.conn.sendMessage(ctx.jid, { text: __rmd_wrap(texto), mentions }, { quoted: ctx.msg });
}
