import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
import axios from "axios";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import __pkgChild from "node:child_process";
const { spawn } = __pkgChild;
import { card } from "../../../ajudantes/visual.js";
import { zoneGet, zoneConfig, collectMediaUrls } from "../../../lib/zone.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/midia/playCore.js
//   Núcleo compartilhado dos comandos: p, play, p2, play2, p3, play3
//   System Zone API — busca e player oficiais
// ════════════════════════════════════════════════════════

export const API_BASE = zoneConfig().base;

// ─── contextInfo canal (usado em todo envio) ─────────────
export const RayssaStyle = {
  forwardingScore: 999999,
  isForwarded: true,
  forwardedNewsletterMessageInfo: {
    newsletterJid:  '120363426286397584@newsletter',
    newsletterName: '🩷 Rayssa MD',
  },
};

// ─── ffmpeg ───────────────────────────────────────────────
let ffmpegStatic;
try { ffmpegStatic = require("ffmpeg-static"); } catch { ffmpegStatic = null; }

function ffmpegBin() {
  if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;

  // Em alguns hosts o ffmpeg-static encerra com SIGSEGV mesmo em linux/x64.
  // Se houver ffmpeg do sistema, ele é mais confiável e deve ter prioridade.
  for (const candidate of ["/usr/bin/ffmpeg", "/usr/local/bin/ffmpeg"]) {
    try { if (fs.existsSync(candidate)) return candidate; } catch {}
  }

  return ffmpegStatic || "ffmpeg";
}

function tmpFile(ext) {
  const id = `${Date.now()}_${process.pid}_${Math.random().toString(36).slice(2)}`;
  return path.join(os.tmpdir(), `rayssa_play_${id}${ext}`);
}

function limpar(...files) {
  for (const f of files) {
    try { if (f && fs.existsSync(f)) fs.unlinkSync(f); } catch {}
  }
}

function executarFfmpeg(args, timeoutMs = 180000) {
  return new Promise((resolve, reject) => {
    const ff = spawn(ffmpegBin(), ["-hide_banner", "-loglevel", "error", ...args]);
    let stderr = "";
    let finalizado = false;
    const timer = setTimeout(() => {
      if (finalizado) return;
      finalizado = true;
      try { ff.kill("SIGKILL"); } catch {}
      reject(new Error("ffmpeg demorou demais"));
    }, timeoutMs);
    ff.stderr.on("data", (d) => { stderr += d.toString(); });
    ff.on("error", (err) => {
      if (finalizado) return;
      finalizado = true;
      clearTimeout(timer);
      reject(new Error(`ffmpeg não iniciou: ${err.message}`));
    });
    ff.on("close", (code, signal) => {
      if (finalizado) return;
      finalizado = true;
      clearTimeout(timer);
      if (code !== 0) {
        const motivo = signal ? `sinal ${signal} (ffmpeg ausente/incompatível ou sem memória)` : `código ${code}`;
        return reject(new Error(`ffmpeg falhou — ${motivo}${stderr ? `: ${stderr.slice(-500)}` : ''}`));
      }
      resolve();
    });
  });
}

// ── Extrai ID (11 chars) ou URL do YouTube de um texto ───
export function extrairIdOuUrl(q) {
  const m = q.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([A-Za-z0-9_-]{11})/);
  if (m) return m[1];
  if (/^[A-Za-z0-9_-]{11}$/.test(q.trim())) return q.trim();
  if (/^https?:\/\//i.test(q.trim())) return q.trim();
  return null;
}

// ── Busca no YouTube — rota oficial Zone: /api/ytsearch?text= ──
export async function zoneSearch(q, limite = 10) {
  const data = await zoneGet('api/ytsearch', { text: q }, { timeout: 30000 });
  const arr = Array.isArray(data?.resultados) ? data.resultados
    : Array.isArray(data?.results) ? data.results
    : Array.isArray(data?.result) ? data.result
    : Array.isArray(data?.data) ? data.data : [];
  return arr.map(v => {
    const url = v.youtube_url || v.url || v.link || '';
    const id = v.videoId || v.video_id || v.id || url.match(/(?:v=|youtu\.be\/)([A-Za-z0-9_-]{11})/)?.[1] || '';
    return {
      videoId: id,
      titulo: v.title || v.titulo || 'Vídeo',
      canal: v.author || v.channel || v.canal || '',
      duracao: v.duration || v.duracao || '',
      thumb: v.thumbnail || v.thumb || '',
      url: url || (id ? `https://www.youtube.com/watch?v=${id}` : ''),
    };
  }).filter(x => x.url || x.videoId).slice(0, limite);
}

