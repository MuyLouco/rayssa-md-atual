import { criarSessao, modoTexto, enviarMenuNumerico } from "../../../ajudantes/sessao_escolha.js";
import { card } from "../../../ajudantes/visual.js";
import { logger } from "../../../ferramentas/logger.js";
import {
  extrairIdOuUrl, zoneSearch, zoneResolveAudio,
  prepararMp3, prepararMp4, enviarMp3, enviarMp4, enviarDoc, enviarDocVideo,
  baixarEEnviar, montarUso, montarErro,
} from "./playCore.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/midia/playInterativo.js
//   Fábrica dos comandos "com menu": play, play2, play3
//   Manda a thumb + botão "Baixar" (1º resultado) + lista
//   single_select com outros ~10 resultados. Cada tipo
//   (mp3/mp4/doc) baixa tudo no mesmo formato.
// ════════════════════════════════════════════════════════

const TIPOS = {
  mp3:      { preparar: prepararMp3, enviar: enviarMp3,      rotulo: 'áudio',              emoji: '🎵', tituloTipo: 'Áudio MP3' },
  mp4:      { preparar: prepararMp4, enviar: enviarMp4,      rotulo: 'vídeo',               emoji: '🎬', tituloTipo: 'Vídeo MP4' },
  doc:      { preparar: prepararMp3, enviar: enviarDoc,      rotulo: 'documento (áudio)',    emoji: '📄', tituloTipo: 'Áudio (documento)' },
  docvideo: { preparar: prepararMp4, enviar: enviarDocVideo, rotulo: 'documento (vídeo)',    emoji: '📹', tituloTipo: 'Vídeo (documento)' },
};

// #play é o ponto de entrada principal: deixa as duas ações mais usadas
// expostas como quick_reply, sem obrigar a abrir "Selecionar".
function formatosRapidos(nome, tipo) {
  if (nome === 'play') {
    return [
      { tipo: 'mp3', texto: '🎵 Baixar áudio' },
      { tipo: 'mp4', texto: '🎬 Baixar vídeo' },
    ];
  }

  const cfg = TIPOS[tipo];
  return [{ tipo, texto: `${cfg.emoji} Baixar ${cfg.rotulo}` }];
}

// ── Extrai o id "play:<tipo>:<videoId>" de botão/lista/texto ──
function extrairEscolha(ctx) {
  let texto = (ctx.texto || ctx.body || '').trim();
  const regex = /^play:(mp3|mp4|docvideo|doc):([A-Za-z0-9_-]{6,})$/;

  if (regex.test(texto)) return texto;

  try {
    const m = ctx.msg?.message || {};
    const params = m.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson;
    if (params) {
      const j = JSON.parse(params);
      const id = j?.id || j?.selected_id || j?.selectedId || j?.button_id;
      if (id && regex.test(id)) return id;
    }
    const listId = m.listResponseMessage?.singleSelectReply?.selectedRowId;
    if (listId && regex.test(listId)) return listId;
    const btnId = m.buttonsResponseMessage?.selectedButtonId
      || m.templateButtonReplyMessage?.selectedId;
    if (btnId && regex.test(btnId)) return btnId;
  } catch {}

  return null;
}

// ── Busca até `total` resultados (principal + outros) ────
async function buscarResultados(q, total = 11) {
  const idOuUrl = extrairIdOuUrl(q);

  if (idOuUrl) {
    const principal = await zoneResolveAudio({ idOuUrl });
    let outros = [];
    if (principal.titulo) {
      try { outros = await zoneSearch(principal.titulo, total - 1); } catch { outros = []; }
    }
    outros = outros.filter(v => v.videoId !== principal.videoId).slice(0, total - 1);
    return [principal, ...outros];
  }

  const lista = await zoneSearch(q, total);
  return lista;
}

