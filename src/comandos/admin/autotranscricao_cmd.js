import { getGroupConfig, setGroupConfig } from "../../banco/db.js";
import { comandoToggle } from "../../ajudantes/bin_toggle.js";

export default comandoToggle({
  nome: "autotranscricao",
  aliases: ["autotranscrever", "autotext", "autototext"],
  titulo: "AUTO-TRANSCRIÇÃO",
  emoji: "🎙️",
  manualLinhas: [
    "Áudios enviados no grupo são",
    "transcritos automaticamente para",
    "texto pela IA.",
  ],
  getter: (jid) => getGroupConfig(jid, "autotranscricao", "off") === "on",
  setter: (jid, on) => setGroupConfig(jid, "autotranscricao", on ? "on" : "off"),
});
