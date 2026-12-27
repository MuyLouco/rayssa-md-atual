// RAY CITY — empregos. Uso principal: !emprego e !emprego 1.

import { ensureRpgPlayer, blockIfFrozen } from "../../../rpg/utils/guard.js";
import { PROFESSIONS } from "../../../rpg/config/professions.config.js";
import { chooseProfession, ensureProfessionState, professionUnlocked } from "../../../rpg/services/professionService.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";

function entries() {
  return Object.entries(PROFESSIONS);
}

function empregosMenu(player, prefixo) {
  let out = "╭─「 💼 𝗘𝗠𝗣𝗥𝗘𝗚𝗢𝗦 」─╮\n│\n";
  entries().forEach(([id, job], index) => {
    const open = professionUnlocked(player, job);
    out += `│ ${index + 1}. ${job.name}\n`;
    out += `│ ${open ? "Livre para escolher" : `Exige: ${job.requirement}`}\n`;
    out += `│ ${formatRayGold(job.goldMin)} a ${formatRayGold(job.goldMax)}\n`;
    if (index < entries().length - 1) out += "│\n";
  });
  out += "│\n";
  out += "│ Use:\n";
  out += `│ ${prefixo}emprego 1\n`;
  out += "╰────────────────────╯";
  return out;
}

export default {
  nome: "profissoes",
  aliases: ["profissao", "carreiras", "empregos", "emprego"],
  soGrupo: true,
  executar: async (ctx) => {
    const player = await ensureRpgPlayer(ctx);
    if (!player) return;
    const state = ensureProfessionState(player);

    const pickArg = ctx.args[0];
    if (!pickArg) return ctx.reply(empregosMenu(player, ctx.prefixo));

    if (await blockIfFrozen(ctx, player)) return;
    const list = entries();
    const byNumber = /^\d+$/.test(String(pickArg))
      ? list[Number(pickArg) - 1]
      : list.find(([id, job]) => id === String(pickArg).toLowerCase() || job.name.toLowerCase() === String(pickArg).toLowerCase());

    if (!byNumber) return ctx.reply("💼 EMPREGO\n\nNão encontrei esse emprego.\n\nUse a lista em " + ctx.prefixo + "emprego.");
    const [id] = byNumber;
    const result = await chooseProfession(player, id, { groupId: ctx.jid });
    if (!result.ok) {
      if (result.reason === "locked") return ctx.reply(`💼 EMPREGO\n\nEsse emprego ainda está bloqueado.\n\nExige: ${result.requirement}.`);
      if (result.reason === "gold") return ctx.reply(`💼 EMPREGO\n\nTrocar de emprego custa ${formatRayGold(result.cost)}.`);
      if (result.reason === "same") return ctx.reply("💼 EMPREGO\n\nVocê já trabalha nesse emprego.");
      return ctx.reply("💼 EMPREGO\n\nNão consegui escolher esse emprego agora.");
    }

    const first = state.totalShifts === 0 && !result.charged;
    return ctx.reply(
      "💼 EMPREGO\n\n" +
      `Você agora trabalha como ${result.profession.name}\n` +
      "na RAY CITY." +
      (first ? "" : `\n\nTaxa de mudança: ${formatRayGold(result.charged || 0)}.`)
    );
  },
};
