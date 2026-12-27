import { wrapReply as __rmd_wrap } from '../../nucleo/ui_visual.js';
import { startPpp, getActivePppByGroup, setPppPin, endPpp, pppPublicUrl } from '../../sistemas/ppp.js';

export default {
  nome: 'ppp', aliases: ['pegopensopasso'], soGrupo: true, precisaBotAdmin: true,
  executar: async (ctx) => {
    const acao = String(ctx.args?.[0] || '').toLowerCase();
    if (!ctx.eAdminBot && !ctx.eAdminGrupo && !ctx.eDono) return ctx.reply(__rmd_wrap('🩷 Apenas *administradores* podem controlar o PPP.'));
    const meta = ctx.groupMeta || await ctx.conn.groupMetadata(ctx.jid).catch(()=>null);

    if (acao === 'iniciar' || acao === 'start') {
      const r = await startPpp(ctx.jid, meta?.subject || 'Grupo');
      if (!r.url) return ctx.reply(__rmd_wrap('❌ O endereço do site não está configurado no BRIDGE_URL.'));
      if (!r.created) return ctx.reply(__rmd_wrap(`👀 *PPP já está ativo neste grupo.*\n\n🔗 ${r.url}`));
      const sent = await ctx.conn.sendMessage(ctx.jid, {
        text: `👀 *PPP ABERTO*\n\nEnvie uma foto anonimamente pelo site:\n${r.url}\n\n_A Rayssa publica a foto aqui e abre a votação Pego, Penso ou Passo._`
      });
      let pinned = false;
      try {
        if (sent?.key?.id) {
          await ctx.conn.sendMessage(ctx.jid, { pin: sent.key, type: 1 });
          setPppPin(r.row.token, JSON.stringify(sent.key));
          pinned = true;
        }
      } catch (e) { console.error('[PPP] Falha ao fixar mensagem:', e?.message || e); }
      return ctx.reply(__rmd_wrap(pinned
        ? '✅ *PPP iniciado.* O link foi enviado e fixado no grupo.'
        : '✅ *PPP iniciado.* O link foi enviado. ⚠️ Não consegui fixar automaticamente.'));
    }

    if (acao === 'encerrar' || acao === 'parar' || acao === 'stop' || acao === 'finalizar') {
      const row = getActivePppByGroup(ctx.jid);
      if (!row) return ctx.reply(__rmd_wrap('👀 Não há PPP ativo neste grupo.'));
      if (row.pin_id) {
        try {
          let key;
          try { key = JSON.parse(row.pin_id); } catch { key = { remoteJid: ctx.jid, fromMe: true, id: row.pin_id }; }
          await ctx.conn.sendMessage(ctx.jid, { pin: key, type: 2 });
        } catch (e) { console.error('[PPP] Falha ao desfixar mensagem:', e?.message || e); }
      }
      endPpp(row.token);
      return ctx.reply(__rmd_wrap('🔒 *PPP encerrado.* O link foi desativado e a mensagem foi desfixada.'));
    }

    const row = getActivePppByGroup(ctx.jid);
    if (row) return ctx.reply(__rmd_wrap(`👀 *PPP ativo*\n🔗 ${pppPublicUrl(row.token)}\n\nUse *${ctx.prefixo}ppp encerrar* para finalizar.`));
    return ctx.reply(__rmd_wrap(`👀 *PEGO, PENSO OU PASSO*\n\nUse *${ctx.prefixo}ppp iniciar* para abrir o PPP deste grupo.`));
  }
};
