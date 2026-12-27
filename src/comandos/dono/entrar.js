import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";


// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/dono/entrar.js                  \\
//   Faz o bot entrar em um grupo via link de convite.       \\
//   Uso: !entrar https://chat.whatsapp.com/XXXX             \\
//   Apenas dono.                                            \\
// ════════════════════════════════════════════════════════ \\

function extrairCodigo(input) {
  if (!input) return null;
  // Aceita link completo ou só o código
  const match = input.match(/chat\.whatsapp\.com\/([A-Za-z0-9_-]+)/);
  if (match) return match[1];
  // Se não tem a URL, assume que já é o código direto
  if (/^[A-Za-z0-9_-]{10,}$/.test(input.trim())) return input.trim();
  return null;
}

export default {
  nome: "entrar", aliases: ["joingroup", "entrargrupo"],
  executar: async (ctx) => {
    const input = ctx.args[0] || "";
    const codigo = extrairCodigo(input);

    if (!codigo) {
      return ctx.reply(__rmd_wrap(
        `╭── 🩷 *ENTRAR EM GRUPO* ────╮\n` +
        `┃\n` +
        `├› ℹ️ Envie o link de convite:\n` +
        `├› ${ctx.prefixo}entrar <link>\n` +
        `┃\n` +
        `├› Ex: ${ctx.prefixo}entrar https://chat.whatsapp.com/ABC123\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    try {
      await ctx.conn.groupAcceptInvite(codigo);
      await ctx.reply(__rmd_wrap(
        `╭── ✅ *GRUPO ENTRADO!* ──────╮\n` +
        `┃\n` +
        `├› 🩷 Bot entrou no grupo com\n` +
        `├› sucesso!\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    } catch (e) {
      const msg = e?.message || String(e);
      let motivo = "Erro desconhecido.";
      if (msg.includes("bad_request") || msg.includes("400"))
        motivo = "Link inválido ou expirado.";
      else if (msg.includes("not-authorized") || msg.includes("403"))
        motivo = "Bot não autorizado ou grupo lotado.";
      else if (msg.includes("already"))
        motivo = "Bot já está neste grupo.";
      else if (msg.includes("account_reachout_restricted"))
        motivo = "WhatsApp restringiu temporariamente ações de \"alcance\" nesta conta (entrar em grupo, adicionar contato, etc). Não é bug do bot — é um cooldown do próprio WhatsApp, comum em contas recém-conectadas via Baileys. Costuma liberar sozinho depois de um tempo; evite repetir a ação muitas vezes seguidas.";

      await ctx.reply(__rmd_wrap(
        `╭── ❌ *ERRO AO ENTRAR* ──────╮\n` +
        `┃\n` +
        `├› 📝 ${motivo}\n` +
        `├› 🔍 Detalhe: ${msg.slice(0, 80)}\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }
  },
};
