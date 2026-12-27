import { wrapReply } from "../../nucleo/ui_visual.js";
import { box } from "../../sistemas/box.js";
import { comandos } from "../handler.js";
import { setGrupo, unsetGrupo, listGrupo, isGrupo, isGlobal } from "../../sistemas/cmd_admin.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — dono/cmdadm.js
//   !cmdadm <comando>  → restringe <comando> a admins
//                        no grupo onde foi usado.
//   !cmdadm off <comando> → libera de novo.
//   !cmdadm list       → lista comandos restritos do grupo.
// ════════════════════════════════════════════════════════






function _norm(c) { return String(c || "").trim().toLowerCase().replace(/^[!.\/#]+/, ""); }

export default {
  nome: "cmdadm",
  aliases: ["cmdadmin", "cmdadmgp"],
  apenasDono: true,
  soGrupo: true,

  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(wrapReply("👑 Este comando é exclusivo do meu dono."));
    if (!ctx.eGrupo) return ctx.reply(wrapReply("🩷 Use este comando dentro de um *grupo*."));

    const args = ctx.args || [];
    const sub = _norm(args[0]);

    // !cmdadm list
    if (sub === "list" || sub === "lista" || sub === "ver") {
      const lst = listGrupo(ctx.jid);
      if (!lst.length) return ctx.reply(wrapReply(box("📋 CMDS RESTRITOS NESTE GRUPO", [
        `Nenhum comando restrito.`,
        ``,
        `Use *${ctx.prefixoUsado || ctx.prefixo}cmdadm <nome>* para restringir.`,
      ])));
      return ctx.reply(wrapReply(box("📋 CMDS RESTRITOS — GRUPO", [
        ...lst.map((c, i) => `*${i + 1}.* !${c}`),
      ])));
    }

    // !cmdadm off <cmd>
    if (sub === "off" || sub === "remover" || sub === "rm") {
      const alvo = _norm(args[1]);
      if (!alvo) return ctx.reply(wrapReply(`🩷 Uso: *${ctx.prefixoUsado || ctx.prefixo}cmdadm off <comando>*`));
      if (isGlobal(alvo)) {
        return ctx.reply(wrapReply(`🩷 *!${alvo}* está restrito *globalmente* — use *${ctx.prefixoUsado || ctx.prefixo}cmdadmg off ${alvo}*.`));
      }
      const ok = unsetGrupo(alvo, ctx.jid);
      return ctx.reply(wrapReply(
        ok ? `✅ Comando *!${alvo}* liberado para todos neste grupo.`
           : `🩷 *!${alvo}* não estava restrito neste grupo.`
      ));
    }

    const alvo = _norm(args[0]);
    if (!alvo) {
      return ctx.reply(wrapReply(box("🩷 CMDADM — COMO USAR", [
        `Restringir um comando a *admins* só neste grupo:`,
        ` ${ctx.prefixoUsado || ctx.prefixo}cmdadm <comando>`,
        ``,
        `Liberar de novo:`,
        ` ${ctx.prefixoUsado || ctx.prefixo}cmdadm off <comando>`,
        ``,
        `Ver lista de restritos:`,
        ` ${ctx.prefixoUsado || ctx.prefixo}cmdadm list`,
        ``,
        `Para restringir em *todos* os grupos use *cmdadmg*.`,
      ])));
    }

    if (!comandos.has(alvo)) {
      return ctx.reply(wrapReply(`🩷 Comando *!${alvo}* não existe.`));
    }
    if (isGrupo(alvo, ctx.jid)) {
      return ctx.reply(wrapReply(`🩷 *!${alvo}* já está restrito a admins neste grupo.`));
    }
    setGrupo(alvo, ctx.jid);
    return ctx.reply(wrapReply(box("✅ COMANDO RESTRITO", [
      `*!${alvo}* agora só pode ser usado por *admins* deste grupo.`,
      ``,
      `Para liberar: ${ctx.prefixoUsado || ctx.prefixo}cmdadm off ${alvo}`,
    ])));
  },
};