// ── Download oficial Zone GYT: arquivo pronto sem job/polling ──
// A documentação exportada confirma /api/v1/gyt com direct=tmp.
// Isso evita depender do /v2/player, que pode responder HTTP 502
// quando todas as bases internas de áudio falham.
async function resolverPlayerZone({ termo, idOuUrl, tipo = 'audio' }) {
  const text = idOuUrl || termo;
  if (!text) throw new Error('Informe o nome, ID ou link do vídeo.');

  const isAudio = tipo === 'audio';
  const data = await zoneGet('api/v1/gyt', {
    url: text,
    format: isAudio ? 'mp3' : 'mp4',
    quality: isAudio ? undefined : '720',
    bitrate: isAudio ? '192' : undefined,
    direct: 'tmp',
  }, { timeout: 300000 });

  const stream = data.download_url || data.url || data.result?.download_url || null;
  if (!stream) throw new Error(data?.msg || data?.error || 'A Zone não retornou o link do arquivo pronto.');

  const youtubeUrl = data.youtube_url || (String(text).startsWith('http') ? text : '');
  const match = String(youtubeUrl || text).match(/(?:v=|youtu.be\/|shorts\/)([A-Za-z0-9_-]{11})/);
  return {
    videoId: match?.[1] || data.videoId || data.id || '',
    titulo: data.title || data.titulo || data.result?.title || 'Mídia do YouTube',
    canal: data.channel || data.author || data.canal || '',
    duracao: data.duration || data.duracao || '',
    thumb: data.thumbnail || data.thumb || '',
    stream,
    download: stream,
    url: youtubeUrl,
    tipo,
    expiresIn: data.expires_in || 600,
  };
}

export async function zoneResolveAudio(args = {}) {
  return resolverPlayerZone({ ...args, tipo: 'audio' });
}

export async function zoneResolveVideo(args = {}) {
  return resolverPlayerZone({ ...args, tipo: 'video' });
}

// ── Baixa qualquer URL como Buffer ────────────────────────
export async function baixarBuffer(url) {
  const { data } = await axios.get(url, {
    responseType: 'arraybuffer',
    timeout: 120000,
    maxContentLength: 200 * 1024 * 1024,
    maxBodyLength:    200 * 1024 * 1024,
    headers: { 'User-Agent': 'Mozilla/5.0' },
  });
  return Buffer.from(data);
}

// ── Baixa tentando várias URLs em sequência (stream ultra → download) ──
export async function baixarBufferComFallback(urls = []) {
  let ultimoErro;
  for (const url of urls.filter(Boolean)) {
    try { return await baixarBuffer(url); }
    catch (e) { e.urlTentada = url; ultimoErro = e; }
  }
  throw ultimoErro || new Error('não foi possível baixar o arquivo');
}

// ── Converte áudio pra MP3 com capa embutida (id3) ────────
async function converterParaMp3(buffer, meta = {}) {
  const input    = tmpFile('.mp4');
  const output   = tmpFile('.mp3');
  const thumbTmp = meta.thumbUrl ? tmpFile('.jpg') : null;

  try {
    fs.writeFileSync(input, buffer);

    if (meta.thumbUrl && thumbTmp) {
      try {
        const { data: imgData } = await axios.get(meta.thumbUrl, {
          responseType: 'arraybuffer', timeout: 10000,
        });
        fs.writeFileSync(thumbTmp, Buffer.from(imgData));
      } catch { limpar(thumbTmp); meta.thumbUrl = null; }
    }

    const temCapa = meta.thumbUrl && thumbTmp && fs.existsSync(thumbTmp);
    const args = ["-y", "-i", input];

    if (temCapa) {
      args.push("-i", thumbTmp,
        "-map", "0:a", "-map", "1:v",
        "-c:a", "libmp3lame", "-q:a", "2",
        "-c:v", "mjpeg",
        "-id3v2_version", "3",
        "-metadata:s:v", "title=Album cover",
        "-metadata:s:v", "comment=Cover (front)");
    } else {
      args.push("-map", "0:a", "-c:a", "libmp3lame", "-q:a", "2");
    }

    if (meta.titulo) args.push("-metadata", `title=${meta.titulo}`);
    if (meta.canal)  args.push("-metadata", `artist=${meta.canal}`);
    if (meta.titulo) args.push("-metadata", `album=${meta.titulo}`);

    args.push(output);
    await executarFfmpeg(args);

    const pronto = fs.readFileSync(output);
    return pronto.length > 1024 ? pronto : buffer;
  } finally {
    limpar(input, output);
    if (thumbTmp) limpar(thumbTmp);
  }
}

