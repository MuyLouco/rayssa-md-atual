import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import __pkg2 from "node:child_process";
const { exec } = __pkg2;
import util from "node:util";
import { logger } from "../../ferramentas/logger.js";


// ════════════════════════════════════════════════════════ \\
//         RAYSSA MD — comandos/dono/eval.js              \\
//   Avalia código JS/shell em tempo real (só dono)         \\
//                                                          \\
//   Modos:                                                 \\
//     > código       → eval síncrono (JSON pretty)         \\
//     (> código      → eval assíncrono (Return() p/ saída) \\
//     $ comando      → executa shell                       \\
//     !eval código   → alias de >                          \\
//     !exec código   → alias de (>                         \\
//     !shell cmd     → alias de $                          \\
// ════════════════════════════════════════════════════════ \\





// ─── Helpers ┣━━━━━━━━━━━━━━ \\

function formato(val) {
  if (val === undefined) return "undefined";
  if (val === null)      return "null";
  try {
    const s = JSON.stringify(val, null, 2);
    return s !== undefined ? s : util.format(val);
  } catch {
    return util.format(val);
  }
}

function truncarSaida(txt, max = 4000) {
  const s = String(txt);
  if (s.length <= max) return s;
  return s.slice(0, max) + `\n\n… _(saída cortada em ${max} chars)_`;
}

// ─── Eval síncrono (> código) ┣━━━━━━━━━━━━━━ \\
async function rodarEval(ctx, codigo) {
  try {
    // Expõe variáveis úteis pro dono usar no eval
    /* eslint-disable no-unused-vars */
    const conn    = ctx.conn;
    const msg     = ctx.msg;
    const from    = ctx.from;
    const jid     = ctx.jid;
    const args    = ctx.args;
    const texto   = ctx.texto;
    /* eslint-enable no-unused-vars */

    // biome-ignore lint/security/noEval: intencional — comando exclusivo de dono
    const resultado = eval(codigo); // eslint-disable-line no-eval
    const saida = truncarSaida(formato(resultado));

    await ctx.reply(__rmd_wrap(
      `╭── ⚡ *EVAL* ┣━━━━━━━━━━━━━━╮\n` +
      `├› ✅ Executado com sucesso\n` +
      `╰┣━━━━━━━━━━━━━━╯\n\n` +
      `\`\`\`\n${saida}\n\`\`\``
    ));
  } catch (e) {
    logger.error(`[EVAL] ${e.message}`);
    await ctx.reply(__rmd_wrap(
      `╭── ⚡ *EVAL* ┣━━━━━━━━━━━━━━╮\n` +
      `├› ❌ Erro na execução\n` +
      `╰┣━━━━━━━━━━━━━━╯\n\n` +
      `\`\`\`\n${e.stack || e.message}\n\`\`\``
    ));
  }
}

// ─── Eval assíncrono ((> código) ┣━━━━━━━━━━━━━━ \\
async function rodarExec(ctx, codigo) {
  try {
    /* eslint-disable no-unused-vars */
    const conn  = ctx.conn;
    const msg   = ctx.msg;
    const from  = ctx.from;
    const jid   = ctx.jid;
    const args  = ctx.args;
    const texto = ctx.texto;
    /* eslint-enable no-unused-vars */

    // Return() funciona como saída explícita dentro do bloco async
    const Return = async (val) => {
      await ctx.reply(__rmd_wrap(
        `╭── ⚡ *EXEC* ┣━━━━━━━━━━━━━━╮\n` +
        `├› ✅ Return()\n` +
        `╰┣━━━━━━━━━━━━━━╯\n\n` +
        `\`\`\`\n${truncarSaida(formato(val))}\n\`\`\``
      ));
    };

    // biome-ignore lint/security/noEval: intencional — comando exclusivo de dono
    const resultado = await eval(`(async () => { ${codigo} })()`); // eslint-disable-line no-eval
    const saida = truncarSaida(formato(resultado));

    await ctx.reply(__rmd_wrap(
      `╭── ⚡ *EXEC* ┣━━━━━━━━━━━━━━╮\n` +
      `├› ✅ Executado com sucesso\n` +
      `╰┣━━━━━━━━━━━━━━╯\n\n` +
      `\`\`\`\n${saida}\n\`\`\``
    ));
  } catch (e) {
    logger.error(`[EXEC] ${e.message}`);
    await ctx.reply(__rmd_wrap(
      `╭── ⚡ *EXEC* ┣━━━━━━━━━━━━━━╮\n` +
      `├› ❌ Erro na execução\n` +
      `╰┣━━━━━━━━━━━━━━╯\n\n` +
      `\`\`\`\n${e.stack || e.message}\n\`\`\``
    ));
  }
}

// ─── Shell ($ comando) ┣━━━━━━━━━━━━━━ \\
async function rodarShell(ctx, comando) {
  exec(comando, async (err, stdout, stderr) => {
    const saida = err
      ? (stderr || err.message)
      : (stdout || "(sem saída)");

    await ctx.reply(__rmd_wrap(
      `╭── 🖥️ *SHELL* ┣━━━━━━━━━━━━━━╮\n` +
      `├› ${err ? "❌ Erro" : "✅ Executado"}\n` +
      `╰┣━━━━━━━━━━━━━━╯\n\n` +
      `\`\`\`\n${truncarSaida(saida)}\n\`\`\``
    )).catch(() => {});
  });
}

// ════════════════════════════════════════════════════════
// Exports diretos — usados pelo bot.js para >, (>, $
// ════════════════════════════════════════════════════════
export { rodarEval as rodarEvalDireto };
export { rodarExec as rodarExecDireto };
export { rodarShell as rodarShellDireto };

// ════════════════════════════════════════════════════════
// MÓDULO PRINCIPAL — comando !eval / !exec / !shell
// ════════════════════════════════════════════════════════
export default ({
  nome:      "eval",
  aliases:   ["exec", "shell", "js"],
  semPrefixo: false,

  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(__rmd_wrap("👑 Este comando é exclusivo do meu dono."));

    const sub    = ctx.comandoNome; // "eval" | "exec" | "shell" | "js"
    const codigo = (ctx.args || []).join(" ").trim();

    if (!codigo) {
      return ctx.reply(__rmd_wrap(
        `╭── ⚡ *DEV TOOLS* ┣━━━━━━━━━━━━━━╮\n` +
        `┃\n` +
        `├› *Modos disponíveis:*\n` +
        `┃\n` +
        `├› > código      _eval sync_\n` +
        `├› (> código     _eval async_\n` +
        `├› $ comando     _shell_\n` +
        `┃\n` +
        `├› ${ctx.prefixo}eval código\n` +
        `├› ${ctx.prefixo}exec código\n` +
        `├› ${ctx.prefixo}shell cmd\n` +
        `┃\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    if (sub === "shell") return rodarShell(ctx, codigo);
    if (sub === "exec")  return rodarExec(ctx, codigo);
    return rodarEval(ctx, codigo);
  },
});
