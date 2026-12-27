
// ════════════════════════════════════════════════════════
//   groupEnricher.js
//   Reúne todos os metadados úteis do grupo num formato
//   estável. Reaproveita o groupMeta já carregado pelo ctx
//   (cache de group_meta_cache.js) — não busca de novo.
// ════════════════════════════════════════════════════════

function enrichGroup(ctx, opts = {}) {
  if (!ctx.eGrupo) return null;

  const meta = ctx.groupMeta || {};
  const participants = meta.participants || [];

  const admins = participants
    .filter(p => p.admin === "admin" || p.admin === "superadmin")
    .map(p => ({
      jid: p.id || p.phoneNumber || p.lid,
      role: p.admin === "superadmin" ? "dono" : "admin",
    }));

  const owner = meta.owner
    || admins.find(a => a.role === "dono")?.jid
    || null;

  const out = {
    id:           ctx.from,
    nome:         ctx.nomeGrupo,
    descricao:    ctx.descGrupo,
    totalMembros: ctx.membrosGrupo || participants.length,
    admins,
    dono:         owner,
    criador:      meta.subjectOwner || owner,
    criadoEm:     meta.creation ? new Date(meta.creation * 1000).toISOString() : null,
    config: {
      anuncios:        meta.announce === true,    // só admins falam
      restrito:        meta.restrict === true,    // só admins editam info
      aprovaEntrada:   meta.joinApprovalMode === "on",
      addMembros:      meta.memberAddMode || null,
      ephemeral:       meta.ephemeralDuration || 0,
    },
    foto: null,
    link: null,
  };

  return out;
}

async function enrichGroupAsync(ctx, opts = {}) {
  const base = enrichGroup(ctx, opts);
  if (!base) return null;

  if (opts.fetchPhoto && ctx.conn?.profilePictureUrl) {
    try { base.foto = await ctx.conn.profilePictureUrl(ctx.from, "image"); } catch {}
  }
  if (opts.fetchLink && ctx.conn?.groupInviteCode && ctx.eBotAdmin) {
    try {
      const code = await ctx.conn.groupInviteCode(ctx.from);
      if (code) base.link = `https://chat.whatsapp.com/${code}`;
    } catch {}
  }
  return base;
}

export { enrichGroup, enrichGroupAsync };
