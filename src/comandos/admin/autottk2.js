import { getGroupConfig, setGroupConfig } from "../../banco/db.js";
import { comandoToggle } from "../../ajudantes/bin_toggle.js";

function getAutoTtk2(jid) { return getGroupConfig(jid, "autottk2", "off") === "on"; }
function setAutoTtk2(jid, on) { setGroupConfig(jid, "autottk2", on ? "on" : "off"); }

export default comandoToggle({
  nome: "autottk2",
  aliases: ["autotiktokaudio", "autottkmp3"],
  titulo: "AUTO-TTK2 (áudio)",
  emoji: "🎵",
  manualLinhas: [
    "Links de TikTok no grupo têm o",
    "ÁUDIO extraído e enviado",
    "automaticamente.",
  ],
  getter: getAutoTtk2,
  setter: setAutoTtk2,
});

export { getAutoTtk2 };
