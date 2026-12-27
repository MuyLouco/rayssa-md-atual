import { fileURLToPath } from "node:url";
import { dirname as __pathDirname } from "node:path";
const __filename = fileURLToPath(import.meta.url);
const __dirname = __pathDirname(__filename);
import fs from "node:fs";
import path from "node:path";
import { db, getGroupConfig, setGroupConfig } from "../banco/db.js";
import { logger } from "../ferramentas/logger.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — sistemas/autoaudio.js                       \\
//   Sistema !autoaudio — o dono cadastra áudios com         \\
//   !addmp3 <palavra> (marcando o áudio), e o bot passa a   \\
//   enviar aquele áudio sempre que a palavra aparecer numa  \\
//   mensagem do grupo (com !autoaudio 1 ativado).           \\
//                                                            \\
//   Tabela: autoaudio_mp3                                    \\
//     • group_jid   TEXT   jid do grupo dono do cadastro     \\
//     • palavra_key TEXT   palavra normalizada (chave)       \\
//     • palavra     TEXT   palavra original (exibição)       \\
//     • arquivo     TEXT   caminho do áudio salvo em disco   \\
//     • mimetype    TEXT   mimetype original do áudio        \\
//     • ptt         INTEGER 0/1 — se é "áudio de voz"        \\
//     • added_by    TEXT   número de quem cadastrou          \\
//     • added_at    INTEGER timestamp                        \\
// ════════════════════════════════════════════════════════ \\

db.exec(`
  CREATE TABLE IF NOT EXISTS autoaudio_mp3 (
    group_jid   TEXT NOT NULL,
    palavra_key TEXT NOT NULL,
    palavra     TEXT NOT NULL,
    arquivo     TEXT NOT NULL,
    mimetype    TEXT NOT NULL DEFAULT 'audio/ogg; codecs=opus',
    ptt         INTEGER NOT NULL DEFAULT 0,
    added_by    TEXT,
    added_at    INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (group_jid, palavra_key)
  );
`);

const Q = {
  upsert: db.prepare(`
    INSERT INTO autoaudio_mp3(group_jid, palavra_key, palavra, arquivo, mimetype, ptt, added_by, added_at)
    VALUES (@group_jid, @palavra_key, @palavra, @arquivo, @mimetype, @ptt, @added_by, @added_at)
    ON CONFLICT(group_jid, palavra_key) DO UPDATE
      SET palavra=excluded.palavra, arquivo=excluded.arquivo, mimetype=excluded.mimetype,
          ptt=excluded.ptt, added_by=excluded.added_by, added_at=excluded.added_at
  `),
  get:    db.prepare("SELECT * FROM autoaudio_mp3 WHERE group_jid=? AND palavra_key=?"),
  list:   db.prepare("SELECT * FROM autoaudio_mp3 WHERE group_jid=? ORDER BY added_at DESC"),
  remove: db.prepare("DELETE FROM autoaudio_mp3 WHERE group_jid=? AND palavra_key=?"),
};

const DIR = path.join(__dirname, "../../dados/autoaudio");

function _ensureDir(jid) {
  const dir = path.join(DIR, String(jid).replace(/[^a-zA-Z0-9]/g, "_"));
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

// Normaliza a palavra-chave: minúsculo, sem acento, sem espaços nas pontas.
function normalizarPalavra(s) {
  return String(s || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

function _extPorMime(mimetype) {
  const m = String(mimetype || "").toLowerCase();
  if (m.includes("mpeg") || m.includes("mp3")) return "mp3";
  if (m.includes("wav")) return "wav";
  return "ogg";
}

/** Salva o áudio (buffer) em disco e cadastra/atualiza a palavra no banco. */
function addAutoAudioMp3(jid, palavraOriginal, buffer, { mimetype, ptt = false, addedBy } = {}) {
  const key = normalizarPalavra(palavraOriginal);
  if (!key) throw new Error("palavra inválida");
  if (!Buffer.isBuffer(buffer) || !buffer.length) throw new Error("áudio vazio");

  const dir  = _ensureDir(jid);
  const ext  = _extPorMime(mimetype);
  const file = path.join(dir, key.replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, "_").slice(0, 60) + `.${ext}`);
  fs.writeFileSync(file, buffer);

  Q.upsert.run({
    group_jid: jid,
    palavra_key: key,
    palavra: String(palavraOriginal).trim(),
    arquivo: file,
    mimetype: mimetype || "audio/ogg; codecs=opus",
    ptt: ptt ? 1 : 0,
    added_by: addedBy || null,
    added_at: Date.now(),
  });

  return { key, file };
}

/** Retorna o registro (com o buffer do áudio já lido) para uma palavra exata. */
function getAutoAudioMp3(jid, palavra) {
  const key = normalizarPalavra(palavra);
  const row = Q.get.get(jid, key);
  if (!row) return null;
  if (!fs.existsSync(row.arquivo)) return null;
  return row;
}

function listAutoAudioMp3(jid) {
  return Q.list.all(jid);
}

function removeAutoAudioMp3(jid, palavra) {
  const key = normalizarPalavra(palavra);
  const row = Q.get.get(jid, key);
  if (!row) return false;
  Q.remove.run(jid, key);
  try { if (fs.existsSync(row.arquivo)) fs.unlinkSync(row.arquivo); } catch {}
  return true;
}

/** Procura, entre as palavras cadastradas do grupo, a primeira que aparece no texto (palavra inteira). */
function encontrarPalavraNoTexto(jid, texto) {
  const alvo = normalizarPalavra(texto);
  if (!alvo) return null;

  const registros = listAutoAudioMp3(jid);
  if (!registros.length) return null;

  for (const row of registros) {
    const chave = row.palavra_key;
    if (!chave) continue;
    // match de palavra/expressão inteira (evita disparar dentro de outra palavra maior)
    const rx = new RegExp(`(^|[^a-z0-9])${chave.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^a-z0-9])`, "i");
    if (rx.test(alvo)) {
      if (!fs.existsSync(row.arquivo)) continue;
      return row;
    }
  }
  return null;
}

function getAutoAudioOn(jid)     { return getGroupConfig(jid, "autoaudio", "off") === "on"; }
function setAutoAudioOn(jid, on) { setGroupConfig(jid, "autoaudio", on ? "on" : "off"); }

/**
 * Filtro chamado no pipeline de mensagens: se autoaudio estiver ativo no
 * grupo e o texto bater com alguma palavra cadastrada, envia o áudio.
 */
async function checkAutoAudio(ctx) {
  try {
    if (!ctx.eGrupo) return false;
    if (!getAutoAudioOn(ctx.jid)) return false;
    if (!ctx.texto) return false;

    const row = encontrarPalavraNoTexto(ctx.jid, ctx.texto);
    if (!row) return false;

    const buffer = fs.readFileSync(row.arquivo);
    await ctx.conn.sendMessage(ctx.jid, {
      audio: buffer,
      mimetype: row.mimetype || "audio/ogg; codecs=opus",
      ptt: !!row.ptt,
    }, { quoted: ctx.msg });

    return true;
  } catch (e) {
    logger.warn(`[AUTOAUDIO] erro: ${e?.message || e}`);
    return false;
  }
}

export {
  normalizarPalavra,
  addAutoAudioMp3, getAutoAudioMp3, listAutoAudioMp3, removeAutoAudioMp3,
  encontrarPalavraNoTexto,
  getAutoAudioOn, setAutoAudioOn,
  checkAutoAudio,
};
