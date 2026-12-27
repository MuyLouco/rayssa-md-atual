import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { transferirAtividade } from "../../banco/db.js";
import { toJid, extractNumber } from "../../ferramentas/utils.js";

// Transfere TODAS as atividades (msg/cmd/audio/fig/video) de um usuário para outro
// no grupo atual. Uso: trfrmsg @origem @destino  (ou números puros)

const pendentes = new Map();

function chavePendente(ctx) {
  return `${ctx.jid}|${ctx.autorNumber}`;
}

function limparTexto(s) {
  return String(s || "")
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u2066-\u2069]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function participantePorNumero(ctx, numero) {
  const alvo = String(numero || "").replace(/\D/g, "");
  if (!alvo || !ctx.groupMeta?.participants) return null;
  return ctx.groupMeta.participants.find((p) => {
    const vals = [p?.id, p?.phoneNumber, p?.lid]
      .map(extractNumber)
      .filter(Boolean);
    return vals.includes(alvo);
  }) || null;
}

function resolverNumeroMencao(ctx, jid) {
  const n = extractNumber(jid);
  if (/^\d{10,15}$/.test(n)) return n;
  if (!n || !ctx.groupMeta?.participants) return "";
  for (const p of ctx.groupMeta.participants) {
    const vals = [p?.phoneNumber, p?.id]
      .map(extractNumber)
      .filter((v) => /^\d{10,15}$/.test(v));
    const achou = vals.find((v) => v.endsWith(n));
    if (achou) return achou;
  }
  return "";
}

function nomesParticipante(p) {
  if (!p || typeof p !== "object") return [];
  return [p.notify, p.name, p.verifiedName, p.pushName, p.shortName, p.displayName]
    .filter(Boolean)
    .map(limparTexto)
    .filter(Boolean);
}

function ordenarMencoesPorTexto(ctx, numeros) {
  const texto = String(ctx.texto || "");
  const pedacos = Array.from(texto.matchAll(/@([^@]+)/g))
    .map((m) => limparTexto(m[1]))
    .filter(Boolean);
  if (pedacos.length < 2) return null;

  const usados = new Set();
  const ordenados = [];
  for (const pedaco of pedacos) {
    let achou = null;
    for (const n of numeros) {
      if (usados.has(n)) continue;
      const p = participantePorNumero(ctx, n);
      const nomes = nomesParticipante(p);
      const bateNome = nomes.some((nome) => nome && (pedaco.includes(nome) || nome.includes(pedaco)));
      const bateNumero = pedaco.includes(n.slice(-4)) || pedaco.includes(n);
      if (bateNome || bateNumero) { achou = n; break; }
    }
    if (achou) {
      usados.add(achou);
      ordenados.push(achou);
    }
    if (ordenados.length === 2) return ordenados;
  }
  return null;
}

function numerosDigitados(args = []) {
  const partes = args
    .map((a) => String(a || "").replace(/\D/g, ""))
    .filter(Boolean);
  const out = [];
  for (let i = 0; i < partes.length; i++) {
    let atual = partes[i];
    while (atual.length < 10 && i + 1 < partes.length) {
      atual += partes[++i];
    }
    if (atual.length >= 10 && atual.length <= 15) out.push(atual);
  }
  return out;
}

function parseAlvos(ctx) {
  const ms = [...new Set((ctx.mentionedJids || [])
    .map((jid) => resolverNumeroMencao(ctx, jid))
    .filter(Boolean))];
  const nums = numerosDigitados(ctx.args || []);

  if (ms.length >= 2) {
    const ordenados = ordenarMencoesPorTexto(ctx, ms);
    if (ordenados) return { alvos: ordenados, ambiguo: false };
    return { alvos: [ms[0], ms[1]], ambiguo: true };
  }

  if (ms.length === 1 && nums.length >= 1) {
    const outro = nums.find(n => n !== ms[0]);
    if (outro) return { alvos: [ms[0], outro], ambiguo: false };
  }
  if (nums.length >= 2) return { alvos: [nums[0], nums[1]], ambiguo: false };
  return null;
}

