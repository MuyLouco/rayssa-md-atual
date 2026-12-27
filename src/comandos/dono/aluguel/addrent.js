import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import {
  addAluguel, addAluguelDono, getAluguel, formatarTempo,
  PLANOS, isGrupoComPlanoAtivo, HORAS_INFINITO, setNomeGrupo,
} from "../../../sistemas/aluguel.js";
import { extractNumber } from "../../../ferramentas/utils.js";
import { box } from "../../../sistemas/box.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — dono/aluguel/addrent.js  (v2)
//
//   • Grupo SEM plano → adiciona (cliente ou dono).
//   • Grupo COM plano:
//       - Atual é INFINITO → bloqueia (a menos que troque o
//         número do cliente; nesse caso transfere o número).
//       - Novo é INFINITO  → vira infinito.
//       - Caso contrário   → SOMA os dias e (se cliente
//         diferente) TRANSFERE o assinante.
//   • Não cria linha duplicada (PRIMARY KEY group_jid).
// ════════════════════════════════════════════════════════

function parseTempo(str) {
  if (!str) return null;
  const s = String(str).trim().toLowerCase();
  const n = parseInt(s, 10);
  if (isNaN(n) || n < 0) return null;
  if (n === 0 && s.endsWith("d")) return HORAS_INFINITO;
  if (n <= 0) return null;
  if (s.endsWith("d")) return n * 24;
  if (s.endsWith("h")) return n;
  return null;
}
function isTempoToken(s) { return parseTempo(s) !== null; }

async function _trySetNome(ctx, jid) {
  try {
    const meta = await ctx.conn.groupMetadata(jid).catch(() => null);
    if (meta?.subject) setNomeGrupo(jid, meta.subject);
  } catch {}
}