// ── Vídeo MP4: PASSTHROUGH primeiro, ffmpeg só se realmente necessário ──
//
// A Zone API normalmente devolve itag=18 (video/mp4 progressivo, H.264 + AAC).
// Reencodar esse arquivo com ffmpeg era desperdício de CPU/RAM e, no host do
// usuário, o ffmpeg-static estava morrendo com SIGSEGV.
//
// Regra nova:
// 1. tenta baixar o MP4 progressivo diretamente;
// 2. valida assinatura ISO-BMFF/MP4;
// 3. só usa ffmpeg se a origem não for MP4 compatível.
const PLAYVID_MAX_MB = Math.max(8, Number(process.env.PLAYVID_MAX_MB || 60));
const PLAYVID_MAX_BYTES = PLAYVID_MAX_MB * 1024 * 1024;

function pareceMp4Buffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return false;

  // MP4/ISO-BMFF normalmente contém "ftyp" no offset 4.
  if (buffer.subarray(4, 8).toString("ascii") === "ftyp") return true;

  // Alguns arquivos podem carregar boxes iniciais incomuns; procura apenas
  // nos primeiros bytes, sem aceitar HTML/JSON de erro.
  return buffer.subarray(0, 64).includes(Buffer.from("ftyp"));
}

function pareceUrlMp4(url) {
  const u = String(url || "");
  if (!u) return false;
  if (/mime=video(?:%2F|\/)mp4/i.test(u)) return true;
  if (/[?&]itag=(18|22|37|38)(?:&|$)/i.test(u)) return true;
  if (/\.mp4(?:\?|$)/i.test(u)) return true;
  return false;
}

async function baixarMp4Direto(url, maxBytes = PLAYVID_MAX_BYTES) {
  if (!url) throw new Error("link de vídeo vazio");

  const response = await axios.get(url, {
    responseType: "stream",
    timeout: 120000,
    maxRedirects: 6,
    headers: {
      "User-Agent": "Mozilla/5.0",
      "Accept": "video/mp4,video/*;q=0.9,*/*;q=0.5",
    },
    validateStatus: status => status >= 200 && status < 400,
  });

  const contentType = String(response.headers?.["content-type"] || "").toLowerCase();
  const declared = Number(response.headers?.["content-length"] || 0);

  if (declared > maxBytes) {
    try { response.data.destroy(); } catch {}
    const mb = (declared / 1024 / 1024).toFixed(1);
    const e = new Error(`vídeo muito grande (${mb}MB). Limite atual: ${PLAYVID_MAX_MB}MB`);
    e.code = "PLAYVID_TOO_LARGE";
    e.urlTentada = url;
    throw e;
  }

  const chunks = [];
  let total = 0;

  try {
    for await (const chunk of response.data) {
      const buf = Buffer.from(chunk);
      total += buf.length;

      if (total > maxBytes) {
        try { response.data.destroy(); } catch {}
        const e = new Error(`vídeo ultrapassou ${PLAYVID_MAX_MB}MB durante o download`);
        e.code = "PLAYVID_TOO_LARGE";
        e.urlTentada = url;
        throw e;
      }

      chunks.push(buf);
    }
  } catch (e) {
    e.urlTentada ||= url;
    throw e;
  }

  const buffer = Buffer.concat(chunks, total);
  if (buffer.length < 1024) {
    const e = new Error("download do vídeo veio vazio/incompleto");
    e.urlTentada = url;
    throw e;
  }

  const tipoAceitavel =
    contentType.includes("video/mp4") ||
    contentType.includes("application/octet-stream") ||
    pareceUrlMp4(url);

  if (!tipoAceitavel || !pareceMp4Buffer(buffer)) {
    const e = new Error(`origem não é MP4 progressivo válido (${contentType || "sem content-type"})`);
    e.code = "PLAYVID_NOT_DIRECT_MP4";
    e.urlTentada = url;
    throw e;
  }

  return {
    buffer,
    urlUsada: url,
    tamanho: buffer.length,
    metodo: "mp4-direto",
  };
}

