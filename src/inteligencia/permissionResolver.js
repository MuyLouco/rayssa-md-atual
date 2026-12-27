
// ════════════════════════════════════════════════════════
//   permissionResolver.js
//   Fonte única de permissões da camada de inteligência.
//   Reaproveita as flags já calculadas pelo ctx (que por sua
//   vez vêm de ferramentas/permissoes.js). Centralizar aqui
//   evita lógica duplicada espalhada nos novos módulos.
// ════════════════════════════════════════════════════════

function resolve(ctx) {
  return {
    eDono:       !!ctx.eDono,
    eAdminBot:   !!ctx.eAdminBot,
    eAdminGrupo: !!ctx.eAdminGrupo,
    eBotAdmin:   !!ctx.eBotAdmin,
    eBanido:     !!ctx.eBanido,
    ePremium:    !!ctx.ePremium,
    eGrupo:      !!ctx.eGrupo,
    canRemove:   !!(ctx.eGrupo && ctx.eBotAdmin),
    isStaff:     !!(ctx.eDono || ctx.eAdminBot || ctx.eAdminGrupo),
  };
}

function podeUsarComando(ctx, cmd) {
  // cmd vem do handler.js (categoria: "geral"|"admin"|"dono")
  if (!cmd) return false;
  if (cmd.categoria === "dono")  return !!ctx.eDono;
  if (cmd.categoria === "admin") return !!(ctx.eDono || ctx.eAdminBot || ctx.eAdminGrupo);
  return true;
}

export { resolve, podeUsarComando };
