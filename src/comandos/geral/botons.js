import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { enviarBotoes, enviarBottomSheet, btn, botoesAtivos } from "../../ajudantes/botoes.js";
import { topo, base, H, I, L, SEP, FOOTER, rodape } from "../../ajudantes/visual.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/botons.js
//   Vitrine de todos os tipos de botão suportados
//   v6.0 — Visual System + bottom_sheet
// ════════════════════════════════════════════════════════

const CANAL_URL = 'https://whatsapp.com/channel/0029VbCgMKaJf05bWO0Twd19';

function fallbackTexto(ctx) {
  const p = ctx.prefixo;
  return [
    topo('VITRINE DE BOTÕES', '🩷'),
    L(`👤 ${ctx.nivel}  •  🔑 \`${p}\``),
    base(),
    ``,
    H('📋', 'BOTÕES DENTRO DO SHEET'),
    I('single_select — lista de opções (este mesmo)'),
    I('quick_reply  — botão de comando direto'),
    I('cta_url      — abre link externo'),
    I('cta_copy     — copia texto'),
    I('cta_call     — inicia ligação'),
    SEP,
    ``,
    H('🔘', 'BOTÕES FORA DO SHEET'),
    I('quick_reply  — botão de ação (ex: Ping)'),
    I('cta_url      — link (ex: Canal Rayssa)'),
    I('cta_copy     — copia prefixo'),
    I('cta_call     — ligar para suporte'),
    SEP,
    ``,
    FOOTER,
  ].filter(Boolean).join('\n');
}

export default {
  nome: 'botons',
  aliases: ['buttons', 'botoesexemplo', 'exemplobotoes', 'btnexemplo', 'botoesteste', 'vitrinebotoes'],
  semPrefixo: true,
  executar: async (ctx) => {
    const p = ctx.prefixo;

    if (!botoesAtivos() || ctx.dispositivo === 'iPhone 🍎') {
      return ctx.reply(__rmd_wrap(
        ctx.dispositivo === 'iPhone 🍎'
          ? `🍎 Botões não são suportados no iPhone.\n\n${fallbackTexto(ctx)}`
          : `🩷 Botões estão *desativados*.\nPeça pro dono ligar com *${p}botoes on*.\n\n${fallbackTexto(ctx)}`
      ));
    }

    const body =
      `╭━━━ 🩷 𝐕𝐈𝐓𝐑𝐈𝐍𝐄 𝐃𝐄 𝐁𝐎𝐓Õ𝐄𝐒\n` +
      `├› 👤 ${ctx.nivel}  •  🔑 \`${p}\`\n` +
      `├› Aqui estão *todos* os tipos de botão\n` +
      `├› que o bot suporta — dentro e fora do sheet.\n` +
      `╰› `;

    // ── Bottom sheet: single_select + quick_reply + cta_url + cta_copy + cta_call
    //    O canal Rayssa já é adicionado automaticamente pelo enviarBottomSheet.
    //    Adicionamos extra buttons para demonstrar os outros tipos dentro do sheet.
    await enviarBottomSheet(ctx, {
      body,
      footer:    FOOTER,
      listTitle: '📋 𝐒𝐞𝐥𝐞𝐜𝐢𝐨𝐧𝐚𝐫 𝐌𝐞𝐧𝐮',
      listLabel: 'Menus disponíveis',
      btnLabel:  'Abrir menu',
      sections: [
        {
          title: '🩷 𝐌𝐄𝐍𝐔𝐒 𝐏𝐑𝐈𝐍𝐂𝐈𝐏𝐀𝐈𝐒',
          rows: [
            { title: '📋 𝐌𝐞𝐧𝐮 𝐠𝐞𝐫𝐚𝐥',  description: 'Comandos para todos',        id: `${p}menugeral`    },
            { title: '🛡️ 𝐌𝐞𝐧𝐮 𝐚𝐝𝐦',   description: 'Painel de administração',    id: `${p}menuadm`      },
            { title: '👑 𝐌𝐞𝐧𝐮 𝐝𝐨𝐧𝐨',   description: 'Painel exclusivo do dono',  id: `${p}menudono`     },
            { title: '📥 𝐃𝐨𝐰𝐧𝐥𝐨𝐚𝐝𝐬',  description: 'Músicas, vídeos e mais',    id: `${p}menudownloads` },
            { title: '💎 𝐌𝐞𝐧𝐮 𝐕𝐈𝐏',    description: 'Comandos exclusivos VIP',   id: `${p}menuvip`      },
          ],
        },
        {
          title: '⚡ 𝐀𝐓𝐀𝐋𝐇𝐎𝐒',
          rows: [
            { title: '⚡ 𝐏𝐢𝐧𝐠',    description: 'Testar velocidade do bot',  id: `${p}ping`    },
            { title: '📊 𝐒𝐭𝐚𝐭𝐮𝐬',  description: 'Ver status do servidor',   id: `${p}status`  },
            { title: '🪙 𝐒𝐚𝐥𝐝𝐨',   description: 'Ver seu saldo de RayCoin', id: `${p}saldo`   },
            { title: '💬 𝐀𝐯𝐚𝐥𝐢𝐚𝐫', description: 'Avaliar a Rayssa MD',      id: `${p}avaliar` },
          ],
        },
      ],
      // ── Botões extras fora da lista (ainda dentro do sheet) ──
      // quick_reply, cta_copy e cta_call demonstrados aqui
      extraButtons: [
        { name: 'quick_reply', buttonParamsJson: JSON.stringify({ display_text: '⚡ Ping rápido',        id: `${p}ping`   }) },
        { name: 'cta_copy',   buttonParamsJson: JSON.stringify({ display_text: '📋 Copiar prefixo',      copy_code: p     }) },
        { name: 'cta_call',   buttonParamsJson: JSON.stringify({ display_text: '📞 Ligar pro suporte',   phone_number: String(process.env.SUPORTE_NUM || "559991412263") }) },
      ],
    });
  },
};
