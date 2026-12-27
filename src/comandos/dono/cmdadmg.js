import { wrapReply } from "../../nucleo/ui_visual.js";
import { box } from "../../sistemas/box.js";
import { comandos } from "../handler.js";
import { setGlobal, unsetGlobal, listGlobal, isGlobal } from "../../sistemas/cmd_admin.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — dono/cmdadmg.js
//   !cmdadmg <comando>  → restringe <comando> a admins em
//                         TODOS os grupos (global).
//   !cmdadmg off <cmd>  → libera globalmente.
//   !cmdadmg list       → lista comandos globais.
// ════════════════════════════════════════════════════════






function _norm(c) { return String(c || "").trim().toLowerCase().replace(/^[!.\/#]+/, ""); }

export default {
  nome: "cmdadmg",
  aliases: ["cmdadmgeral", "cmdadmglobal"],
  apenasDono: true,

  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(wrapReply("👑 Este comando é exclusivo do meu dono."));

    const args = ctx.args || [];
    const sub = _norm(args[0]);

    if (sub === "list" || sub === "lista" || sub === "ver") {
      const lst = listGlobal();
      if (!lst.length) return ctx.reply(wrapReply(box("📋 CMDS RESTRITOS — GLOBAL", [
        `Nenhum comando restrito globalmente.`,
        ``,
        `Use *${ctx.prefixoUsado || ctx.prefixo}cmdadmg <nome>*.`,
      ])));
      return ctx.reply(wrapReply(box("📋 CMDS RESTRITOS — GLOBAL", [
        ...lst.map((c, i) => `*${i + 1}.* !${c}`),
      ])));
    }

    if (sub === "off" || sub === "remover" || sub === "rm") {
      const alvo = _norm(args[1]);
      if (!alvo) return ctx.reply(wrapReply(`🩷 Uso: *${ctx.prefixoUsado || ctx.prefixo}cmdadmg off <comando>*`));
      const ok = unsetGlobal(alvo);
      return ctx.reply(wrapReply(
        ok ? `✅ *!${alvo}* liberado em *todos* os grupos (global).`
           : `🩷 *!${alvo}* não estava restrito globalmente.`
      ));
    }

    const alvo = _norm(args[0]);
    if (!alvo) {
      return ctx.reply(wrapReply(box("🩷 CMDADMG — COMO USAR", [
        `Restringir um comando a *admins* em TODOS os grupos:`,
        ` ${ctx.prefixoUsado || ctx.prefixo}cmdadmg <comando>`,
        ``,
        `Liberar globalmente:`,
        ` ${ctx.prefixoUsado || ctx.prefixo}cmdadmg off <comando>`,
        ``,
        `Ver lista:`,
        ` ${ctx.prefixoUsado || ctx.prefixo}cmdadmg list`,
      ])));
    }

    if (!comandos.has(alvo)) {
      return ctx.reply(wrapReply(`🩷 Comando *!${alvo}* não existe.`));
    }
    if (isGlobal(alvo)) {
      return ctx.reply(wrapReply(`🩷 *!${alvo}* já está restrito globalmente.`));
    }
    setGlobal(alvo);
    return ctx.reply(wrapReply(box("✅ COMANDO RESTRITO (GLOBAL)", [
      `*!${alvo}* agora só pode ser usado por *admins* em qualquer grupo.`,
      ``,
      `Para liberar: ${ctx.prefixoUsado || ctx.prefixo}cmdadmg off ${alvo}`,
    ])));
  },
};