// Fallback para formatos que não sejam MP4 progressivo.
async function converterParaMp4(url) {
  const output = tmpFile(".mp4");

  try {
    await executarFfmpeg([
      "-y",
      "-protocol_whitelist", "file,http,https,tcp,tls,crypto",
      "-i", url,
      "-map", "0:v:0", "-map", "0:a:0?",
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "24",
      "-pix_fmt", "yuv420p",
      "-c:a", "aac", "-b:a", "128k",
      "-movflags", "+faststart",
      output,
    ]);

    const pronto = fs.readFileSync(output);
    if (pronto.length <= 1024) throw new Error("saída do ffmpeg vazia");
    if (pronto.length > PLAYVID_MAX_BYTES) {
      throw new Error(`vídeo convertido ultrapassou ${PLAYVID_MAX_MB}MB`);
    }

    return {
      buffer: pronto,
      urlUsada: url,
      tamanho: pronto.length,
      metodo: "ffmpeg",
    };
  } finally {
    limpar(output);
  }
}

async function gerarMp4ComFallback(urls = []) {
  const candidatos = Array.from(new Set(urls.filter(Boolean)));
  if (!candidatos.length) throw new Error("link de vídeo vazio");

  let ultimoErro;

  // Primeiro tenta passthrough, priorizando URLs que já parecem MP4.
  const diretos = [...candidatos].sort((a, b) =>
    Number(pareceUrlMp4(b)) - Number(pareceUrlMp4(a))
  );

  for (const url of diretos) {
    try {
      return await baixarMp4Direto(url);
    } catch (e) {
      e.urlTentada ||= url;
      ultimoErro = e;

      // Tamanho excedido não será resolvido por ffmpeg; evita gastar CPU/RAM.
      if (e.code === "PLAYVID_TOO_LARGE") throw e;
    }
  }

  // Só chega aqui se nenhuma origem era MP4 progressiva válida.
  for (const url of candidatos) {
    try {
      return await converterParaMp4(url);
    } catch (e) {
      e.urlTentada ||= url;
      ultimoErro = e;
    }
  }

  throw ultimoErro || new Error("não foi possível processar o vídeo");
}

function nomeArquivo(titulo, ext) {
  return `${(titulo || 'audio').replace(/[\/\\:*?"<>|]/g, '').slice(0, 60)}.${ext}`;
}

// ── Garante um resultado de ÁUDIO já resolvido (stream/download) ──
// `resultado` aceita: { videoId } | { url } | { termo } | já resolvido (tipo:'audio')
export async function garantirAudio(resultado) {
  if (resultado?.tipo === 'audio' && (resultado.stream || resultado.download)) return resultado;
  const idOuUrl = resultado?.videoId || resultado?.url || null;
  const termo = !idOuUrl ? resultado?.termo : undefined;
  const r = await zoneResolveAudio({ idOuUrl, termo });
  r.titulo = resultado?.titulo || r.titulo;
  r.thumb  = resultado?.thumb  || r.thumb;
  return r;
}

// ── Garante um resultado de VÍDEO já resolvido (stream/download) ──
// `resultado` aceita: { videoId } | { url } | { termo } | já resolvido (tipo:'video')
export async function garantirVideo(resultado) {
  if (resultado?.tipo === 'video' && (resultado.stream || resultado.download)) return resultado;
  const idOuUrl = resultado?.videoId || resultado?.url || null;
  const termo = !idOuUrl ? resultado?.termo : undefined;
  const r = await zoneResolveVideo({ idOuUrl, termo });
  r.titulo = resultado?.titulo || r.titulo;
  r.thumb  = resultado?.thumb  || r.thumb;
  return r;
}

// ── Prepara Buffer MP3 pronto pra envio (resolve + baixa + converte) ──
export async function prepararMp3(resultado) {
  const r = await garantirAudio(resultado);
  const bruto = await baixarBufferComFallback([r.stream, r.download]);
  const buffer = await converterParaMp3(bruto, {
    titulo: r.titulo, canal: r.canal, thumbUrl: r.thumb,
  });
  return { buffer, r, nome: nomeArquivo(r.titulo, 'mp3') };
}

