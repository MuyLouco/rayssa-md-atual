import { botoesAtivos, enviarBotoes, enviarBottomSheet, btn } from "../../../ajudantes/botoes.js";
import { criarSessao, modoTexto, enviarMenuNumerico } from "../../../ajudantes/sessao_escolha.js";
import { getSaldo, getCortesiaCreditos } from "../../../sistemas/saldo.js";
import { isGrupoComPlanoAtivo, getAluguel, formatarTempo } from "../../../sistemas/aluguel.js";
import { isVip, isVipGrupo } from "../../../sistemas/vip.js";
import { wrapReply } from "../../../nucleo/ui_visual.js";
import { executarComando } from "../../handler.js";

const SUPORTE_NUM = String(process.env.SUPORTE_NUM || "559991412263").replace(/\D/g, "")

// ── Seções do catálogo ────────────────────────────────────
const SECOES = [
  {
    titulo: "SERVIÇOS",
    emoji:  "📦",
    itens: [
      { emoji: "🤖", label: "Alugar o bot",        cmd: "alugar"          },
      { emoji: "💎", label: "VIP individual",       cmd: "comprarvip"      },
      { emoji: "👑", label: "VIP de grupo",         cmd: "comprarvipgp"    },
    ],
  },
  {
    titulo: "BENEFÍCIOS",
    emoji:  "🌟",
    itens: [
      { emoji: "📋", label: "Benefícios do bot",   cmd: "beneficios"      },
      { emoji: "💎", label: "Benefícios VIP",      cmd: "beneficiosvip"   },
    ],
  },
  {
    titulo: "SALDO",
    emoji:  "💳",
    itens: [
      { emoji: "🪙", label: "Recarregar RC",   cmd: "recarga"         },
      { emoji: "💰", label: "Meu saldo",       cmd: "saldo"           },
      { emoji: "💸", label: "Transferir",      cmd: "transferirsaldo" },
    ],
  },
  {
    titulo: "PLANOS",
    emoji:  "📜",
    itens: [
      { emoji: "📜", label: "Ver todos os planos", cmd: "planos" },
    ],
  },
  {
    titulo: "EXTRAS",
    emoji:  "🎁",
    itens: [
      { emoji: "🎁", label: "Teste grátis",    cmd: "cortesia" },
      { emoji: "📋", label: "Status do bot",   cmd: "meubot"   },
    ],
  },
]

// Lista plana na ordem das seções (pra sessão numérica)
const CATEGORIAS = SECOES.flatMap(s => s.itens)

function buildStatus(ctx) {
  const { autorJid, jid, eGrupo } = ctx
  const rc        = getSaldo(autorJid)
  const cort      = getCortesiaCreditos(autorJid)
  const vipInd    = isVip(autorJid)
  const vipGp     = eGrupo && isVipGrupo(jid)
  const alugReg   = eGrupo ? getAluguel(jid) : null
  const alugAtivo = alugReg && alugReg.horas > 0
  return { rc, cort, vipInd, vipGp, alugAtivo, alugReg }
}

function buildTexto(ctx) {
  const st = buildStatus(ctx)

  const vipStr  = st.vipInd ? "💎 VIP" : st.vipGp ? "👑 VIP Grupo" : "sem VIP"
  const botStr  = ctx.eGrupo
    ? st.alugAtivo ? `🤖 ${formatarTempo(st.alugReg.horas)}` : "🤖 sem bot"
    : null
  const cortStr = st.cort > 0 ? `🎁 ${st.cort}` : null

  const statusLine = [`🪙 *${st.rc.toFixed(2)} RC*`, vipStr, botStr, cortStr]
    .filter(Boolean).join("   ")

  // Numera globalmente pelos índices de CATEGORIAS
  let n = 1
  const out = [
    `╭━━━ 🛍️ *LOJA RAYSSA MD*`,
    `│`,
    `├› ${statusLine}`,
    `│`,
  ]

  for (const sec of SECOES) {
    out.push(`┣━━━ ${sec.emoji} *${sec.titulo}*`)
    for (const it of sec.itens) {
      out.push(`├› *${n++}.* ${it.emoji} ${it.label}`)
    }
    out.push(`│`)
  }

  out.push(`├› 💬 Suporte wa.me/${SUPORTE_NUM}`)
  out.push(`╰› 🩷 Rayssa MD`)
  return out.join("\n")
}

async function callbackCategoria(ctx2, opcao) {
  ctx2.texto = `${ctx2.prefixo || "!"}${opcao.cmd}`
  ctx2.args  = []
  return executarComando(ctx2)
}

export default {
  nome:    "lojaray",
  aliases: ["catalogo", "catálogo", "store"],
  semPrefixo: true,
  desc:    "Loja Rayssa MD 🛍️",

  executar: async (ctx) => {
    const p     = ctx.prefixo || "!"
    const isIOS = modoTexto(ctx)
    const st    = buildStatus(ctx)
    const texto = buildTexto(ctx)

    // ── iOS / sem botões ─────────────────────────────────
    if (isIOS) {
      criarSessao(ctx, {
        id:       "lojaray",
        opcoes:   CATEGORIAS,
        tempoMs:  3 * 60_000,
        callback: callbackCategoria,
      })

      const vipStr = st.vipInd ? "💎 VIP" : st.vipGp ? "👑 VIP Grupo" : "sem VIP"
      const botStr = ctx.eGrupo
        ? st.alugAtivo ? `🤖 ${formatarTempo(st.alugReg.horas)}` : "🤖 sem bot"
        : null

      await enviarMenuNumerico(ctx, {
        titulo: "LOJA RAYSSA MD",
        emoji:  "🛍️",
        header: [`🪙 ${st.rc.toFixed(2)} RC`, vipStr, botStr].filter(Boolean).join("   "),
        secoes: SECOES.map(s => ({
          titulo: `${s.emoji} ${s.titulo}`,
          itens:  s.itens.map(it => ({ label: `${it.emoji} ${it.label}` })),
        })),
        tempo: 180,
      })
      return
    }

    // ── Android com botões ────────────────────────────────
    const mkRows = itens => itens.map(it => ({
      title: `${it.emoji} ${it.label}`,
      id:    `${p}${it.cmd}`,
    }))

    const ok = await enviarBottomSheet(ctx, {
      body:      texto,
      footer:    '🩷 Rayssa MD',
      listTitle: '📦 Serviços & Saldo',
      sections:  [
        { title: 'Bot e VIP',   rows: mkRows(SECOES[0].itens) },
        { title: 'Benefícios',  rows: mkRows(SECOES[1].itens) },
        { title: 'Saldo',       rows: mkRows(SECOES[2].itens) },
        { title: 'Planos',      rows: mkRows(SECOES[3].itens) },
        { title: 'Extras',      rows: mkRows(SECOES[4].itens) },
      ],
      extraButtons: [
        { name: 'cta_url', buttonParamsJson: JSON.stringify({ display_text: '💬 Suporte', url: `https://wa.me/${SUPORTE_NUM}` }) },
      ],
    }).catch(() => false)

    if (!ok) {
      criarSessao(ctx, {
        id:       "lojaray",
        opcoes:   CATEGORIAS,
        tempoMs:  3 * 60_000,
        callback: callbackCategoria,
      })
      await ctx.reply(wrapReply(texto))
    }
  },
}
