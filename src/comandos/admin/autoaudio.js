import { comandoToggle } from "../../ajudantes/bin_toggle.js";
import { getAutoAudioOn, setAutoAudioOn } from "../../sistemas/autoaudio.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/admin/autoaudio.js                 \\
//   !autoaudio 1  → liga o envio automático de áudio        \\
//   !autoaudio 0  → desliga                                 \\
//   Os áudios/palavras são cadastrados pelo dono com         \\
//   !addmp3 <palavra> (marcando o áudio).                    \\
// ════════════════════════════════════════════════════════ \\

export default comandoToggle({
  nome: "autoaudio",
  aliases: ["autoaudios", "autoplay"],
  titulo: "AUTO-ÁUDIO",
  emoji: "🎧",
  manualLinhas: [
    "Quando alguém manda uma mensagem com uma",
    "palavra-chave cadastrada, o bot responde",
    "automaticamente com o áudio daquela palavra.",
    "",
    "O dono cadastra os áudios com:",
    "!addmp3 <palavra>  _(marcando o áudio)_",
  ],
  getter: (jid) => getAutoAudioOn(jid),
  setter: (jid, on) => setAutoAudioOn(jid, on),
});
