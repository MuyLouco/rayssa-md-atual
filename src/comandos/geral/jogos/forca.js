// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/jogos/forca.js
//   Jogo PÚBLICO do grupo. Sem convite, sem dono, sem dif.
//   Tentativas via !fc <letra|palavra>. Só admin encerra.
// ════════════════════════════════════════════════════════
import { getSessao, setSessao, delSessao, tocar } from "../../../sistemas/jogos.js";
import { sortearPalavra } from "./_palavras.js";

const TIPO = "forca";
const MAX_ERROS = 6;

const BONECOS = [
`+---+\n|   |\n|\n|\n|\n|`,
`+---+\n|   |\n|   O\n|\n|\n|`,
`+---+\n|   |\n|   O\n|   |\n|\n|`,
`+---+\n|   |\n|   O\n|  /|\n|\n|`,
`+---+\n|   |\n|   O\n|  /|\\\n|\n|`,
`+---+\n|   |\n|   O\n|  /|\\\n|  /\n|`,
`+---+\n|   |\n|   Ø\n|  /|\\\n|  / \\\n|`,
];

function semAcento(s){return String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();}
function mascarar(palavra, letras){
  return palavra.split("").map(c => letras.has(c) ? c.toUpperCase() : "_").join(" ");
}
function render(sess){
  return [
    `💀 *JOGO DA FORCA* 💀`,
    ``,
    `📚 Dica: ${sess.dica || "—"}`,
    ``,
    "```",
    BONECOS[Math.min(sess.erros, MAX_ERROS)],
    "```",
    `🔤 Palavra:`,
    mascarar(sess.palavra, sess.letras),
    ``,
    `🔠 Letras usadas: ${[...sess.usadas].map(l=>l.toUpperCase()).join(", ") || "Nenhuma"}`,
  ].join("\n");
}

function ajuda(prefixo){
  return [
    `💀 *FORCA*`,
    ``,
    `Jogo público do grupo.`,
    `Qualquer um participa.`,
    ``,
    `*Como usar:*`,
    `${prefixo}forca  — inicia a partida`,
    `${prefixo}fc <letra>  — tentar letra`,
    `${prefixo}fc <palavra>  — chutar palavra`,
    ``,
    `Encerrar: ${prefixo}stopforca (só *administradores*).`,
  ].join("\n");
}

const startCmd = {
  nome: "forca",
  soGrupo: true,
  executar: async (ctx) => {
    const gid = ctx.jid || ctx.from;
    if (getSessao(gid, TIPO)) return ctx.reply(`🩷 Já há Forca em andamento. *${ctx.prefixo}stopforca* (admin).`);
    if ((ctx.args?.length || 0) > 0 && /ajuda|help/i.test(ctx.args[0])) return ctx.reply(ajuda(ctx.prefixo));
    const tam = 4 + Math.floor(Math.random()*4);
    const [palavra, dica] = sortearPalavra(tam);
    const sess = {
      tipo: TIPO,
      palavra: semAcento(palavra),
      dica,
      letras: new Set(),
      usadas: new Set(),
      erros: 0,
    };
    setSessao(gid, TIPO, sess);
    await ctx.reply(render(sess) + `\n\nUse *${ctx.prefixo}fc <letra>* ou *${ctx.prefixo}fc <palavra>*`);
  },
};

const tentarCmd = {
  nome: "fc",
  soGrupo: true,
  executar: async (ctx) => {
    const gid = ctx.jid || ctx.from;
    const sess = getSessao(gid, TIPO);
    if (!sess) return ctx.reply(`🩷 Não há Forca em andamento. Inicie com *${ctx.prefixo}forca*.`);
    const arg = semAcento((ctx.args || []).join(""));
    if (!arg) return ctx.reply(`🩷 Use *${ctx.prefixo}fc <letra>* ou *${ctx.prefixo}fc <palavra>*.`);
    tocar(sess);

    // chute de palavra inteira
    if (arg.length > 1){
      if (arg === sess.palavra){
        delSessao(gid, TIPO);
        return ctx.conn.sendMessage(gid, {
          text: `🏆 *VENCEDOR*\n\n@${ctx.autorNumber} descobriu a palavra!\n\n🔤 Palavra: *${sess.palavra.toUpperCase()}*`,
          mentions: [ctx.autorJid],
        }, { quoted: ctx.msg });
      }
      sess.erros += 1;
      if (sess.erros >= MAX_ERROS){
        delSessao(gid, TIPO);
        return ctx.reply(`☠️ *ENFORCADO* ☠️\n\n` + "```\n"+BONECOS[MAX_ERROS]+"\n```" + `\n\n📚 Dica: ${sess.dica}\n🔤 Palavra: *${sess.palavra.toUpperCase()}*\n\n❌ O grupo não conseguiu descobrir a palavra.`);
      }
      return ctx.reply(`❌ Palavra incorreta.\n\n` + render(sess));
    }

    // letra
    const l = arg;
    if (!/^[a-z]$/.test(l)) return ctx.reply(`🩷 Use uma letra ou a palavra inteira.`);
    if (sess.usadas.has(l)) return ctx.reply(`⚠️ A letra "${l.toUpperCase()}" já foi utilizada.`);
    sess.usadas.add(l);
    if (sess.palavra.includes(l)){
      sess.letras.add(l);
      const acabou = sess.palavra.split("").every(c => sess.letras.has(c));
      if (acabou){
        delSessao(gid, TIPO);
        return ctx.conn.sendMessage(gid, {
          text: `🏆 *VENCEDOR*\n\n@${ctx.autorNumber} completou a palavra!\n\n🔤 Palavra: *${sess.palavra.toUpperCase()}*`,
          mentions: [ctx.autorJid],
        }, { quoted: ctx.msg });
      }
      return ctx.reply(render(sess));
    }
    sess.erros += 1;
    if (sess.erros >= MAX_ERROS){
      delSessao(gid, TIPO);
      return ctx.reply(`☠️ *ENFORCADO* ☠️\n\n` + "```\n"+BONECOS[MAX_ERROS]+"\n```" + `\n\n📚 Dica: ${sess.dica}\n🔤 Palavra: *${sess.palavra.toUpperCase()}*\n\n❌ O grupo não conseguiu descobrir a palavra.`);
    }
    return ctx.reply(render(sess));
  },
};

const stopCmd = {
  nome: "stopforca",
  soGrupo: true,
  executar: async (ctx) => {
    const gid = ctx.jid || ctx.from;
    const sess = getSessao(gid, TIPO);
    if (!sess) return ctx.reply("🩷 Não há Forca em andamento.");
    if (!ctx.eAdminGrupo && !ctx.eAdminBot && !ctx.eDono){
      return ctx.reply("❌ Apenas administradores podem encerrar a Forca.");
    }
    delSessao(gid, TIPO);
    return ctx.reply(`🛑 *FORCA ENCERRADA*\n\nPalavra: *${sess.palavra.toUpperCase()}*`);
  },
};

export default [startCmd, tentarCmd, stopCmd];
