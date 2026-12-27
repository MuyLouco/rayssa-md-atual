import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { getGroupConfig, setGroupConfig } from "../../banco/db.js";
import { comandoToggle } from "../../ajudantes/bin_toggle.js";

export default comandoToggle({
  nome: "antiedit",
  aliases: ["caguetaedit", "antiedicao"],
  titulo: "ANTI-EDIT",
  emoji: "✏️",
  manualLinhas: [
    "Quando alguém editar uma mensagem,",
    "o bot mostra o conteúdo antes e depois",
    "da edição.",
  ],
  getter: (jid) => getGroupConfig(jid, "antiedit", "off") === "on",
  setter: (jid, on) => setGroupConfig(jid, "antiedit", on ? "on" : "off"),
});
