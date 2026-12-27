import { wrapReply } from "../../../nucleo/ui_visual.js";
import { getAluguel, formatarTempo, iniciarSessaoLink, getSessaoLink, encerrarSessaoLink } from "../../../sistemas/aluguel.js";
import { getConfig } from "../../../banco/db.js";
import { enviarBotoes, enviarBottomSheet, btn } from "../../../ajudantes/botoes.js";
import { criarSessao, modoTexto, enviarMenuNumerico } from "../../../ajudantes/sessao_escolha.js";
import { addAluguel, delAluguel } from "../../../sistemas/aluguel.js";
import { _meubotSess as _sessaoTransfer } from "../../../sistemas/cmd_sess_store.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — geral/loja/meubot.js  v3.0
//   Lista interativa com: renovar, transferir grupo,
//   assinar vip do grupo — só no PV
// ════════════════════════════════════════════════════════







const SUPORTE_NUM = String(process.env.SUPORTE_NUM || '559991412263').replace(/\D/g, '');
const CANAL_URL   = 'https://whatsapp.com/channel/0029VbCgMKaJf05bWO0Twd19';

// ── Sessões de transferência de grupo ────────────────────────────────
// chave: autorJid → { groupJid, expiresAt, timer }
// _sessaoTransfer importado de cmd_sess_store.js (singleton compartilhado)
const TRANSFER_TTL    = 5 * 60_000;

function iniciarSessaoTransfer(userJid, groupJid) {
  const anterior = _sessaoTransfer.get(userJid);
  if (anterior) clearTimeout(anterior.timer);
  const timer = setTimeout(() => _sessaoTransfer.delete(userJid), TRANSFER_TTL);
  _sessaoTransfer.set(userJid, { groupJid, expiresAt: Date.now() + TRANSFER_TTL, timer });
}
function getSessaoTransfer(userJid) {
  const s = _sessaoTransfer.get(userJid);
  if (!s) return null;
  if (Date.now() > s.expiresAt) { _sessaoTransfer.delete(userJid); return null; }
  return s;
}
function encerrarSessaoTransfer(userJid) {
  const s = _sessaoTransfer.get(userJid);
  if (s) clearTimeout(s.timer);
  _sessaoTransfer.delete(userJid);
}

// ── Extrair invite code do link ou da groupInviteMessage ─────────────
function extrairInvite(texto, ctx) {
  const inviteRaw = ctx?.msg?.message?.groupInviteMessage?.inviteCode;
  if (inviteRaw) return inviteRaw;
  const m = String(texto || '').match(/chat\.whatsapp\.com\/([A-Za-z0-9]+)/);
  return m ? m[1] : null;
}

// ── Processar transferência de grupo ─────────────────────────────────
async function processarTransferencia(ctx, texto) {
  const userJid = ctx.autorJid;
  const sessao  = getSessaoTransfer(userJid);
  if (!sessao) return false;

  const invite = extrairInvite(texto, ctx);
  if (!invite) {
    await ctx.reply(wrapReply(
      `╭━━━ ⚠️ *LINK INVÁLIDO*\n` +
      `├› Não reconheci um link de grupo válido.\n` +
      `├› Envie o link no formato:\n` +
      `├› *https://chat.whatsapp.com/XXXXX*\n` +
      `├› Ou envie *cancelar* para desistir.\n` +
      `╰› 🩷 Rayssa MD`
    ));
    return true;
  }

  encerrarSessaoTransfer(userJid);

  // Buscar JID do novo grupo pelo invite
  let novoJid;
  try {
    const info = await ctx.conn.groupGetInviteInfo(invite).catch(() => null)
                  || await ctx.conn.groupAcceptInviteV4?.({ inviteCode: invite }).catch(() => null);
    novoJid = info?.id;
  } catch {}

  if (!novoJid) {
    return ctx.reply(wrapReply(
      `╭━━━ ❌ *ERRO*\n` +
      `├› Não consegui acessar o grupo com esse link.\n` +
      `├› Verifique se o link está correto.\n` +
      `╰› 🩷 Rayssa MD`
    ));
  }

  const aluguelAtual = getAluguel(sessao.groupJid);
  if (!aluguelAtual || aluguelAtual.horas <= 0) {
    return ctx.reply(wrapReply(`❌ O aluguel original já expirou.`));
  }

  // Transferir: remove do grupo antigo e add no novo mantendo horas
  
  delAluguel(sessao.groupJid);
  addAluguel(novoJid, aluguelAtual.cliente, aluguelAtual.horas);

  await ctx.reply(wrapReply(
    `╭━━━ ✅ *GRUPO TRANSFERIDO!*\n` +
    `├› Aluguel movido com sucesso!\n` +
    `├› ⏳ Tempo restante: *${formatarTempo(aluguelAtual.horas)}*\n` +
    `├› ℹ️ O bot precisa estar no novo grupo\n` +
    `├›    pra funcionar corretamente.\n` +
    `╰› 🩷 Rayssa MD`
  ));
  return true;
}

