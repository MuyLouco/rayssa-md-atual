import { wrapReply as __rmd_wrap } from '../../../nucleo/ui_visual.js';
import { zoneConfig, requireZoneKey } from '../../../lib/zone.js';

// Limite compatível com o filtro de transcrição automática (2 MB).
export const LIMITE_BYTES = 2 * 1024 * 1024;

// A documentação da Zone confirma POST /api/ia/transcrever-audio em SSE.
// Enviamos o áudio como multipart e aguardamos o evento "done".
export async function transcreverAudio(audioBuffer) {
  if (!Buffer.isBuffer(audioBuffer) || !audioBuffer.length) {
    throw new Error('O áudio recebido está vazio.');
  }
  const { base } = zoneConfig();
  const key = requireZoneKey();
  const form = new FormData();
  form.append('audio', new Blob([audioBuffer], { type: 'application/octet-stream' }), 'audio.bin');

  const response = await fetch(
    `${base}/api/ia/transcrever-audio?apikey=${encodeURIComponent(key)}`,
    {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(310000),
      headers: { Accept: 'text/event-stream' },
    }
  );

  const body = await response.text();
  if (!response.ok) {
    let detail = body;
    try {
      const parsed = JSON.parse(body);
      detail = parsed.error || parsed.message || body;
    } catch {}
    throw new Error(`Zone transcrição HTTP ${response.status}: ${String(detail).slice(0, 250)}`);
  }

  // SSE: cada evento contém uma ou mais linhas data: {json}.
  let lastPayload = null;
  for (const line of body.split(/\\r?\\n/)) {
    if (!line.startsWith('data:')) continue;
    const raw = line.slice(5).trim();
    if (!raw) continue;
    try {
      const event = JSON.parse(raw);
      if (event.status === false || event.event === 'error' || event.type === 'error') {
        throw new Error(event.error || 'A Zone não conseguiu transcrever o áudio.');
      }
      if (event.status === true || event.event === 'done' || event.type === 'done') {
        lastPayload = event;
      }
    } catch (e) {
      if (e instanceof SyntaxError) continue;
      throw e;
    }
  }

  const text = lastPayload?.text
    || lastPayload?.result?.text
    || lastPayload?.data?.text
    || '';
  if (!text) throw new Error('A Zone terminou a transcrição, mas não retornou texto.');
  return text;
}

export default {
  nome: 'totext',
  aliases: ['transcrever', 'transcricao', 'transcrição', 'totext2'],
  desc: 'Transcreve áudio citado ou de uma URL 🎙️',
  categoria: 'ia',
  soGrupo: false,
  async executar(ctx) {
    return ctx.reply(__rmd_wrap(
      '🎙️ Para transcrever, envie ou cite um áudio. A transcrição é processada pela Zone API.'
    ));
  },
};
