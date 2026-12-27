// ════════════════════════════════════════════════════════
//   RAYSSA MD — filtros/jogos_jogadas.js
//   Intercepta mensagens SEM prefixo e roteia para o jogo
//   ativo correspondente (Wordle, Mastermind, Velha, Ligue4,
//   Campo Minado, Simon Says). Também trata sim/não a convites.
// ════════════════════════════════════════════════════════
import { sessoesDoGrupo, getConvite, consumirConvite, ehParticipante, numero } from "../sistemas/jogos.js";

import * as wordleMod    from "../comandos/geral/jogos/wordle.js";
import * as mmMod        from "../comandos/geral/jogos/mastermind.js";
import * as velhaMod     from "../comandos/geral/jogos/velha.js";
import * as ligue4Mod    from "../comandos/geral/jogos/ligue4.js";
import * as cmMod        from "../comandos/geral/jogos/campominado.js";
import * as simonMod     from "../comandos/geral/jogos/simon.js";
import * as charadaMod   from "../comandos/geral/jogos/charada.js";
import * as emojiMod     from "../comandos/geral/jogos/emoji.js";
import * as bandeiraMod  from "../comandos/geral/jogos/bandeira.js";
import * as quizMod      from "../comandos/geral/jogos/quiz.js";

const handlers = {
  wordle:     wordleMod,
  mastermind: mmMod,
  velha:      velhaMod,
  ligue4:     ligue4Mod,
  campominado: cmMod,
  simon:      simonMod,
  charada:    charadaMod,
  emoji:      emojiMod,
  bandeira:   bandeiraMod,
  quiz:       quizMod,
};

function _normaliza(s){return String(s||"").trim();}
function _ehSim(t){return /^(sim|s|ss|aceitar|aceito|topo|topa|vou|quero|claro|👍|✅|👌)$/i.test(t.trim());}
function _ehNao(t){return /^(n[aã]o|n|nn|recusar|recuso|nem|passo|deixa|👎|❌)$/i.test(t.trim());}

export async function interceptarJogadas(ctx) {
  if (!ctx?.eGrupo) return false;
  const gid = ctx.jid || ctx.from;
  const texto = _normaliza(ctx.texto);
  const pref = ctx.prefixo || "!";

  // Menções (já resolvidas de @lid pelo context.js quando possível)
  const mencionados = ctx.mentionedJids
    || ctx.msg?.message?.extendedTextMessage?.contextInfo?.mentionedJid
    || [];

  // Se não há texto E não há menção, nada a fazer
  if (!texto && !mencionados.length) return false;
  // só prefixless
  if (texto && texto.startsWith(pref)) return false;

  // 1) Resposta a convite (sim/nao)
  if (texto) {
    const convite = getConvite(gid, ctx.autorJid);
    if (convite) {
      if (_ehSim(texto)) {
        consumirConvite(gid, ctx.autorJid);
        const mod = handlers[convite.tipo];
        if (mod?.aceitarConvite) await mod.aceitarConvite(ctx, convite);
        return true;
      }
      if (_ehNao(texto)) {
        consumirConvite(gid, ctx.autorJid);
        const mod = handlers[convite.tipo];
        if (mod?.recusarConvite) await mod.recusarConvite(ctx, convite);
        else await ctx.reply(`❌ @${ctx.autorNumber} recusou o convite.`, { mentions: [ctx.autorJid] });
        return true;
      }
    }
  }

  // 2) Jogada em sessão ativa
  const sessoes = sessoesDoGrupo(gid);
  if (!sessoes.length) return false;

  if (texto) {
    for (const sess of sessoes) {
      if (!ehParticipante(sess, ctx.autorJid)) continue;
      const mod = handlers[sess.tipo];
      if (!mod?.jogada) continue;
      try {
        const ok = await mod.jogada(ctx, sess, texto);
        if (ok) return true;
      } catch (e) { /* silencia */ }
    }
  }

  // 2.1) LOCK do duelo da velha:
  // se uma terceira pessoa mandar 1..9, a jogada NÃO chega ao jogo.
  // Essa checagem vem depois dos jogos dos quais ela participa para não
  // roubar uma jogada legítima de outro jogo no mesmo grupo.
  if (texto) {
    const velhaSess = sessoes.find(s => s.tipo === "velha");
    if (velhaSess && velhaMod?.partidaBloqueadaPara?.(ctx, velhaSess, texto)) {
      try {
        await ctx.conn.sendMessage(gid, {
          text: velhaMod.textoBloqueio(velhaSess),
          mentions: velhaMod.mencoesBloqueio(velhaSess),
        }, { quoted: ctx.msg });
      } catch {}
      return true;
    }
  }

  // 3) Convite via menção feita pelo host de uma sessão sua
  if (mencionados.length) {
    const autorNum = numero(ctx.autorJid);
    for (const sess of sessoes) {
      const host = sess.jogadores?.[0]?.jid;
      if (numero(host) !== autorNum) continue;
      const mod = handlers[sess.tipo];
      if (!mod?.convidar) continue;
      try {
        await mod.convidar(ctx, sess, mencionados);
        return true;
      } catch {}
    }
  }
  return false;
}

export default { interceptarJogadas };
