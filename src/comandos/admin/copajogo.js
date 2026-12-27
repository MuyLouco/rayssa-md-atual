
// ═══════════════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/admin/copajogo.js
//   Ativa/desativa alerta automático de gol da Copa no grupo
//
//   Uso: !copajogo on   → ativa alertas de gol neste grupo
//        !copajogo off  → desativa
//        !copajogo      → mostra status atual
// ═══════════════════════════════════════════════════════════════════

import { ativarGrupo, desativarGrupo, grupoAtivo } from '../../sistemas/copajogo.js';

function bold(t) { return `*${t}*` }
const H   = (emoji, titulo) => `╭━━━ ${emoji} ${bold(titulo)}`
const SEP = `┣━━━━━━━━━━━━━━`
const I   = (txt) => `├› ${txt}`
const FTR = `╰› 🩷 Rayssa MD`

export default {
  nome:      'copajogo',
  aliases:   ['copagol', 'alertacopa'],
  desc:      'Ativa/desativa alerta automático de gol da Copa no grupo',
  categoria: 'admin',
  apenasGrupo: true,
  apenasAdmin: true,

  async executar(ctx) {
    const sub = (ctx.args[0] || '').toLowerCase().trim()
    const jid = ctx.jid

    // ── Status atual ───────────────────────────────────────────
    if (!sub) {
      const ativo = grupoAtivo(jid)
      return ctx.reply([
        H('⚽', 'COPA — ALERTA DE GOL'),
        SEP,
        '│',
        I(`📍 Status neste grupo:`),
        I(ativo ? '🟢 *ATIVO* — alertas de gol habilitados' : '🔴 *INATIVO* — alertas de gol desabilitados'),
        '│',
        I(`💡 Para ativar:  \`${ctx.prefixo}copajogo on\``),
        I(`💡 Para desativar: \`${ctx.prefixo}copajogo off\``),
        '│',
        FTR,
      ].join('\n'))
    }

    // ── Ativar ─────────────────────────────────────────────────
    if (sub === 'on' || sub === 'ativar' || sub === 'ligar') {
      if (grupoAtivo(jid)) {
        return ctx.reply([
          H('⚽', 'COPA — ALERTA DE GOL'),
          SEP,
          '│',
          I('⚠️ Os alertas de gol já estão *ativados* neste grupo!'),
          '│',
          FTR,
        ].join('\n'))
      }
      ativarGrupo(jid)
      await ctx.react('✅')
      return ctx.reply([
        H('⚽', 'COPA — ALERTA DE GOL'),
        SEP,
        '│',
        I('🟢 *Alertas de gol ATIVADOS!*'),
        '│',
        I('A Rayssa vai mandar uma mensagem automática'),
        I('neste grupo sempre que sair um gol ao vivo! ⚽'),
        '│',
        I('_Verificação a cada 30 segundos durante partidas_'),
        '│',
        I(`Para desativar: \`${ctx.prefixo}copajogo off\``),
        '│',
        FTR,
      ].join('\n'))
    }

    // ── Desativar ──────────────────────────────────────────────
    if (sub === 'off' || sub === 'desativar' || sub === 'desligar') {
      if (!grupoAtivo(jid)) {
        return ctx.reply([
          H('⚽', 'COPA — ALERTA DE GOL'),
          SEP,
          '│',
          I('⚠️ Os alertas de gol já estão *desativados* neste grupo!'),
          '│',
          FTR,
        ].join('\n'))
      }
      desativarGrupo(jid)
      await ctx.react('✅')
      return ctx.reply([
        H('⚽', 'COPA — ALERTA DE GOL'),
        SEP,
        '│',
        I('🔴 *Alertas de gol DESATIVADOS!*'),
        '│',
        I('O grupo não vai mais receber avisos automáticos.'),
        '│',
        I(`Para reativar: \`${ctx.prefixo}copajogo on\``),
        '│',
        FTR,
      ].join('\n'))
    }

    // ── Opção inválida ─────────────────────────────────────────
    await ctx.react('❌')
    return ctx.reply([
      H('⚽', 'COPA — ALERTA DE GOL'),
      SEP,
      '│',
      I('❌ Opção inválida. Use:'),
      I(`\`${ctx.prefixo}copajogo on\`  — ativar alertas`),
      I(`\`${ctx.prefixo}copajogo off\` — desativar alertas`),
      I(`\`${ctx.prefixo}copajogo\`     — ver status`),
      '│',
      FTR,
    ].join('\n'))
  },
}
