// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/jogos/_cloudpaniel.js
//   Helpers compartilhados pelos jogos da API CloudPaniel
//   (charada, emoji, bandeira, quiz, listajogos).
// ════════════════════════════════════════════════════════

export const CP_TOKEN = String(process.env.CLOUDPANEL_TOKEN || "").trim();
export const CP_BASE  = "https://api.cloudpaniel.com.br/api/fun";

export async function cpGet(path, params = {}) {
  const url = new URL(`${CP_BASE}/${path}`);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  }
  url.searchParams.set("Token", CP_TOKEN);
  const res = await fetch(url.toString(), { method: "GET" });
  const data = await res.json().catch(() => ({}));
  return data;
}

// Envia o poll nativo (se a API mandar) ou cai p/ texto.
export async function enviarJogo(ctx, data, idLabel = "ID do Jogo") {
  const dest = ctx.jid || ctx.from;
  if (data?.whatsapp?.poll) {
    try {
      await ctx.conn.sendMessage(dest, data.whatsapp.poll, { quoted: ctx.msg });
      await ctx.reply(`🆔 *${idLabel}:* \`${data.id}\`\n💡 Responda apenas com o *número da opção* (ex: 1).\nQuem quiser participar manda *!participar*.`);
      return;
    } catch { /* fallback */ }
  }
  if (data?.text) {
    await ctx.reply(`🆔 *${idLabel}:* \`${data.id}\`\n\n${data.text}\n\n💡 Responda no chat (sem prefixo).\nOutros membros: *!participar*.`);
  }
}

export function ehAutor(ctx) {
  return ctx?.autorJid || ctx?.autorNumber;
}
