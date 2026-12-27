import { extractNumber, toJid } from "../ferramentas/utils.js";
import { getAfk, rmAfk, updateLastSeen } from "../sistemas/afk.js";

function humano(ms) {
  const totalMin = Math.max(0, Math.floor(ms / 60000));
  if (totalMin < 1) return "menos de 1 minuto";
  const dias = Math.floor(totalMin / 1440);
  const horas = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  const p = [];
  if (dias) p.push(`${dias} ${dias === 1 ? "dia" : "dias"}`);
  if (horas) p.push(`${horas} ${horas === 1 ? "hora" : "horas"}`);
  if (mins) p.push(`${mins} ${mins === 1 ? "minuto" : "minutos"}`);
  if (p.length === 1) return p[0];
  return `${p.slice(0, -1).join(", ")} e ${p[p.length - 1]}`;
}

async function checkAfk(ctx) {
  if (!ctx.eGrupo || !ctx.eMensagem) return false;
  const agora = Date.now();
  updateLastSeen(ctx.autorNumber);

  const meu = getAfk(ctx.autorNumber);
  if (meu) {
    const ehAfkCmd = ctx.texto && (
      ctx.texto.toLowerCase().startsWith(`${ctx.prefixo}afk`) ||
      ctx.texto.toLowerCase().startsWith(`${ctx.prefixo}autoafk`)
    );
    if (!ehAfkCmd) {
      const elapsed = agora - meu.started_at;
      rmAfk(ctx.autorNumber);
      await ctx.conn.sendMessage(ctx.jid, {
        text: `👋 Bem-vindo de volta, @${ctx.autorNumber}.\nVocê ficou ausente por *${humano(elapsed)}*.`,
        mentions: [ctx.autorJid],
      }).catch(() => {});
    }
  }

  const alvos = new Set();
  for (const j of ctx.mentionedJids || []) alvos.add(extractNumber(j));
  if (ctx.quotedNumber) alvos.add(ctx.quotedNumber);

  for (const num of alvos) {
    if (!num || num === ctx.autorNumber) continue;
    const a = getAfk(num);
    if (!a) continue;
    const elapsed = agora - a.started_at;
    const motivo = a.motivo ? a.motivo : "Motivos não esclarecidos.";
    await ctx.conn.sendMessage(ctx.jid, {
      text: `💤 Olá, @${ctx.autorNumber}. @${num} está AFK.\n\nMotivo: *${motivo}*\nAusente há: *${humano(elapsed)}*`,
      mentions: [ctx.autorJid, toJid(num)],
    }, { quoted: ctx.msg }).catch(() => {});
  }
  return false;
}

export { checkAfk };
