import { wrapReply as __rmd_wrap } from "../nucleo/ui_visual.js";
import { getConfig, setConfig } from "../banco/db.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — ajudantes/menu_foto.js
//   Helper: salvar/recuperar/enviar foto dos menus
//   CORRIGIDO: download robusto (legenda + citação + direto)
// ════════════════════════════════════════════════════════



// Mapa: chave do menu → chave no DB
const CHAVES = {
  menu:           "menufoto_menu",
  menugeral:      "menufoto_geral",
  menuadm:        "menufoto_adm",
  menudono:       "menufoto_dono",
  menuconsultas:  "menufoto_consultas",
  menudownloads:  "menufoto_downloads",  menufreefire:   "menufoto_freefire",
  menualuguel:    "menufoto_aluguel",
  menuvip:        "menufoto_vip",
  // Cloud Paniel hub e submenus
  menucloud:      "menufoto_cloud",
  menugeradores:  "menufoto_cloud",
  menuconsultas2: "menufoto_consultas",
};

function getChave(menu) {
  return CHAVES[menu] || null;
}

function getFotoMenu(menu) {
  const k = getChave(menu);
  if (!k) return "";
  return getConfig(k, "");
}

function setFotoMenu(menu, dataUrl) {
  const k = getChave(menu);
  if (!k) return false;
  setConfig(k, dataUrl);
  return true;
}

/**
 * Envia menu com foto se tiver, senão texto puro.
 * @param {object} ctx   — context do bot
 * @param {string} menu  — nome do menu (ex: "menugeral")
 * @param {string} texto — conteúdo do menu
 */
async function enviarMenu(ctx, menu, texto) {
  const foto = getFotoMenu(menu);
  if (foto && foto.startsWith("data:")) {
    try {
      const [header, b64] = foto.split(",");
      const mime = header.match(/:(.*?);/)?.[1] || "image/jpeg";
      const buffer = Buffer.from(b64, "base64");
      await ctx.conn.sendMessage(ctx.from, {
        image:    buffer,
        mimetype: mime,
        caption:  __rmd_wrap(texto),
      }, { quoted: ctx.msg });
      return;
    } catch { /* fallback para texto */ }
  }
  await ctx.reply(__rmd_wrap(texto));
}

export { getFotoMenu, setFotoMenu, enviarMenu, CHAVES };
