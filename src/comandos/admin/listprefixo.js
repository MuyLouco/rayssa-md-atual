import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { isMultiprefixoAtivo, getPrefixosGrupo } from "../../ferramentas/prefixos.js";
import { config } from "../../ferramentas/config.js";
import { topo, base, L, H, SEP, FOOTER } from "../../ajudantes/visual.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/admin/listprefixo.js
//   Visual System v5.0 (WA-safe)
// ════════════════════════════════════════════════════════





export default {
  nome: "listprefixo",
  aliases: ["listpref", "listprefix", "prefixos"],
  soGrupo: true,
  executar: async (ctx) => {
    if (!ctx.eDono && !ctx.eAdminGrupo && !ctx.eAdminBot) {
      return ctx.reply(__rmd_wrap("🩷 Apenas *dono* ou *admin* pode usar este comando."));
    }

    let lista, modo;
    if (isMultiprefixoAtivo(ctx.from)) {
      lista = getPrefixosGrupo(ctx.from);
      modo = "🟢 multiprefixo *ativo*";
    } else {
      lista = [config.prefix || "!"];
      modo = "🔴 multiprefixo *desativado*";
    }
    if (!lista.length) lista = [config.prefix || "!"];

    const out = [
      topo("PREFIXOS ATIVOS", "📜"),
      L(modo),
      L(`🔢 Total: ${lista.length}`),
      base(),
      ``,
      H("🔑", "PREFIXOS DO GRUPO"),
      ...lista.map(p => `├› ◈ \`${p}\``),
      SEP,
      ``,
      FOOTER,
    ].join("\n");

    return ctx.reply(__rmd_wrap(out));
  },
};
