import { getAnticall, setAnticall } from "../../banco/db.js";
import { comandoToggle } from "../../ajudantes/bin_toggle.js";

export default comandoToggle({
  nome: "anticall",
  aliases: ["antiligacao", "antichamada"],
  soGrupo: false,
  soDono: true,
  titulo: "ANTI-CHAMADA",
  emoji: "📵",
  manualLinhas: [
    "Bloqueia automaticamente toda",
    "chamada (voz/vídeo) recebida pelo",
    "número do bot.",
  ],
  global: true,
  getter: () => !!getAnticall(),
  setter: (on) => setAnticall(on),
});
