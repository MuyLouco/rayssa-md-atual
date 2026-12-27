import { fileURLToPath } from "node:url";
import { dirname as __pathDirname } from "node:path";
const __filename = fileURLToPath(import.meta.url);
const __dirname = __pathDirname(__filename);
import fs from "node:fs";
import path from "node:path";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — sistemas/safe_restart.js
//   Funções utilitárias de inicialização.
//   Deploy automático REMOVIDO (causava reinícios em loop).
// ════════════════════════════════════════════════════════




const BOT_DIR     = path.join(__dirname, "..");

// ── Mensagens pendentes ┣━━━━━━━━━━━━━━
// Enfileira uma mensagem pra ser enviada quando o bot conectar
const PENDING_DIR = path.join(BOT_DIR, "dados", "pending-messages");

function ensureDir(p) {
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
}

function queueMessage(jid, text) {
  try {
    ensureDir(PENDING_DIR);
    const file = path.join(PENDING_DIR, `msg_${Date.now()}.json`);
    fs.writeFileSync(file, JSON.stringify({ jid, text, ts: Date.now() }));
  } catch {}
}

async function checkAndSendPendingMessages() {
  try {
    if (!fs.existsSync(PENDING_DIR)) return;
    const files = fs.readdirSync(PENDING_DIR).filter(f => f.endsWith(".json"));
    if (!files.length) return;

    const conn = global.conn;
    if (!conn?.sendMessage) return;

    for (const f of files) {
      const msgPath = path.join(PENDING_DIR, f);
      try {
        const data = JSON.parse(fs.readFileSync(msgPath, "utf8"));
        if (data?.jid && data?.text) {
          await conn.sendMessage(data.jid, { text: data.text });
          fs.unlinkSync(msgPath);
        } else {
          fs.unlinkSync(msgPath);
        }
      } catch {}
      await new Promise(r => setTimeout(r, 500));
    }
  } catch {}
}

// ── onConnectionOpen ┣━━━━━━━━━━━━━━
// Chamado quando o bot conecta ao WhatsApp.
async function onConnectionOpen() {
  try {
    await checkAndSendPendingMessages();
  } catch (e) {
    console.error("[safe_restart] onConnectionOpen erro:", e?.message || e);
  }
}

export { queueMessage, checkAndSendPendingMessages, onConnectionOpen };
