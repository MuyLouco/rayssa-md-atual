import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { getGroupConfig, setGroupConfig } from "../../banco/db.js";
import { comandoToggle } from "../../ajudantes/bin_toggle.js";

export default comandoToggle({
  nome: "antidelete",
  aliases: ["antidel", "caguetadelete"],
  titulo: "ANTI-DELETE",
  emoji: "🗑️",
  manualLinhas: [
    "Quando alguém apagar uma mensagem,",
    "o bot mostra o conteúdo original",
    "(texto e mídia) no grupo.",
  ],
  getter: (jid) => getGroupConfig(jid, "antidelete", "off") === "on",
  setter: (jid, on) => setGroupConfig(jid, "antidelete", on ? "on" : "off"),
});