export function criarComandoPlayInterativo({ nome, aliases = [], tipo, desc }) {
  const cfg = TIPOS[tipo];

  function interceptarEscolha(ctx) {
    const escolha = extrairEscolha(ctx);
    if (!escolha) return false;
    const [, tipoEscolhido, videoId] = escolha.match(/^play:(mp3|mp4|docvideo|doc):(.+)$/) || [];
    if (tipoEscolhido !== tipo) return false; // cada comando só atende o próprio tipo

    const alvo = TIPOS[tipoEscolhido];
    baixarEEnviar(ctx, { videoId }, alvo).catch(() => {});
    return true;
  }

  return {
    nome,
    aliases,
    desc: desc || `Busca no YouTube e baixa em ${cfg.tituloTipo} 🩷 (Zone API)`,
    categoria: 'geral',
    interceptarEscolha,

    async executar(ctx) {
      const q = ctx.args.join(' ').trim();
      if (!q) return ctx.reply(montarUso({ ctx, nome, emoji: cfg.emoji }));

      await ctx.react(cfg.emoji);

      let resultados;
      try {
        resultados = await buscarResultados(q, 11);
      } catch (e) {
        await ctx.react('❌');
        await ctx.reply(montarErro({ acao: 'buscar no YouTube', e }));
        return;
      }

      if (!resultados?.length) {
        await ctx.react('❌');
        await ctx.reply(card({ titulo: 'ERRO', emoji: '❌', linhas: ['Nenhum resultado encontrado.'] }));
        return;
      }

      const principal = resultados[0];
      const outros = resultados.slice(1, 11);

      // ── Modo iOS / sem botões → menu numérico ──────────
      if (modoTexto(ctx)) {
        const formatos = formatosRapidos(nome, tipo);
        const opcoes = [
          ...formatos.map(f => ({
            label: f.texto,
            desc: `${(principal.titulo || '').slice(0, 45)} • ${principal.duracao || ''}`,
            _tipoDownload: f.tipo,
            _principal: true,
          })),
          ...outros.map(v => ({
            label: `🔎 ${(v.titulo || '').slice(0, 45)}`,
            desc: `${v.duracao || ''} • ${(v.canal || '').slice(0, 25)}`,
            _video: v,
          })),
        ];

        criarSessao(ctx, {
          id: `play_${tipo}`,
          opcoes,
          tempoMs: 2 * 60_000,
          callback: async (ctx2, opcao) => {
            if (opcao?._principal) {
              const alvoCfg = TIPOS[opcao._tipoDownload];
              return baixarEEnviar(ctx2, principal, alvoCfg).catch(() => {});
            }
            if (opcao?._video) {
              return baixarEEnviar(ctx2, opcao._video, cfg).catch(() => {});
            }
          },
        });

        await enviarMenuNumerico(ctx, {
          titulo: `${nome.toUpperCase()} DOWNLOADER`,
          emoji: cfg.emoji,
          header: `*${(principal.titulo || '').slice(0, 55)}*\n│   ⏱️ ${principal.duracao || ''} • ${(principal.canal || '').slice(0, 30)}`,
          opcoes,
          tempo: 120,
        });
        return;
      }

      // ── Modo botões (Android / Web) ────────────────────
      const sections = [{
        title: 'Outros resultados',
        rows: outros.map(v => ({
          title:       v.titulo || 'video',
          description: `⏱ ${v.duracao || ''} • ${v.canal || ''}`,
          id:          `play:${tipo}:${v.videoId}`,
        })),
      }];

      const cardTitulo = card({
        titulo: `${nome.toUpperCase()} • Zone API`,
        emoji: cfg.emoji,
        linhas: [
          `Título: ${principal.titulo || ''}`,
          `Duração: ${principal.duracao || ''}`,
          `Canal: ${principal.canal || ''}`,
          `Status: selecione uma opção abaixo`,
        ],
        rodape: false, // já tem footer próprio no interactiveMessage
      });

      try {
        const formatos = formatosRapidos(nome, tipo);
        const quickReplies = formatos.map(f => ({
          name: 'quick_reply',
          buttonParamsJson: JSON.stringify({
            display_text: f.texto,
            id: `play:${f.tipo}:${principal.videoId}`,
          }),
        }));

        const payload = {
          interactiveMessage: {
            title:     cardTitulo,
            footer:    '© Rayssa MD 🩷 • Zone API',
            thumbnail: principal.thumb,
            nativeFlowMessage: {
              // Estrutura confirmada por outro bot em produção: divider_indices e
              // tap_target_configuration presentes (aparentemente exigidos pra
              // esse formato renderizar certo nessa versão do WhatsApp/lib).
              // #play: in_thread_buttons_limit=2 → Áudio + Vídeo ficam visíveis.
              // Vídeos Similares + Canal + Copiar link continuam no "Selecionar".
              // Demais comandos playN mantêm 1 quick_reply visível.
              messageParamsJson: JSON.stringify({
                bottom_sheet: {
                  in_thread_buttons_limit: nome === 'play' ? 2 : 1,
                  divider_indices: nome === 'play' ? [2, 3, 4, 999] : [1, 2, 3, 999],
                  list_title: 'Opções de Download',
                  button_title: 'Selecionar',
                },
                tap_target_configuration: {
                  title: `${nome.toUpperCase()} Downloader`,
                  description: 'Sistema de download',
                  canonical_url: 'https://whatsapp.com/channel/0029VbCgMKaJf05bWO0Twd19',
                  domain: 'rayssamd.online',
                  button_index: 0,
                },
              }),
              buttons: [
                ...quickReplies,
                { name: 'single_select', buttonParamsJson: JSON.stringify({ title: '🔎 Vídeos Similares', sections }) },
                { name: 'cta_url',  buttonParamsJson: JSON.stringify({ display_text: '📢 Canal Rayssa MD', url: 'https://whatsapp.com/channel/0029VbCgMKaJf05bWO0Twd19' }) },
                { name: 'cta_copy', buttonParamsJson: JSON.stringify({ display_text: '📋 Copiar link', copy_code: principal.url || '' }) },
              ],
            },
          },
        };

        // DEBUG TEMPORÁRIO — confirma no console se este build tá rodando de
        // verdade e mostra o JSON exato mandado pro WhatsApp. Pode remover
        // depois de confirmar (procurar "[PLAY_DEBUG]" no log do bot).
        logger.info?.(`[PLAY_DEBUG] build=sheet-v5-audio-video-quick payload=${JSON.stringify(payload.interactiveMessage.nativeFlowMessage)}`);

        await ctx.conn.sendMessage(ctx.jid, payload, { quoted: ctx.msg });
      } catch (eEnvio) {
        logger.warn?.(`[PLAY_DEBUG] interactiveMessage falhou, caiu no fallback: ${eEnvio?.message}`);
        // Fallback se o cliente não suportar interactiveMessage → menu numérico
        const formatosFallback = formatosRapidos(nome, tipo);
        const opcoes = [
          ...formatosFallback.map(f => ({
            label: f.texto,
            desc: `${(principal.titulo || '').slice(0, 45)} • ${principal.duracao || ''}`,
            _tipoDownload: f.tipo,
            _principal: true,
          })),
          ...outros.map(v => ({
            label: `🔎 ${(v.titulo || '').slice(0, 45)}`,
            desc: `${v.duracao || ''} • ${(v.canal || '').slice(0, 25)}`,
            _video: v,
          })),
        ];
        criarSessao(ctx, {
          id: `play_${tipo}`,
          opcoes,
          tempoMs: 2 * 60_000,
          callback: async (ctx2, opcao) => {
            if (opcao?._principal) {
              const alvoCfg = TIPOS[opcao._tipoDownload];
              return baixarEEnviar(ctx2, principal, alvoCfg).catch(() => {});
            }
            if (opcao?._video) {
              return baixarEEnviar(ctx2, opcao._video, cfg).catch(() => {});
            }
          },
        });
        await enviarMenuNumerico(ctx, {
          titulo: `${nome.toUpperCase()} DOWNLOADER`,
          emoji: cfg.emoji,
          header: `*${(principal.titulo || '').slice(0, 55)}*\n│   ⏱️ ${principal.duracao || ''} • ${(principal.canal || '').slice(0, 30)}`,
          opcoes,
          tempo: 120,
        });
      }
    },
  };
}
