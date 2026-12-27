import { wrapReply as __rmd_wrap } from "../nucleo/ui_visual.js";

// RAYSSA MD — padrão único para ativações binárias.
// 1 = ativar | 0 = desativar

function parseBin(arg) {
  if (arg === undefined || arg === null) return null;
  const a = String(arg).trim();
  if (!a) return null;
  if (a === "1") return true;
  if (a === "0") return false;
  return undefined;
}

function ajudaToggle({ titulo, prefixo, nome, atualOn }) {
  return __rmd_wrap(
    `𑁍༺ ⚙️ *${String(titulo).toUpperCase()}* ༻𑁍\n\n` +
    `Status: ${atualOn ? "✅ Ativado" : "❌ Desativado"}\n\n` +
    `Use *${prefixo}${nome} 1* para ativar ou *${prefixo}${nome} 0* para desativar.`
  );
}

function respostaEstado({ titulo, novo }) {
  const nome = String(titulo || "Recurso")
    .toLowerCase()
    .replace(/(^|\s)\S/g, c => c.toUpperCase());
  return __rmd_wrap(`✅ ${nome} ${novo ? "ativado" : "desativado"} com sucesso.`);
}

function comandoToggle({
  nome, aliases = [], soGrupo = true, soDono = false,
  titulo, emoji = "🔘", manualLinhas = [], getter, setter,
  global: ehGlobal = false,
}) {
  return {
    nome, aliases, soGrupo,
    executar: async (ctx) => {
      if (soDono && !ctx.eDono)
        return ctx.reply(__rmd_wrap("👑 Este comando é exclusivo do meu dono."));
      if (!soDono && !ctx.eAdminBot && !ctx.eAdminGrupo && !ctx.eDono)
        return ctx.reply(__rmd_wrap("🛡️ Este comando é exclusivo para administradores."));

      const parsed = parseBin(ctx.args[0]);
      const atualOn = ehGlobal ? !!getter() : !!getter(ctx.jid);

      if (parsed === null) {
        return ctx.reply(ajudaToggle({ titulo, emoji, prefixo: ctx.prefixo, nome, atualOn, manualLinhas }));
      }
      if (parsed === undefined) {
        return ctx.reply(__rmd_wrap(
          `⚠️ Informe *1* para ativar ou *0* para desativar.\n\nExemplo: ${ctx.prefixo}${nome} 1`
        ));
      }

      if (ehGlobal) setter(parsed); else setter(ctx.jid, parsed);
      return ctx.reply(respostaEstado({ titulo, emoji, novo: parsed }));
    },
  };
}

export { parseBin, ajudaToggle, respostaEstado, comandoToggle };
