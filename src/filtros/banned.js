import { isBannedUser } from "../ferramentas/permissoes.js";

// ════════════════════════════════════════════════════════ \\
//           RAYSSA MD — middlewares/banned.js            \\
//   Bloqueia usuários banidos de usar o bot               \\
// ════════════════════════════════════════════════════════ \\



function verificarBanido(ctx) {
  if (!isBannedUser(ctx.autorNumber)) return false;
  // silencioso — não avisa (comportamento padrão anti-spam)
  return true;
}

export { verificarBanido };
