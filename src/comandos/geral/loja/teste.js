import { wrapReply } from "../../../nucleo/ui_visual.js";
import { getAluguel, podeUsarPrimeiraVez, marcarPrimeiraVez, grupoPodeCortesia, marcarCortesiaGrupo, podeCortesia, markCortesiaUsada, autorizarNovaCortesia, addCortesia, iniciarSessaoLink, getSessaoLink, incrementarTentativa, encerrarSessaoLink, LINK_MAX_TENTATIVAS, SUPORTE_NUM } from "../../../sistemas/aluguel.js";
import { getConfig } from "../../../banco/db.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — geral/loja/teste.js
//   !cortesia no PV → inicia fluxo de cortesia
//
//   Lógica:
//   1. Primeira vez de vida → 3 dias grátis (pede link do grupo)
//   2. Cortesia normal     → 3 dias, 1x por grupo (pede link)
//   3. Grupo já usou       → nega, sugere plano
//   4. Timeout/link errado → até 5 tentativas, depois cancela
//   5. Se pagou e der erro → sempre mostra suporte
// ════════════════════════════════════════════════════════





const SUPORTE_LINK = `wa.me/${SUPORTE_NUM}`;
const SUPORTE_MSG  = `\n├› ❓ Problemas? Fale com o suporte:\n├› 🔗 ${SUPORTE_LINK}`;

// ── Extrai JID de grupo a partir de um link invite ────────────────────
function extrairJidDoLink(texto) {
  // Aceita formatos:  chat.whatsapp.com/XxX  ou  https://...
  const match = texto.match(/chat\.whatsapp\.com\/([A-Za-z0-9_-]{10,})/);
  return match ? match[1] : null; // retorna o código, não o JID ainda
}

// ── Tenta entrar no grupo e retornar o JID real ───────────────────────
async function entrarNoGrupo(conn, codigo) {
  try {
    const res = await conn.groupAcceptInvite(codigo);
    // res pode ser o JID do grupo ou um objeto { id }
    const jid = typeof res === "string" ? res : res?.id || null;
    return jid;
  } catch {
    return null;
  }
}

export default {
  nome:    "cortesia",
  aliases: ["gratis", "teste", "freetrial"],
  soPV:    true, // só funciona no PV

  executar: async (ctx) => {
    const { autorJid, conn, prefixo } = ctx;
    const dono = getConfig("dono_principal", "");

    // ── 1. Verifica se a pessoa tem uma sessão de link em aberto ──────
    const sessao = getSessaoLink(autorJid);
    if (sessao && sessao.tipo === "cortesia") {
      // Pessoa mandou algo dentro da sessão → trata como link
      return await _processarLink(ctx, sessao);
    }

    // ── 2. Verifica elegibilidade ──────────────────────────────────────
    const ehPrimeiraVez = podeUsarPrimeiraVez(autorJid);
    const podeNormal    = podeCortesia(autorJid);

    if (!ehPrimeiraVez && !podeNormal) {
      return ctx.reply(wrapReply(
        `╭━━━ 🎁 *CORTESIA*\n│\n` +
        `├› Você já usou sua cortesia. 🩷\n│\n` +
        `├› Para continuar usando o bot,\n` +
        `├› contrate um plano:\n` +
        `├› ➜ _${prefixo}lojaray_\n│\n` +
        `${SUPORTE_MSG}\n│\n╰› `
      ));
    }

    // ── 3. Inicia sessão — pede o link do grupo ────────────────────────
    const tipo = ehPrimeiraVez ? "primeira_vez" : "normal";
    iniciarSessaoLink(autorJid, { tipo_cortesia: tipo, tipo: "cortesia" });

    const msg = ehPrimeiraVez
      ? `╭━━━ 🎁 *CORTESIA — PRIMEIRA VEZ*\n│\n` +
        `├› Seja bem-vinda(o)! 🩷\n│\n` +
        `├› Como é sua *primeira vez*, você\n` +
        `├› ganha *3 dias grátis* no seu grupo!\n│\n` +
        `├› 👇 Me manda o *link de convite*\n` +
        `├›    do grupo agora:\n│\n` +
        `├› ⏳ Você tem *5 minutos* para enviar.\n` +
        `├› ❌ Após ${LINK_MAX_TENTATIVAS} tentativas erradas, cancela.\n│\n╰› `
      : `╭━━━ 🎁 *CORTESIA — 3 DIAS GRÁTIS*\n│\n` +
        `├› Tudo bem! Vou liberar 3 dias\n` +
        `├› gratuitos no seu grupo. 🩷\n│\n` +
        `├› 👇 Me manda o *link de convite*\n` +
        `├›    do grupo agora:\n│\n` +
        `├› ⏳ Você tem *5 minutos* para enviar.\n` +
        `├› ❌ Após ${LINK_MAX_TENTATIVAS} tentativas erradas, cancela.\n│\n╰› `;

    return ctx.reply(wrapReply(msg));
  },
};

