import { wrapReply as __rmd_wrap } from '../../nucleo/ui_visual.js';
import { startNgl, getActiveNglByGroup, setNglPin, endNgl, nglPublicUrl } from '../../sistemas/ngl.js';

export default {
  nome: 'ngl', aliases: ['nglrayssa'], soGrupo: true, precisaBotAdmin: true,
  executar: async (ctx) => {
    const acao = String(ctx.args?.[0] || '').toLowerCase();
    if (!ctx.eAdminBot && !ctx.eAdminGrupo && !ctx.eDono) return ctx.reply(__rmd_wrap('🩷 Apenas *administradores* podem controlar o NGL.'));
    const meta = ctx.groupMeta || await ctx.conn.groupMetadata(ctx.jid).catch(()=>null);
    if (acao === 'iniciar' || acao === 'start') {
      const r = await startNgl(ctx.jid, meta?.subject || 'Grupo');
      if (!r.url) return ctx.reply(__rmd_wrap('❌ O endereço do site não está configurado no BRIDGE_URL.'));
      if (!r.created) return ctx.reply(__rmd_wrap(`👀 *NGL já está ativo neste grupo.*\n\n🔗 ${r.url}`));
      const sent = await ctx.conn.sendMessage(ctx.jid, { text: `👀 *NGL ABERTO*\n\nMande sua mensagem anônima pelo link:\n${r.url}\n\n_Quando alguém digitar @ no site, poderá marcar membros deste grupo._` });
      let fixado = false;
      try {
        if (sent?.key?.id) {
          await ctx.conn.sendMessage(ctx.jid, { pin: sent.key, type: 1 });
          setNglPin(r.row.token, JSON.stringify(sent.key));
          fixado = true;
        }
      } catch (e) {
        console.error('[NGL] Falha ao fixar mensagem:', e?.message || e);
      }
      return ctx.reply(__rmd_wrap(fixado
        ? '✅ *NGL iniciado.* O link foi enviado e fixado no grupo.'
        : '✅ *NGL iniciado.* O link foi enviado. ⚠️ Não consegui fixar automaticamente.'));
    }
    if (acao === 'encerrar' || acao === 'parar' || acao === 'stop' || acao === 'finalizar') {
      const row = getActiveNglByGroup(ctx.jid);
      if (!row) return ctx.reply(__rmd_wrap('👀 Não há NGL ativo neste grupo.'));
      if (row.pin_id) {
        try {
          let key;
          try { key = JSON.parse(row.pin_id); } catch { key = { remoteJid: ctx.jid, fromMe: true, id: row.pin_id }; }
          await ctx.conn.sendMessage(ctx.jid, { pin: key, type: 2 });
        } catch (e) { console.error('[NGL] Falha ao desfixar mensagem:', e?.message || e); }
      }
      endNgl(row.token);
      return ctx.reply(__rmd_wrap('🔒 *NGL encerrado.* O link foi desativado e a mensagem foi desfixada.'));
    }
    const row = getActiveNglByGroup(ctx.jid);
    if (row) return ctx.reply(__rmd_wrap(`👀 *NGL ativo*\n🔗 ${nglPublicUrl(row.token)}\n\nUse *${ctx.prefixo}ngl encerrar* para finalizar.`));
    return ctx.reply(__rmd_wrap(`👀 *RAYSSA NGL*\n\nUse *${ctx.prefixo}ngl iniciar* para abrir o NGL deste grupo.`));
  }
};
