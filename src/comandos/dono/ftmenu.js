import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { setFotoMenu } from "../../ajudantes/menu_foto.js";
import { downloadMediaMessage } from "../../lib/baileys.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/dono/ftmenu.js
//   Define foto para cada menu.
//   v3 — detecção de alias robusta via texto original
// ════════════════════════════════════════════════════════




// ─── Mapa COMPLETO de todos os aliases → chave de menu ───
// REGRA de nomes para não conflitar:
//   menu principal : ftmenu     / fotomenu
//   menu geral     : ftmenug    / fotomenug
//   menu adm       : ftmenua    / fotomenua
//   menu dono      : ftmenudn   / fotomenudn  (dn = dono, evita conflito com "d" de downloads)
//                    ftmenudono / fotomenudono
//   menu downloads : ftmenudw   / fotomenudw  (dw = downloads)
//                    ftmenud    / fotomenud    (atalho curto, mantido para quem já usava)
//   menu consultas : ftmenuc    / fotomenuc
//   menu ia        : ftmenuia   / fotomenuia
//   menu freefire  : ftmenuff   / fotomenuff
//                    ftmenuf    / fotomenuf    (atalho curto ADICIONADO)
//   menu aluguel   : ftmenual   / fotomenual
//                    ftmenurent / fotomenurent
// ┣━━━━━━━━━━━━━━
const ALIAS_MAP = {
  // ── menu principal ──
  "fotomenu":      "menu",
  "ftmenu":        "menu",

  // ── menu geral ──
  "fotomenug":     "menugeral",
  "ftmenug":       "menugeral",

  // ── menu adm ──
  "fotomenua":     "menuadm",
  "ftmenua":       "menuadm",

  // ── menu dono (usa "dn" para não conflitar com "d" de downloads) ──
  "fotomenudn":    "menudono",
  "ftmenudn":      "menudono",
  "fotomenudono":  "menudono",
  "ftmenudono":    "menudono",

  // ── menu downloads (atalho "d" mantido + "dw" principal) ──
  "fotomenudw":    "menudownloads",
  "ftmenudw":      "menudownloads",
  "fotomenud":     "menudownloads",   // atalho curto → downloads
  "ftmenud":       "menudownloads",   // atalho curto → downloads

  // ── menu consultas ──
  "fotomenuc":     "menuconsultas",
  "ftmenuc":       "menuconsultas",

  // ── menu ia ──
  // ── menu freefire (atalho "f" ADICIONADO + "ff" principal) ──
  "fotomenuff":    "menufreefire",
  "ftmenuff":      "menufreefire",
  "fotomenuf":     "menufreefire",    // atalho curto NOVO
  "ftmenuf":       "menufreefire",    // atalho curto NOVO

  // ── menu aluguel ──
  "fotomenual":    "menualuguel",
  "ftmenual":      "menualuguel",
  "fotomenurent":  "menualuguel",
  "ftmenurent":    "menualuguel",
};

// ─── Extrai imageMessage de qualquer wrapper ┣━━━━━━━━━━━━━━
function extrairImageMsg(msgContent) {
  if (!msgContent) return null;
  return (
    msgContent.imageMessage ||
    msgContent.viewOnceMessage?.message?.imageMessage ||
    msgContent.viewOnceMessageV2?.message?.imageMessage ||
    msgContent.ephemeralMessage?.message?.imageMessage ||
    null
  );
}

// ─── Detecta qual menu pelo texto original da mensagem ────
// Estratégia: lê o texto bruto para pegar exatamente o que
// o usuário digitou, sem depender de ctx.comandoNome que
// pode estar normalizado para o nome principal do módulo.
function detectarAlvo(ctx) {
  // 1ª opção: ctx.comandoNome setado pelo handler (alias digitado)
  const porNome = ctx.comandoNome || ctx.comando || "";
  if (porNome && ALIAS_MAP[porNome.toLowerCase()]) {
    return ALIAS_MAP[porNome.toLowerCase()];
  }

  // 2ª opção: extrai do texto bruto da mensagem (após o prefixo)
  const textoRaw = (ctx.texto || ctx.body || "").trim().toLowerCase();
  // Remove o prefixo e pega a primeira palavra
  const semPrefixo = textoRaw.replace(/^[^a-z]+/, "");
  const primeiraWord = semPrefixo.split(/\s+/)[0] || "";
  if (primeiraWord && ALIAS_MAP[primeiraWord]) {
    return ALIAS_MAP[primeiraWord];
  }

  // 3ª opção: varre o texto procurando qualquer alias conhecido
  for (const alias of Object.keys(ALIAS_MAP).sort((a, b) => b.length - a.length)) {
    if (textoRaw.includes(alias)) return ALIAS_MAP[alias];
  }

  // Fallback: menu principal (só chegou aqui se digitou exatamente "fotomenu"/"ftmenu")
  return "menu";
}

export default {
  nome: "fotomenu",
  // Todos os aliases registrados no handler
  aliases: Object.keys(ALIAS_MAP).filter(a => a !== "fotomenu"),

  executar: async (ctx) => {
    if (!ctx.eDono && !ctx.eAdminBot)
      return ctx.reply(__rmd_wrap("🩷 Apenas *admins do bot / dono* podem definir fotos dos menus."));

    // Detecta o menu alvo de forma robusta
    const alvoMenu = detectarAlvo(ctx);
    const nomeExib = NOMES[alvoMenu] || alvoMenu;

    // Alias que o usuário usou (para exibir no erro)
    const cmdUsado = (ctx.comandoNome || ctx.comando || "fotomenu").toLowerCase();

    // ── Procura imagem em 2 lugares ┣━━━━━━━━━━━━━━
    // 1) Mensagem citada
    // 2) Mensagem atual (foto enviada com legenda = o comando)
    let imgMsg  = null;
    let wrapMsg = null;

    // Caso 1: citou uma foto
    if (ctx.temCitacao && ctx.quotedMsg) {
      const q = extrairImageMsg(ctx.quotedMsg);
      if (q) { imgMsg = q; wrapMsg = { message: ctx.quotedMsg }; }
    }

    // Caso 2: foto enviada junto com o comando
    if (!imgMsg && ctx.msg?.message) {
      const d = extrairImageMsg(ctx.msg.message);
      if (d) { imgMsg = d; wrapMsg = ctx.msg; }
    }

    if (!imgMsg || !wrapMsg) {
      return ctx.reply(__rmd_wrap(
        `📸 *Cite ou envie* uma imagem junto com o comando para definir a foto do *${nomeExib}*.\n\n` +
        `_Exemplo: envie a foto com a legenda_ \`${ctx.prefixo}${cmdUsado}\``
      ));
    }

    let buffer;
    try {
      buffer = await downloadMediaMessage(wrapMsg, "buffer", {});
    } catch {
      buffer = null;
    }

    if (!buffer || !buffer.length) {
      return ctx.reply(__rmd_wrap("❌ Não consegui baixar a imagem. Tente novamente."));
    }

    const mime    = imgMsg.mimetype || "image/jpeg";
    const dataUrl = `data:${mime};base64,${buffer.toString("base64")}`;
    setFotoMenu(alvoMenu, dataUrl);
    return ctx.reply(__rmd_wrap(`✅ Foto do *${nomeExib}* definida com sucesso! 🩷`));
  },
};