// ── Processa a mensagem com link (chamado pelo handler de PV) ─────────
async function _processarLink(ctx, sessao) {
  const { autorJid, conn, texto, prefixo } = ctx;
  const codigo = extrairJidDoLink(texto || "");

  if (!codigo) {
    const tentativas = incrementarTentativa(autorJid);
    if (tentativas === -1) {
      return ctx.reply(wrapReply(
        `╭━━━ ❌ *CORTESIA CANCELADA*\n│\n` +
        `├› Muitas tentativas com link inválido.\n│\n` +
        `├› Tente novamente: _${prefixo}cortesia_\n│\n` +
        `${SUPORTE_MSG}\n│\n╰› `
      ));
    }
    const restam = LINK_MAX_TENTATIVAS - tentativas;
    return ctx.reply(wrapReply(
      `╭━━━ ⚠️ *LINK INVÁLIDO*\n│\n` +
      `├› Isso não parece um link de grupo.\n│\n` +
      `├› Envie um link no formato:\n` +
      `├› 🔗 chat.whatsapp.com/XxXxX\n│\n` +
      `├› ⚠️ Tentativas restantes: *${restam}*\n│\n╰› `
    ));
  }

  // Tenta entrar no grupo
  const groupJid = await entrarNoGrupo(conn, codigo);

  if (!groupJid) {
    const tentativas = incrementarTentativa(autorJid);
    if (tentativas === -1) {
      return ctx.reply(wrapReply(
        `╭━━━ ❌ *CORTESIA CANCELADA*\n│\n` +
        `├› Não consegui entrar no grupo.\n│\n` +
        `├› Verifique se o link é válido e\n` +
        `├› tente novamente: _${prefixo}cortesia_\n│\n` +
        `${SUPORTE_MSG}\n│\n╰› `
      ));
    }
    const restam = LINK_MAX_TENTATIVAS - tentativas;
    return ctx.reply(wrapReply(
      `╭━━━ ⚠️ *NÃO CONSEGUI ENTRAR*\n│\n` +
      `├› O link pode estar expirado ou\n` +
      `├› as entradas podem estar fechadas.\n│\n` +
      `├› Gere um novo link e tente!\n` +
      `├› ⚠️ Tentativas restantes: *${restam}*\n│\n` +
      `${SUPORTE_MSG}\n│\n╰› `
    ));
  }

  // Verifica se o grupo já usou cortesia
  if (!grupoPodeCortesia(groupJid)) {
    encerrarSessaoLink(autorJid);
    return ctx.reply(wrapReply(
      `╭━━━ ❌ *GRUPO JÁ USOU CORTESIA*\n│\n` +
      `├› Este grupo já recebeu cortesia\n` +
      `├› de outro usuário anteriormente.\n│\n` +
      `├› Cada grupo tem direito a *1 cortesia*.\n│\n` +
      `├› Contrate um plano:\n` +
      `├› ➜ _${prefixo}lojaray_\n│\n` +
      `${SUPORTE_MSG}\n│\n╰› `
    ));
  }

  // Verifica se o grupo já tem aluguel ativo
  const aluguel = getAluguel(groupJid);
  if (aluguel && aluguel.horas > 0) {
    encerrarSessaoLink(autorJid);
    return ctx.reply(wrapReply(
      `╭━━━ ℹ️ *GRUPO JÁ ATIVO*\n│\n` +
      `├› Este grupo já tem aluguel ativo!\n` +
      `├› A cortesia é só para grupos novos.\n│\n` +
      `${SUPORTE_MSG}\n│\n╰› `
    ));
  }

  // Tudo ok — ativa cortesia (3 dias = 72h)
  addCortesia(groupJid);
  marcarCortesiaGrupo(groupJid, autorJid);

  if (sessao.tipo_cortesia === "primeira_vez") {
    marcarPrimeiraVez(autorJid);
  } else {
    markCortesiaUsada(autorJid);
  }

  encerrarSessaoLink(autorJid);

  return ctx.reply(wrapReply(
    `╭━━━ ✅ *CORTESIA ATIVADA!*\n│\n` +
    `├› 🎉 3 dias grátis ativados\n` +
    `├›    no seu grupo! 🩷\n│\n` +
    `├› ⏳ Válido por *3 dias*.\n│\n` +
    `├› Aproveite! E quando quiser\n` +
    `├› continuar, contrate um plano:\n` +
    `├› ➜ _${prefixo}lojaray_\n│\n` +
    `${SUPORTE_MSG}\n│\n╰› `
  ));
}

export { _processarLink };
