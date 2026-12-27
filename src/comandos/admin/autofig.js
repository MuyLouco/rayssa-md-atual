import { getAutofig, setAutofig } from "../../banco/db.js";
import { comandoToggle } from "../../ajudantes/bin_toggle.js";

export default comandoToggle({
  nome: "autofig",
  aliases: ["autofigurinha", "autosticker", "autofigu"],
  titulo: "AUTO-FIGURINHA",
  emoji: "🤖",
  manualLinhas: [
    "Imagens, vídeos e GIFs enviados",
    "no grupo viram figurinhas",
    "automaticamente (até 2MB).",
  ],
  getter: (jid) => !!getAutofig(jid),
  setter: (jid, on) => setAutofig(jid, on),
});
