import { getGroupConfig, setGroupConfig } from "../../banco/db.js";
import { comandoToggle } from "../../ajudantes/bin_toggle.js";

export default comandoToggle({
  nome: "autoinsta",
  aliases: ["autoinstagram", "autoig", "autoreels"],
  titulo: "AUTO-INSTA",
  emoji: "📸",
  manualLinhas: [
    "Links de Reels e posts do Instagram",
    "enviados no grupo são baixados",
    "automaticamente sem precisar de cmd.",
  ],
  getter: (jid) => getGroupConfig(jid, "autoinsta", "off") === "on",
  setter: (jid, on) => setGroupConfig(jid, "autoinsta", on ? "on" : "off"),
});
