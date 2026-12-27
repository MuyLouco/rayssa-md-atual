// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/admin/rpg/rpg.js
//   !rpg 1|0 — ativa/desativa o sistema de RPG no grupo
// ════════════════════════════════════════════════════════

import { setRpgEnabled, isRpgEnabled } from "../../../rpg/services/groupService.js";
import { box } from "../../../rpg/utils/textLayout.js";

export default {
  nome: "rpg",
  aliases: [],
  soGrupo: true,
  precisaBotAdmin: false,
  executar: async (ctx) => {
    const arg = (ctx.args[0] || "").toLowerCase();

    const normalizedArg = arg;

    if (!["1", "0", "status"].includes(normalizedArg)) {
      const enabled = await isRpgEnabled(ctx.jid);
      return ctx.reply(
        box("🏙️", "RAY CITY", [
          `Status atual: ${enabled ? "✅ Ativado" : "❌ Desativado"}`,
          `Para ativar: ${ctx.prefixo}rpg 1`,
          `Para desativar: ${ctx.prefixo}rpg 0`,
        ])
      );
    }

    if (normalizedArg === "status") {
      const enabled = await isRpgEnabled(ctx.jid);
      return ctx.reply(box("🏙️", "RAY CITY", [`Status neste grupo: ${enabled ? "✅ Ativada" : "❌ Desativada"}`]));
    }

    await setRpgEnabled(ctx.jid, normalizedArg === "1");
    return ctx.reply(
      box("🏙️", "RAY CITY", [
        normalizedArg === "1"
          ? "A RAY CITY foi ativada neste grupo."
          : "A RAY CITY foi desativada neste grupo.",
      ])
    );
  },
};
