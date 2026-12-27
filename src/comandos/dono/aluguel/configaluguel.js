import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { botoesAtivos, enviarBottomSheet } from "../../../ajudantes/botoes.js";
import { modoTexto } from "../../../ajudantes/sessao_escolha.js";
import {
  getPlanosAluguel,
  setPrecoPlanoAluguel,
  CHAVES_CONFIG_ALUGUEL,
  getConfigAluguel,
  setConfigAluguel,
} from "../../../sistemas/aluguel.js";

const ONOFF = new Set(["1", "0"]);
const toStore = (v) => v === "1" ? "on" : "off";
const toStatus = (v) => v === "1" ? "✅ Ativado" : "❌ Desativado";
const BOTOES_PV = {
  planos: "📜 Ver planos",
  alugar: "🛒 Alugar bot",
  cortesia: "🎁 Cortesia",
  recarga: "🪙 Recarga",
  vip: "💎 VIP",
  vipgp: "👑 VIP grupo",
  saldo: "💰 Saldo",
};
const fmtValor = (v) => Number(v).toFixed(2).replace(".", ",");

function listaPrecos() {
  return getPlanosAluguel()
    .map((p) => `├› ${p.id}. ${p.label}: *${fmtValor(p.precoRC)} RC*`)
    .join("\n");
}

function painelTexto(ctx) {
  const p = ctx.prefixo;
  const pv = getConfigAluguel(CHAVES_CONFIG_ALUGUEL.botoesPv, "on");
  const planos = getConfigAluguel(CHAVES_CONFIG_ALUGUEL.botoesPlanos, "on");
  const itensPv = Object.entries(BOTOES_PV)
    .map(([id, nome]) => `${nome}: ${getConfigAluguel(CHAVES_CONFIG_ALUGUEL.botoesPvItens[id], "on")}`)
    .join(" • ");
  return [
    `╭━━━ 🧩 *CONFIGURAR ALUGUEL*`,
    `├›`,
    `┣━━━ 💸 *PREÇOS*`,
    listaPrecos(),
    `├› Alterar: ${p}configaluguel preco <id> <valor>`,
    `├›`,
    `┣━━━ 💬 *MENSAGENS DE PV*`,
    `├› ${p}configaluguel msgpv <texto>`,
    `├› ${p}configaluguel rodapepv <texto>`,
    `├› Variáveis: #nome# #numero# #suporte#`,
    `├›`,
    `┣━━━ 🔘 *BOTÕES*`,
    `├› PV inicial: *${pv}*`,
    `├› Lista de planos: *${planos}*`,
    `├› Itens PV: ${itensPv}`,
    `├› ${p}configaluguel botaopv 1/0`,
    `├› ${p}configaluguel botaopv <item> 1/0`,
    `├› ${p}configaluguel botaoplanos 1/0`,
    `╰┣━━━━━━━━━━━━━━╯`,
  ].join("\n");
}

async function enviarPainel(ctx) {
  const p = ctx.prefixo;
  if (!modoTexto(ctx)) {
    const ok = await enviarBottomSheet(ctx, {
      body: painelTexto(ctx),
      footer: "© Muylouco Labs • Rayssa MD 🩷",
      listTitle: "🧩 Configurar aluguel",
      sections: [
        {
          title: "💸 Preços",
          rows: [
            { title: "Ver preços", description: "Lista atual dos planos", id: `${p}configaluguel precos` },
            ...getPlanosAluguel().map((pl) => ({
              title: `Plano ${pl.id} — ${pl.label}`,
              description: `Atual: ${fmtValor(pl.precoRC)} RC`,
              id: `${p}configaluguel preco ${pl.id}`,
            })),
          ],
        },
        {
          title: "💬 Mensagens de PV",
          rows: [
            { title: "Mensagem inicial", description: "Use: msgpv <texto>", id: `${p}configaluguel msgpv` },
            { title: "Rodapé", description: "Use: rodapepv <texto>", id: `${p}configaluguel rodapepv` },
          ],
        },
        {
          title: "🔘 Botões",
          rows: [
            { title: "PV inicial — Ativar", description: "Enviar botões no privado", id: `${p}configaluguel botaopv 1` },
            { title: "PV inicial — Desativar", description: "Não enviar botões no privado", id: `${p}configaluguel botaopv 0` },
            ...Object.entries(BOTOES_PV).map(([id, nome]) => ({
              title: nome,
              description: "Use: botaopv item 1/0",
              id: `${p}configaluguel botaopv ${id}`,
            })),
            { title: "Planos — Ativar", description: "Enviar botões na lista de planos", id: `${p}configaluguel botaoplanos 1` },
            { title: "Planos — Desativar", description: "Não enviar botões na lista de planos", id: `${p}configaluguel botaoplanos 0` },
          ],
        },
      ],
    }).catch(() => false);
    if (ok) return;
  }
  return ctx.reply(__rmd_wrap(painelTexto(ctx)));
}