async function executarTransferencia(ctx, de, para) {
  if (de === para) {
    return ctx.reply(__rmd_wrap("🩷 Os dois alvos são a mesma pessoa."));
  }

  const { transferido } = transferirAtividade(ctx.jid, de, para);
  const total = Object.values(transferido).reduce((a, b) => a + b, 0);

  if (!total) {
    return ctx.conn.sendMessage(ctx.jid, {
      text:
        `╭── 🔁 *NADA A TRANSFERIR* ┣━━━━━━━━━━━━━━╮\n` +
        `├› @${de} não possui atividade neste grupo.\n` +
        `╰┣━━━━━━━━━━━━━━╯`,
      mentions: [toJid(de), toJid(para)],
    }, { quoted: ctx.msg });
  }

  const linhas = Object.entries(transferido)
    .map(([t, v]) => `├› ◈ ${t}: ${v}`);

  await ctx.conn.sendMessage(ctx.jid, {
    text:
      `╭── 🔁 *MSGS TRANSFERIDAS* ┣━━━━━━━━━━━━━━╮\n` +
      `├› 👤 De:    @${de}\n` +
      `├› 👤 Para:  @${para}\n` +
      `├› 📊 Total: ${total}\n` +
      linhas.join("\n") + `\n` +
      `╰┣━━━━━━━━━━━━━━╯`,
    mentions: [toJid(de), toJid(para)],
  }, { quoted: ctx.msg });
}

export default {
  nome: "trfrmsg",
  aliases: ["tsfrmsg", "transferirmsg"],
  soGrupo: true,
  executar: async (ctx) => {
    const sub = String(ctx.args?.[0] || "").toLowerCase();
    if (["confirmar", "confirma", "ok"].includes(sub)) {
      const p = pendentes.get(chavePendente(ctx));
      if (!p || p.expira < Date.now()) {
        pendentes.delete(chavePendente(ctx));
        return ctx.reply(__rmd_wrap("🩷 Não há transferência pendente para confirmar."));
      }
      pendentes.delete(chavePendente(ctx));
      return executarTransferencia(ctx, p.de, p.para);
    }
    if (["cancelar", "cancela", "cancel"].includes(sub)) {
      pendentes.delete(chavePendente(ctx));
      return ctx.reply(__rmd_wrap("✅ Transferência cancelada com sucesso."));
    }

    const parsed = parseAlvos(ctx);
    if (!parsed) {
      return ctx.reply(__rmd_wrap(
        `╭── 🔁 *TRFRMSG* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Uso: ${ctx.prefixo}trfrmsg @origem @destino\n` +
        `├› Uso: ${ctx.prefixo}trfrmsg número número\n` +
        `├› Se usar @ e o WhatsApp inverter a ordem,\n` +
        `├› o bot pede confirmação antes de transferir.\n` +
        `├› Transfere TODAS as msgs/cmds/áudios/figs/vídeos\n` +
        `├› do rankativo/checkativo da pessoa A para a B.\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    const [de, para] = parsed.alvos;
    if (parsed.ambiguo) {
      pendentes.set(chavePendente(ctx), { de, para, expira: Date.now() + 60_000 });
      return ctx.conn.sendMessage(ctx.jid, {
        text:
          `╭── ⚠️ *CONFIRMAR TRFRMSG* ┣━━━━━━━━━━━━━━╮\n` +
          `├› O WhatsApp não entregou a ordem exata das @.\n` +
          `├› Vou transferir DE @${de}\n` +
          `├› PARA @${para}\n` +
          `├› Se estiver certo: ${ctx.prefixo}trfrmsg confirmar\n` +
          `├› Se estiver errado: ${ctx.prefixo}trfrmsg cancelar\n` +
          `├› Dica: usando números puros não precisa confirmar.\n` +
          `╰┣━━━━━━━━━━━━━━╯`,
        mentions: [toJid(de), toJid(para)],
      }, { quoted: ctx.msg });
    }
    return executarTransferencia(ctx, de, para);
  },
};
