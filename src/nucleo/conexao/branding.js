// ════════════════════════════════════════════════════════
//   RAYSSA MD — nucleo/conexao/branding.js
//   Aplica a identidade da Rayssa em todo envio e remove o
//   canal de terceiros que o fork do Baileys injeta na
//   mensagem citada. Fica isolado aqui (antes era um patch
//   solto dentro do arquivo de conexão).
// ════════════════════════════════════════════════════════

import { aplicarMarca, limparMsgQuoted } from "../../ajudantes/rayssa_brand.js";
import { wrapReply as normalizarVisual } from "../ui_visual.js";

function aplicarBranding(conn) {
  if (!conn || conn.__rayssaBrandWrapped) return conn;

  const envioOriginal = conn.sendMessage.bind(conn);

  conn.sendMessage = (jid, content, options) => {
    try {
      // Toda saída textual passa pelo mesmo normalizador visual.
      // Isso remove caixas antigas sem tocar no novo padrão dos menus.
      if (content && typeof content === "object") {
        if (typeof content.text === "string") content.text = normalizarVisual(content.text);
        if (typeof content.caption === "string") content.caption = normalizarVisual(content.caption);
      }
      aplicarMarca(content);
    } catch { /* branding é opcional */ }

    if (options?.quoted) {
      try {
        options = { ...options, quoted: limparMsgQuoted(options.quoted) };
      } catch { /* mantém o quoted original */ }
    }

    return envioOriginal(jid, content, options);
  };

  conn.__rayssaBrandWrapped = true;
  return conn;
}

export { aplicarBranding };