export default {
  nome: "configaluguel",
  aliases: ["cfgaluguel", "confaluguel", "aluguelconfig"],
  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(__rmd_wrap("🩷 Apenas o *dono* configura aluguel."));

    const sub = String(ctx.args?.[0] || "").toLowerCase();
    if (!sub) return enviarPainel(ctx);

    if (["precos", "preços", "planos"].includes(sub)) {
      return ctx.reply(__rmd_wrap(
        `╭━━━ 💸 *PREÇOS DO ALUGUEL*\n` +
        `${listaPrecos()}\n` +
        `├› Alterar: ${ctx.prefixo}configaluguel preco <id> <valor>\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    if (sub === "preco" || sub === "preço") {
      const id = Number(ctx.args?.[1]);
      const valor = ctx.args?.[2];
      if (!id || valor == null) {
        return ctx.reply(__rmd_wrap(
          `╭━━━ 💸 *ALTERAR PREÇO*\n` +
          `├› Uso: ${ctx.prefixo}configaluguel preco <id> <valor>\n` +
          `├› Ex: ${ctx.prefixo}configaluguel preco 3 29.90\n` +
          `${listaPrecos()}\n` +
          `╰┣━━━━━━━━━━━━━━╯`
        ));
      }
      const plano = setPrecoPlanoAluguel(id, valor);
      if (!plano) return ctx.reply(__rmd_wrap("🩷 Plano ou valor inválido."));
      return ctx.reply(__rmd_wrap(
        `╭━━━ ✅ *PREÇO ATUALIZADO*\n` +
        `├› Plano ${plano.id}: *${plano.label}*\n` +
        `├› Novo valor: *${fmtValor(plano.precoRC)} RC*\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    if (sub === "msgpv") {
      const texto = (ctx.args || []).slice(1).join(" ").trim();
      if (!texto) return ctx.reply(__rmd_wrap(`Uso: ${ctx.prefixo}configaluguel msgpv <texto>`));
      setConfigAluguel(CHAVES_CONFIG_ALUGUEL.pvBoasVindas, texto);
      return ctx.reply(__rmd_wrap("✅ Mensagem inicial do PV atualizada."));
    }

    if (sub === "rodapepv") {
      const texto = (ctx.args || []).slice(1).join(" ").trim();
      if (!texto) return ctx.reply(__rmd_wrap(`Uso: ${ctx.prefixo}configaluguel rodapepv <texto>`));
      setConfigAluguel(CHAVES_CONFIG_ALUGUEL.pvRodape, texto);
      return ctx.reply(__rmd_wrap("✅ Rodapé do PV atualizado."));
    }

    if (sub === "botaopv" || sub === "botoespv") {
      const item = String(ctx.args?.[1] || "").toLowerCase();
      if (BOTOES_PV[item]) {
        const vItem = String(ctx.args?.[2] || "").toLowerCase();
        if (!ONOFF.has(vItem)) return ctx.reply(__rmd_wrap(`Uso: ${ctx.prefixo}configaluguel botaopv ${item} 1/0`));
        setConfigAluguel(CHAVES_CONFIG_ALUGUEL.botoesPvItens[item], toStore(vItem));
        return ctx.reply(__rmd_wrap(`✅ Botão ${BOTOES_PV[item]} ${vItem === "1" ? "ativado" : "desativado"} com sucesso.`));
      }
      const v = item;
      if (!ONOFF.has(v)) return ctx.reply(__rmd_wrap(`Uso: ${ctx.prefixo}configaluguel botaopv 1/0`));
      setConfigAluguel(CHAVES_CONFIG_ALUGUEL.botoesPv, toStore(v));
      return ctx.reply(__rmd_wrap(`✅ Botões do PV ${v === "1" ? "ativados" : "desativados"} com sucesso.`));
    }

    if (sub === "botaoplanos" || sub === "botoesplanos") {
      const v = String(ctx.args?.[1] || "").toLowerCase();
      if (!ONOFF.has(v)) return ctx.reply(__rmd_wrap(`Uso: ${ctx.prefixo}configaluguel botaoplanos 1/0`));
      setConfigAluguel(CHAVES_CONFIG_ALUGUEL.botoesPlanos, toStore(v));
      return ctx.reply(__rmd_wrap(`✅ Botões da lista de planos ${v === "1" ? "ativados" : "desativados"} com sucesso.`));
    }

    return enviarPainel(ctx);
  },
};