export default {
  nome: "addrent",
  aliases: ["addaluguel"],
  apenasDono: true,

  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(__rmd_wrap("👑 Este comando é exclusivo do meu dono."));

    const { args, jid: grupoAtual } = ctx;

    if (args.length === 0) {
      return ctx.reply(__rmd_wrap(
        box("🩷 ADDRENT — COMO USAR", [
          `MODO CLIENTES (com número):`,
          `  !addrent 5511999.../30d`,
          `  !addrent 5511999.../linkgp/30d`,
          `  !addrent 5511999... 30d`,
          ``,
          `MODO DONO (sem número, dentro do gp):`,
          `  !addrent 1d   → 1 dia (dono)`,
          `  !addrent 0d   → ∞ infinito (dono)`,
          ``,
          `Planos: ${PLANOS.map(p => `${p.label}=${p.horas}h`).join(" | ")}`,
        ])
      ));
    }

    // Divide por "/" ou espaço
    const rawText = args.join(" ");
    const parts = rawText.includes("/")
      ? rawText.split("/").map(s => s.trim()).filter(Boolean)
      : rawText.trim().split(/\s+/);

    // ── MODO DONO ──
    if (parts.length === 1 && isTempoToken(parts[0])) {
      if (!grupoAtual || !grupoAtual.endsWith("@g.us")) {
        return ctx.reply(__rmd_wrap("🩷 Para usar o modo *dono*, rode `!addrent 1d` *dentro do grupo*."));
      }
      const horas = parseTempo(parts[0]);
      const atual = getAluguel(grupoAtual);

      if (atual && atual.horas >= HORAS_INFINITO) {
        return ctx.reply(__rmd_wrap(box("⚠️ GRUPO JÁ É INFINITO", [
          `Este grupo já tem plano *∞ infinito*${atual.dono ? " (dono)" : " (cliente)"}.`,
          `Nada a fazer.`,
        ])));
      }

      const r = addAluguelDono(grupoAtual, horas);
      await _trySetNome(ctx, grupoAtual);
      const add  = formatarTempo(horas);
      const tot  = formatarTempo(r.total);

      const linhas = [
        `📍 Grupo:  \`${grupoAtual.split("@")[0]}\``,
        `👑 Tipo:   Aluguel do dono`,
      ];
      if (r.eraCliente) linhas.push(`🔁 Convertido de cliente → dono`);
      linhas.push(r.renovado ? `➕ Renovado: +${add}` : `🆕 Novo:    ${add}`);
      linhas.push(`⏳ Total:   *${tot}*`);

      return ctx.reply(__rmd_wrap(box(
        r.renovado ? "✅ ALUGUEL DONO RENOVADO" : "✅ ALUGUEL DONO ADICIONADO",
        linhas,
      )));
    }

    // ── MODO CLIENTES ──
    let tempoIdx = -1;
    for (let i = parts.length - 1; i >= 0; i--) {
      if (parseTempo(parts[i])) { tempoIdx = i; break; }
    }
    if (tempoIdx === -1) {
      return ctx.reply(__rmd_wrap("🩷 Tempo inválido. Ex: `!addrent 5511999.../30d` ou `!addrent 1d` (dono)."));
    }
    const horas = parseTempo(parts[tempoIdx]);

    if (tempoIdx === 0) {
      return ctx.reply(__rmd_wrap("🩷 Informe o número do cliente. Ex: `!addrent 5511999.../30d`"));
    }

    const primNum = extractNumber(parts[0]);
    if (!primNum || primNum.length < 8) {
      return ctx.reply(__rmd_wrap(
        box("❌ NÚMERO OBRIGATÓRIO", [
          `Informe o número do responsável.`,
          ``,
          `Ex: *!addrent 5511999.../30d*`,
          ``,
          `Ou use modo dono: *!addrent 1d* dentro do grupo.`,
        ])
      ));
    }
    const cliente = primNum;

    let grupoJid = grupoAtual;
    for (let i = 1; i < tempoIdx; i++) {
      const p = parts[i];
      if (!p) continue;
      if (p.includes("@g.us")) { grupoJid = p; continue; }
      if (/^\d{5,}-\d{10,}$/.test(p)) { grupoJid = `${p}@g.us`; continue; }
      if (p.includes("chat.whatsapp.com")) { grupoJid = grupoAtual; continue; }
    }

    if (!grupoJid || !grupoJid.endsWith("@g.us")) {
      return ctx.reply(__rmd_wrap("🩷 Use no grupo ou informe o JID/link do grupo."));
    }

    const atual = getAluguel(grupoJid);

    // Atual infinito: só permite se a operação for trocar o cliente
    if (atual && atual.horas >= HORAS_INFINITO) {
      if (atual.dono) {
        return ctx.reply(__rmd_wrap(box("⚠️ GRUPO É DO DONO (∞)", [
          `Este grupo é *aluguel do dono infinito*.`,
          `Não há cliente para registrar.`,
        ])));
      }
      if (atual.cliente && extractNumber(atual.cliente) === cliente) {
        return ctx.reply(__rmd_wrap(box("⚠️ GRUPO JÁ É INFINITO", [
          `Cliente *${cliente}* já tem plano *∞ infinito* aqui.`,
          `Nada a fazer.`,
        ])));
      }
      // transfere número
      const r = addAluguel(grupoJid, cliente, horas);
      await _trySetNome(ctx, grupoJid);
      return ctx.reply(__rmd_wrap(box("🔁 ASSINANTE TRANSFERIDO (∞)", [
        `📍 Grupo:    \`${grupoJid.split("@")[0]}\``,
        atual.nome_grupo ? `📛 ${atual.nome_grupo}` : "",
        atual.cliente ? `👤 Anterior: wa.me/${extractNumber(atual.cliente) || atual.cliente}` : "",
        `👤 Novo:     wa.me/${cliente}`,
        `⏳ Mantido:  *∞ Infinito*`,
      ].filter(Boolean))));
    }

    const r = addAluguel(grupoJid, cliente, horas);
    await _trySetNome(ctx, grupoJid);
    const add   = formatarTempo(horas);
    const total = formatarTempo(r.total);

    const linhas = [
      `📍 Grupo:    \`${grupoJid.split("@")[0]}\``,
      `👤 Cliente:  wa.me/${cliente}`,
    ];
    if (r.transferido && r.anteriorCliente) {
      linhas.push(`🔁 Anterior: wa.me/${extractNumber(r.anteriorCliente) || r.anteriorCliente}`);
    }
    linhas.push(r.renovado ? `➕ Renovado: +${add}` : `🆕 Novo:     ${add}`);
    linhas.push(`⏳ Total:    *${total}*`);

    await ctx.reply(__rmd_wrap(box(
      r.renovado
        ? (r.transferido ? "🔁 PLANO RENOVADO + ASSINANTE TROCADO" : "✅ PLANO RENOVADO")
        : "✅ ALUGUEL ADICIONADO",
      linhas,
    )));

    try {
      await ctx.conn.sendMessage(grupoJid, {
        text: box("🩷 RAYSSA MD ATIVADO", [
          r.renovado
            ? `✅ Bot *renovado* +${add}!`
            : `✅ Bot liberado por *${add}*!`,
          `⏳ Tempo restante: *${total}*`,
          ``,
          `Use !planos para ver os planos.`,
        ]),
      });
    } catch {}
    try {
      const clienteJid = `${cliente}@s.whatsapp.net`;
      await ctx.conn.sendMessage(clienteJid, {
        text: box("🩷 ALUGUEL ATIVADO", [
          r.renovado && !r.transferido
            ? `✅ Seu aluguel foi *renovado* por *${add}*!`
            : r.transferido
              ? `✅ Você assumiu o aluguel deste grupo (+${add})!`
              : `✅ Seu aluguel foi *ativado* por *${add}*!`,
          ``,
          `⏳ Tempo total: *${total}*`,
        ]),
      });
    } catch {}
  },
};