// ── Prepara Buffer MP4 pronto pra envio (resolve + baixa + transcodifica) ──
export async function prepararMp4(resultado) {
  const r = await garantirVideo(resultado);
  const pronto = await gerarMp4ComFallback([r.download, r.stream]);
  const buffer = pronto.buffer;
  return { buffer, r, nome: nomeArquivo(r.titulo, 'mp4'), metodo: pronto.metodo, tamanho: pronto.tamanho, urlUsada: pronto.urlUsada };
}

// ── Card visual padrão usado nas legendas (estilo oficial Rayssa MD) ──
export function montarLegenda({ emoji, tituloTipo, r }) {
  return card({
    titulo: `${tituloTipo} • Zone API`,
    emoji,
    linhas: [
      `Título: ${r.titulo || ''}`,
      `Duração: ${r.duracao || ''}`,
      `Canal: ${r.canal || ''}`,
    ],
  });
}

export function montarUso({ ctx, nome, emoji = '🎵' }) {
  return card({
    titulo: 'PLAY',
    emoji,
    linhas: [
      `Uso: ${ctx.prefixo}${nome} <nome, link ou ID>`,
      `Ex: ${ctx.prefixo}${nome} lofi hip hop`,
      `Ex: ${ctx.prefixo}${nome} https://youtu.be/dQw4w9WgXcQ`,
    ],
  });
}

// ── Envia um "preview" (thumb + informações) antes da mídia ──
// Usado no !p, !p2, !p3, !p4 pra o usuário ver título/canal/duração
// antes do arquivo em si aparecer. Se a thumb não baixar, cai pro texto puro.
export async function enviarPreview(ctx, { r }) {
  const legenda = card({
    titulo: 'PLAY • ZONE API',
    emoji: r?.tipo === 'video' ? '🎬' : '🎵',
    linhas: [
      `Título: ${r?.titulo || ''}`,
      `Canal: ${r?.canal || ''}`,
      `Duração: ${r?.duracao || ''}`,
      `Link: ${r?.url || ''}`,
    ],
  });

  try {
    let imgBuf = null;
    if (r?.thumb) {
      try { imgBuf = await baixarBuffer(r.thumb); } catch { imgBuf = null; }
    }
    if (imgBuf) {
      await ctx.conn.sendMessage(ctx.jid, {
        image: imgBuf,
        caption: legenda,
      }, { quoted: ctx.msg });
      return;
    }
  } catch {}
  // fallback só texto
  await ctx.conn.sendMessage(ctx.jid, {
    text: legenda,
  }, { quoted: ctx.msg }).catch(() => {});
}

// ── Envio final — cada tipo (mp3 / mp4 / doc) tem sua forma própria ──
export async function enviarMp3(ctx, { buffer, nome }) {
  await ctx.conn.sendMessage(ctx.jid, {
    audio:    buffer,
    mimetype: 'audio/mpeg',
    fileName: nome,
    ptt:      false,
    contextInfo: RayssaStyle,
  }, { quoted: ctx.msg });
}

export async function enviarMp4(ctx, { buffer, nome }) {
  await ctx.conn.sendMessage(ctx.jid, {
    video:       buffer,
    mimetype:    'video/mp4',
    fileName:    nome,
  }, { quoted: ctx.msg });
}

// Áudio em formato de documento — o próprio arquivo já vai embutido
// na mensagem (não é um link externo pra a pessoa baixar depois).
export async function enviarDoc(ctx, { buffer, nome }) {
  await ctx.conn.sendMessage(ctx.jid, {
    document:    buffer,
    mimetype:    'audio/mpeg',
    fileName:    nome,
  }, { quoted: ctx.msg });
}

// Vídeo em formato de documento — mesmo mp4 transcodificado do !play2,
// só que embutido na mensagem como documento (não como player de vídeo).
export async function enviarDocVideo(ctx, { buffer, nome }) {
  await ctx.conn.sendMessage(ctx.jid, {
    document:    buffer,
    mimetype:    'video/mp4',
    fileName:    nome,
  }, { quoted: ctx.msg });
}