// ── Exportar função pra pvresposta usar ──────────────────────────────
function temSessaoTransfer(userJid) { return !!getSessaoTransfer(userJid); }

// ── Comando principal ─────────────────────────────────────────────────
export default {
  nome:    'meubot',
  aliases: ['meualuguel', 'meuplano', 'minhaassinatura', 'status_aluguel'],
  soGrupo: false,

  // Exporta para pvresposta.js usar
  temSessaoTransfer,
  processarTransferencia,
  iniciarSessaoTransfer,
  encerrarSessaoTransfer,

  executar: async (ctx) => {
    const { jid, autorJid, prefixo, conn, msg } = ctx;

    // Funciona em grupo OU pv (se veio de grupo, usa o jid do grupo)
    const targetJid = ctx.eGrupo ? jid : jid;
    const aluguel   = getAluguel(targetJid);
    const dono      = getConfig('dono_principal', '');

    if (!aluguel || aluguel.horas <= 0) {
      return ctx.reply(wrapReply(
        `╭━━━ ❌ *SEM ALUGUEL ATIVO*\n` +
        `├› Este grupo não tem aluguel ativo.\n` +
        `├› 💰 Contrate: ${prefixo}alugar\n` +
        `├› 🎁 Teste grátis: ${prefixo}cortesia\n` +
        `╰› 🩷 Rayssa MD`
      ));
    }

    const tempo = formatarTempo(aluguel.horas);
    const tipo  = aluguel.cortesia ? '🎁 Cortesia (24h)' : '⚡ Plano contratado';

    const corpo =
      `╭━━━ 🩷 *MEU RAYSSA MD*\n` +
      `├› 📦 Tipo: *${tipo}*\n` +
      `├› ⏳ Tempo restante: *${tempo}*\n` +
      (aluguel.cliente ? `├› 👤 Cliente: @${aluguel.cliente}\n` : '') +
      `├› ─────────────────\n` +
      `├› Escolha uma opção abaixo:\n` +
      `╰› 🩷 Rayssa MD`;

    const isIOS = modoTexto(ctx);

    if (isIOS) {
      // Sessão numérica pra iOS
      const opcoes = [
        { label: '🔄 Renovar plano',       desc: 'Adicionar mais dias',           valor: 'renovar'    },
        { label: '🔁 Transferir grupo',     desc: 'Mover aluguel para outro grupo', valor: 'transferir' },
        { label: '💎 Assinar VIP do grupo', desc: 'Ativar VIP pra todos do grupo', valor: 'vipgp'      },
      ];
      criarSessao(ctx, {
        id:      'meubot',
        opcoes,
        tempoMs: 3 * 60_000,
        callback: async (ctx2, opcao) => processarOpcao(ctx2, opcao.valor, targetJid),
      });
      await enviarMenuNumerico(ctx, {
        titulo: 'MEU RAYSSA MD',
        emoji:  '🩷',
        header: `⏳ ${tempo} restante`,
        opcoes,
        tempo:  180,
      });
      return;
    }

    // ── Botões interativos ───────────────────────────────────────────
    await enviarBottomSheet(ctx, {
      body:      corpo,
      footer:    '🩷 Rayssa MD',
      listTitle: '⚙️ Opções do plano',
      sections:  [{
        title: '𝐒𝐞𝐥𝐞𝐜𝐢𝐨𝐧𝐞 𝐮𝐦𝐚 𝐨𝐩çã𝐨',
        rows: [
          { title: '🔄 Renovar plano',       description: 'Adicionar mais dias ao aluguel',    id: `${prefixo}alugar` },
          { title: '🔁 Transferir grupo',    description: 'Mover aluguel para outro grupo',     id: `meubot_transferir:${targetJid}` },
          { title: '💎 Assinar VIP do grupo', description: 'Ativar VIP para todos do grupo',   id: `${prefixo}comprarvipgp` },
        ],
      }],
    });
  },
};
