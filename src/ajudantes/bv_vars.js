import { config } from "../ferramentas/config.js";
import { getDonoPrincipal } from "../banco/db.js";

// ════════════════════════════════════════════════════════ \\
//        RAYSSA MD — helpers/bv_vars.js                  \\
//   Substitui as variáveis das legendas de BV/Saiu         \\
//   Veja LISTA_VARS abaixo para todas as variáveis.        \\
// ════════════════════════════════════════════════════════ \\




function dataHora() {
  const d = new Date();
  const tempo = d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const hora  = d.toLocaleTimeString("pt-BR", {
    timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit",
  });
  // Hora local (0-23) em São Paulo para a saudação
  const h = parseInt(
    d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", hour12: false }).slice(0, 2),
    10,
  );
  let saudacao = "Boa noite";
  if (h >= 5  && h < 12) saudacao = "Bom dia";
  else if (h >= 12 && h < 18) saudacao = "Boa tarde";
  return { tempo, hora, saudacao };
}

function aplicar(template, dados = {}) {
  if (!template) return "";
  const { tempo, hora, saudacao } = dataHora();

  const numero    = dados.numero    || "";
  const nome      = dados.nome      || numero || "";
  const nomeGp    = dados.nomeGrupo || "";
  const descGp    = dados.descGrupo || "";
  const numBot    = dados.botNumber || "";
  const nomeBot   = dados.botNome   || "Rayssa MD";
  const nickDono  = dados.nickDono  || getDonoPrincipal() || "";
  const prefixo   = dados.prefixo   || config.prefix;
  const status    = dados.status    || "Ativo";
  const estado    = dados.estado    || "—";
  const membros   = dados.membros   != null ? String(dados.membros) : "";

  return String(template)
    // ── Saudação ──
    .replace(/#saudacao#/gi,   saudacao)
    .replace(/#saudação#/gi,   saudacao)
    // ── Data / hora ──
    .replace(/#tempo#/gi,      tempo)
    .replace(/#data#/gi,       tempo)
    .replace(/#hora#/gi,       hora)
    // ── Grupo ──
    .replace(/#nomedogp#/gi,   nomeGp)
    .replace(/#nomegrupo#/gi,  nomeGp)
    .replace(/#descrição#/gi,  descGp)
    .replace(/#descricao#/gi,  descGp)
    .replace(/#membros#/gi,    membros)
    // ── Membro ──
    .replace(/#numerodele#/gi, numero)
    .replace(/#nomedele#/gi,   nome)
    .replace(/#nome#/gi,       nome)
    .replace(/#numero#/gi,     numero)
    .replace(/#wame#/gi,       `wa.me/${numero}`)
    .replace(/#status#/gi,     status)
    .replace(/#estado#/gi,     estado)
    // ── Bot / sistema ──
    .replace(/#numerobot#/gi,  numBot)
    .replace(/#nomebot#/gi,    nomeBot)
    .replace(/#nickdono#/gi,   nickDono)
    .replace(/#prefixo#/gi,    prefixo)
    // compatibilidade com {{numero}} / {{nome}} antigos
    .replace(/\{\{numero\}\}/g, numero)
    .replace(/\{\{nome\}\}/g,   nome);
}

// Lista organizada de TODAS as variáveis (usada nos comandos de legenda)
const LISTA_VARS =
  `╭── 📋 *VARIÁVEIS DISPONÍVEIS* ╮\n` +
  `┃\n` +
  `├› 🌅 *Saudação*\n` +
  `├› #saudacao# → Bom dia/tarde/noite\n` +
  `┃\n` +
  `├› 👤 *Membro*\n` +
  `├› @#numero# → marca a pessoa (@)\n` +
  `├› #numero# → número\n` +
  `├› #nome# → nome (ou @)\n` +
  `├› #wame# → link wa.me\n` +
  `├› #nomedele# / #numerodele#\n` +
  `┃\n` +
  `├› 👥 *Grupo*\n` +
  `├› #nomedogp# → nome do grupo\n` +
  `├› #descrição# → descrição do grupo\n` +
  `├› #membros# → total de membros\n` +
  `┃\n` +
  `├› 🤖 *Bot / Sistema*\n` +
  `├› #nomebot# #numerobot#\n` +
  `├› #nickdono# #prefixo#\n` +
  `├› #hora# #data# (tempo)\n` +
  `├› #status# #estado#\n` +
  `╰┣━━━━━━━━━━━━━━╯`;

export { aplicar, LISTA_VARS };