// ── Extrai o MOTIVO REAL de um erro (não só "502" cru) ────
// Lida com: erro de rede (sem resposta), timeout, status HTTP com corpo
// de erro vindo da própria Zone API, e erros manuais (ffmpeg, validação etc).
export function motivoErro(e) {
  if (!e) return { titulo: 'Erro desconhecido', detalhe: 'Nenhuma informação disponível.' };

  // ── Erros de rede/conexão (axios não recebeu resposta) ──
  const mapaCodigo = {
    ECONNABORTED: 'Tempo esgotado — a Zone API demorou demais pra responder (timeout).',
    ETIMEDOUT:    'Tempo esgotado — a conexão com a Zone API travou.',
    ECONNREFUSED: 'Conexão recusada — o servidor da Zone API parece estar fora do ar.',
    ECONNRESET:   'Conexão interrompida no meio da requisição.',
    ENOTFOUND:    'Host não encontrado — falha de DNS ao resolver o endereço da Zone API.',
    EAI_AGAIN:    'Falha temporária de DNS ao resolver o endereço da Zone API.',
  };
  if (e.code && mapaCodigo[e.code]) {
    return { titulo: `Falha de conexão (${e.code})`, detalhe: mapaCodigo[e.code] };
  }

  // ── Erro HTTP com resposta da API (o caso mais comum) ──
  const resp = e.response;
  if (resp) {
    const status = resp.status;
    const corpo = resp.data;

    let msgApi = null;
    if (corpo && typeof corpo === 'object') {
      msgApi = corpo.error || corpo.message || corpo.msg || corpo.detail || corpo.reason || null;
      if (msgApi && typeof msgApi !== 'string') msgApi = JSON.stringify(msgApi);
    } else if (typeof corpo === 'string' && corpo.trim()) {
      // Remove HTML se a API devolveu página de erro (ex: nginx 502 default)
      const semHtml = corpo.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (semHtml) msgApi = semHtml.slice(0, 300);
    }

    const mapaStatus = {
      400: 'Requisição inválida — parâmetro errado ou faltando.',
      401: 'Não autorizado pela API.',
      403: 'Acesso negado pela API.',
      404: 'Vídeo ou recurso não encontrado.',
      408: 'A API demorou demais pra responder (timeout do servidor).',
      429: 'Rate limit — muitas requisições em pouco tempo, espera um pouco e tenta de novo.',
      500: 'Erro interno no servidor da API.',
      502: 'Bad Gateway — o servidor da API está fora do ar, reiniciando ou sobrecarregado.',
      503: 'Serviço indisponível — API em manutenção ou sobrecarregada.',
      504: 'Gateway Timeout — o servidor upstream (YouTube/yt-dlp) não respondeu a tempo.',
    };

    return {
      titulo:  `HTTP ${status}${resp.statusText ? ' — ' + resp.statusText : ''}`,
      detalhe: msgApi || mapaStatus[status] || 'A API retornou um erro sem detalhes.',
    };
  }

  // ── Requisição foi enviada mas não voltou resposta nenhuma ──
  if (e.request) {
    return { titulo: 'Sem resposta da API', detalhe: 'A requisição foi enviada, mas a Zone API não respondeu nada.' };
  }

  // ── Erro "manual" (ffmpeg, validação, etc.) — já vem com mensagem boa ──
  return { titulo: 'Erro', detalhe: e.message || 'Erro desconhecido.' };
}

// ── Monta bloco de erro formatado pro WhatsApp (motivo real, não só código) ──
// Usa o card() oficial (ajudantes/visual.js) — mesmo estilo do resto do bot.
export function montarErro({ acao = 'processar', e, emoji = '❌' }) {
  const { titulo, detalhe } = motivoErro(e);
  return card({
    titulo: 'ERRO',
    emoji,
    linhas: [
      `Falha ao ${acao}`,
      `Motivo: ${titulo}`,
      `Detalhe: ${detalhe}`,
    ],
  });
}

// ── Baixa + envia, com reações de progresso (⏳ / ✅ / ❌) ──
export async function baixarEEnviar(ctx, resultado, { preparar, enviar, rotulo }) {
  try {
    await ctx.react('⏳');
    const pronto = await preparar(resultado);
    await enviar(ctx, pronto);
    await ctx.react('✅');
  } catch (e) {
    await ctx.react('❌');
    await ctx.reply(montarErro({ acao: `baixar ${rotulo}`, e })).catch(() => {});
  }
}

// Compatibilidade com comandos/plugins antigos da própria Rayssa.
export const api4Search = zoneSearch;
export const api4ResolveAudio = zoneResolveAudio;
export const api4ResolveVideo = zoneResolveVideo;
