import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { ANTI_TIPOS, getAnti, getAntifloodModo, getAutofig, hasAntilink, hasBV, hasBV2, hasDesp, getAntipv, getAnticall, getGroupConfig } from "../../../banco/db.js";
import { isSoadm } from "../../../sistemas/restricoes.js";
import { ehAtivo as foguinhoAtivo } from "../../../sistemas/foguinho.js";
import { grupoAtivo as anivAtivo } from "../../../sistemas/aniversario.js";
import { getAutotranscricao } from "../../../filtros/autotranscricao.js";
import { getAutoAudioOn } from "../../../sistemas/autoaudio.js";
import { getAntiStatusMencao } from "../../../filtros/antistatusmencao.js";
import { getAntiStatus } from "../../../filtros/antistatus.js";

const status = (v) => v ? "✅ Ativado" : "❌ Desativado";
const modoAtivo = (v) => ![null, undefined, false, 0, "", "0", "off", "false", "inativo", "desativado"].includes(v);
const nomeAnti = (tipo) => `Anti${String(tipo || "").replace(/[^a-z0-9áéíóúç]/gi, "")}`;

export default {
  nome: "ativacoes",
  aliases: ["ativos", "statusbot", "configgrupo"],
  soGrupo: true,
  executar: async (ctx) => {
    const j = ctx.jid;
    const itens = [];

    for (const tipo of ANTI_TIPOS) itens.push(`${nomeAnti(tipo)}: ${status(modoAtivo(getAnti(j, tipo)))}`);
    itens.push(`Antilink: ${status(modoAtivo(getAnti(j, "link")) || hasAntilink(j))}`);
    itens.push(`Antiall: ${status(modoAtivo(getAnti(j, "all")))}`);
    itens.push(`Antidelete: ${status(getGroupConfig(j, "antidelete", "off") === "on")}`);
    itens.push(`Antiedit: ${status(getGroupConfig(j, "antiedit", "off") === "on")}`);
    itens.push(`Antistatus: ${status(modoAtivo(getAntiStatus(j)))}`);
    itens.push(`Antistatusmencao: ${status(getAntiStatusMencao(j))}`);
    itens.push(`Antiflood: ${status(modoAtivo(getAntifloodModo()))}`);
    itens.push(`Bemvindo: ${status(hasBV(j))}`);
    itens.push(`Bemvindo2: ${status(hasBV2(j))}`);
    itens.push(`Despedida: ${status(hasDesp(j))}`);
    itens.push(`Despedida2: ${status(getGroupConfig(j, "despedida2", "off") === "on")}`);
    itens.push(`Despedida3: ${status(getGroupConfig(j, "despedida3", "off") === "on")}`);
    itens.push(`Autofig: ${status(getAutofig(j))}`);
    itens.push(`Autotranscricao: ${status(getAutotranscricao(j))}`);
    itens.push(`Autottk: ${status(getGroupConfig(j, "autottk", "off") === "on")}`);
    itens.push(`Autottk2: ${status(getGroupConfig(j, "autottk2", "off") === "on")}`);
    itens.push(`Autoaudio: ${status(getAutoAudioOn(j))}`);
    itens.push(`Foguinho: ${status(foguinhoAtivo(j))}`);
    itens.push(`Aniversarios: ${status(anivAtivo(j))}`);
    itens.push(`Solicitacoes: ${status(getGroupConfig(j, "solicitacao", "off") === "on")}`);
    itens.push(`Soadm: ${status(isSoadm(j))}`);
    itens.push(`Antipv: ${status(getAntipv() !== "off")}`);
    itens.push(`Anticall: ${status(getAnticall())}`);

    return ctx.reply(__rmd_wrap(
      `𑁍༺ ⚙️ *ATIVAÇÕES* ༻𑁍\n\n` +
      itens.map(x => `𑁍 ${x}`).join("\n")
    ));
  },
};
