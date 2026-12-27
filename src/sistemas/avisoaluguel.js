import { wrapReply as __rmd_wrap } from "../nucleo/ui_visual.js";
import { isAlugado } from "./aluguel.js";
import { isAluguelAtivo } from "./pagamento.js";
import { getDonoPrincipal } from "../banco/db.js";
import { getPlanosTexto } from "./aluguel.js";
import { logger } from "../ferramentas/logger.js";
import { botoesAtivos, enviarBotoes, btn } from "../ajudantes/botoes.js";


// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — sistemas/avisoaluguel.js                \\
//   Quando modo aluguel está ativo e o grupo não tem       \\
//   aluguel registrado, manda aviso com botões e           \\
//   bloqueia a execução do comando.                        \\
//   Apenas o dono pode usar comandos sem aluguel.          \\
// ════════════════════════════════════════════════════════ \\


 // novo sistema PIX





// Comandos de aluguel/pagamento — sempre isentos (inclui TODOS os aliases)
const CMDS_ALUGUEL = new Set([
  // lojaray.js
  "lojaray", "loja", "catalogo", "catálogo", "store",
  // alugar.js
  "alugar", "contratar", "renovar", "planos",
  // recarga.js
  "recarga", "recarregar", "depositar", "addcoins", "comprarrc", "comprarraycoin",
  // saldo.js
  "saldo", "moedas", "coins", "carteira", "wallet", "me_saldo", "raycoin", "rc",
  // teste.js (cortesia)
  "cortesia", "gratis", "teste", "freetrial",
  // comprarvip.js
  "comprarvip", "assinarvip", "virarvip",
  // comprarvipgp
  "comprarvipgp", "assinarvipgp", "viparlivre", "comprarvipgrupo",
  // meubot.js
  "meubot", "meualuguel", "minhaassinatura", "status_aluguel",
  // transferirsaldo.js
  "transferirsaldo", "transferir", "enviarsaldo", "pagarusuario",
  // legados/outros que já existiam
  "buygp", "buycort", "buykeygp", "buycard", "buycardxp",
  "reembolsar", "lojalista", "storelist", "transferirgp",
  "avalie", "avaliar", "comentar", "comentario", "me", "rp",
  "addrent", "delrent", "listrent", "tirarrent", "menualuguel",
]);

/**
 * Checa se o grupo tem aluguel ativo.
 * Retorna true (bloquear) ou false (liberar).
 *
 * Deve ser chamado ANTES de executar o comando,
 * dentro de executarComando — após resolver o cmd mas
 * antes de checar categoria.
 */
async function checarAvisoAluguel(ctx, cmdNome) {
  // Só age em grupos
  if (!ctx.eGrupo) return false;
  // Dono pode tudo, sempre
  if (ctx.eDono)   return false;
  // Comandos de aluguel passam sempre
  if (CMDS_ALUGUEL.has(cmdNome)) return false;
  // Grupo já tem aluguel (sistema manual ou PIX) → libera
  if (isAlugado(ctx.jid))      return false;
  if (isAluguelAtivo(ctx.jid)) return false;

  // ── Grupo sem aluguel: manda aviso com botões ┣━━━━━━━━━━━━━━
  const prefixo = ctx.prefixo || "!";
  const numDono = getDonoPrincipal() || "";
  const linkDono = numDono ? `https://wa.me/${numDono}` : null;

  const texto =
    `╭── 🩷 *RAYSSA MD* ┣━━━━━━━━━━━━━━╮\n` +
    `├› ⚠️ *Grupo sem aluguel ativo!*\n` +
    `┃\n` +
    `├› Este grupo ainda não possui\n` +
    `├› um plano ativo. Para liberar\n` +
    `├› todos os comandos, contrate\n` +
    `├› um dos planos disponíveis:\n` +
    `┃\n` +
    getPlanosTexto().split("\n").map(l => `├› ${l}`).join("\n") + "\n" +
    `┃\n` +
    `├› Use \`${prefixo}aluguel\` para detalhes.\n` +
    `╰┣━━━━━━━━━━━━━━╯`;

  try {
    const ehIPhone = ctx.dispositivo === "iPhone 🍎";
    const usaBtn = botoesAtivos() && !ehIPhone && !!linkDono;

    if (usaBtn) {
      await enviarBotoes(ctx, {
        body:   texto,
        footer: "🩷 Rayssa MD",
        botoes: [
          btn.url("💰 Falar com dono", linkDono),
          btn.quick(`📋 ${prefixo}aluguel`, `${prefixo}aluguel`),
        ],
      }).catch(() => ctx.reply(__rmd_wrap(texto)));
    } else {
      await ctx.reply(__rmd_wrap(texto));
    }
  } catch (e) {
    logger.error(`[AVISO-ALUGUEL] ${e?.message || e}`);
    ctx.reply(__rmd_wrap(texto)).catch(() => {});
  }

  return true; // bloqueia execução do comando
}

export { checarAvisoAluguel, CMDS_ALUGUEL };
