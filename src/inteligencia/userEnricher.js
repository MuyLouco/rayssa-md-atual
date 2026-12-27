
// ════════════════════════════════════════════════════════
//   userEnricher.js
//   Enriquece o autor da mensagem com tudo que dá pra
//   extrair no momento (nome, jid, número, foto, bio,
//   função no grupo). Não faz I/O caro: foto e bio só são
//   buscadas se opts.fetchProfile === true.
// ════════════════════════════════════════════════════════

async function enrichUser(ctx, opts = {}) {
  const out = {
    numero:   ctx.autorNumber,
    jid:      ctx.autorJid,
    realJid:  ctx.autorRealJid,
    id:       ctx.autorJid,
    nome:     ctx.autorNome,
    mention:  `@${ctx.autorNumber}`,
    mentionPayload: [ctx.autorJid],
    nivel:    ctx.nivel,
    funcao:   ctx.eDono ? "dono"
            : ctx.eAdminGrupo ? "admin"
            : "membro",
    flags: {
      dono:       !!ctx.eDono,
      adminBot:   !!ctx.eAdminBot,
      adminGrupo: !!ctx.eAdminGrupo,
      banido:     !!ctx.eBanido,
      premium:    !!ctx.ePremium,
    },
    foto: null,
    bio:  null,
  };

  if (opts.fetchProfile && ctx.conn?.profilePictureUrl) {
    try { out.foto = await ctx.conn.profilePictureUrl(ctx.autorJid, "image"); } catch {}
  }
  if (opts.fetchProfile && ctx.conn?.fetchStatus) {
    try {
      const s = await ctx.conn.fetchStatus(ctx.autorJid);
      out.bio = s?.status || s?.[0]?.status?.status || null;
    } catch {}
  }
  return out;
}

export { enrichUser };
