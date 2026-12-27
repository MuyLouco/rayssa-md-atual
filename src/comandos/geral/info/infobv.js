import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { painel } from "../../../ajudantes/visual.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/info/infobv.js
//   Visual System v5.0 (WA-safe)
// ════════════════════════════════════════════════════════



export default {
  nome: "infobv", aliases: ["infobemvindo", "ajudabv"], soGrupo: false,
  executar: async (ctx) => {
    const p = ctx.prefixo;
    await ctx.reply(__rmd_wrap(painel({
      titulo: "AJUDA — BOAS-VINDAS",
      emoji:  "👋",
      header: [`_guia completo de bem-vindo, despedida e legendas_`],
      secoes: [
        {
          emoji: "✨", titulo: "COMO ATIVAR",
          itens: [
            `${p}bemvindo 1   _bv só texto_`,
            `${p}bemvindo 0   _desativar_`,
            `${p}bemvindo2 1  _bv com foto_`,
            `${p}bemvindo2 0  _desativar_`,
            `${p}despedida 1  _ativar saída_`,
            `${p}despedida 0  _desativar_`,
          ],
        },
        {
          emoji: "📝", titulo: "LEGENDAS",
          itens: [
            `${p}legendabv (texto)`,
            `${p}legendabv2 (texto)`,
            `${p}legendasaiu (texto)`,
            `${p}legendasaiu2 (texto)`,
          ],
        },
        {
          emoji: "🧩", titulo: "VARIÁVEIS",
          itens: [
            `#tempo#      _data atual_`,
            `#hora#       _hora atual_`,
            `#nomedogp#   _nome do grupo_`,
            `#descrição#  _descrição do grupo_`,
            `#numero#     _número do membro_`,
            `#numerodele# _idem_`,
            `#nomedele#   _nome do membro_`,
            `#wame#       _wa.me/<numero>_`,
            `#status#     _status do bot_`,
            `#estado#     _estado atual_`,
            `#numerobot#  _número do bot_`,
            `#nomebot#    _nome do bot_`,
            `#nickdono#   _nick do dono_`,
            `#prefixo#    _prefixo atual_`,
          ],
        },
        {
          emoji: "💡", titulo: "EXEMPLOS",
          itens: [
            `${p}legendabv 🩷 Olá @#numero#, bem-vindo(a) ao *#nomedogp#*!`,
            `${p}legendasaiu 👋 Tchau @#nomedele#`,
          ],
        },
      ],
    })));
  },
};
