import { getGroupConfig, setGroupConfig } from "../../banco/db.js";
import { comandoToggle } from "../../ajudantes/bin_toggle.js";

export default comandoToggle({
  nome: "autottk",
  aliases: ["autotiktok"],
  titulo: "AUTO-TTK",
  emoji: "🎬",
  manualLinhas: [
    "Links de TikTok enviados no grupo",
    "têm o vídeo baixado automaticamente",
    "sem precisar usar comando.",
  ],
  getter: (jid) => getGroupConfig(jid, "autottk", "off") === "on",
  setter: (jid, on) => setGroupConfig(jid, "autottk", on ? "on" : "off"),
});
