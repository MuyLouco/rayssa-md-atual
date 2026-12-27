import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { dirname as pathDirname } from "node:path";
import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = pathDirname(__filename);
const ROOT = path.resolve(__dirname, "../..");
const IGNORE_DIRS = new Set(["node_modules", ".git", "session", "sessions", "auth", "tmp", "temp"]);

function walkJs(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.isDirectory()) {
      if (!IGNORE_DIRS.has(ent.name)) walkJs(path.join(dir, ent.name), out);
    } else if (ent.isFile() && ent.name.endsWith(".js")) {
      out.push(path.join(dir, ent.name));
    }
  }
  return out;
}

function safeResolve(input) {
  const raw = String(input || "").trim().replace(/^\/+/, "");
  if (!raw || !raw.endsWith(".js") || raw.includes("\0")) return null;

  // Se veio caminho relativo, respeita desde que fique dentro do projeto.
  if (raw.includes("/") || raw.includes("\\")) {
    const full = path.resolve(ROOT, raw);
    if (!full.startsWith(ROOT + path.sep) || !fs.existsSync(full) || !full.endsWith(".js")) return null;
    return full;
  }

  // Se veio só nome.js, procura no bot inteiro.
  const matches = walkJs(ROOT).filter(f => path.basename(f).toLowerCase() === raw.toLowerCase());
  return matches[0] || null;
}

async function sendTextChunks(ctx, fileName, rel, content) {
  const max = 3400;
  const header = `📄 *${fileName}*\n📁 ${rel}\n`;
  const chunks = [];
  for (let i = 0; i < content.length; i += max) chunks.push(content.slice(i, i + max));
  for (let i = 0; i < chunks.length; i++) {
    const title = `${header}Parte ${i + 1}/${chunks.length}\n\n`;
    await ctx.conn.sendMessage(ctx.from, { text: `${title}\`\`\`js\n${chunks[i]}\n\`\`\`` }, { quoted: i === 0 ? ctx.msg : undefined });
    if (i + 1 < chunks.length) await new Promise(r => setTimeout(r, 250));
  }
}

export default {
  nome: "getjs",
  aliases: ["pegarjs", "verjs", "sendjs"],
  categoria: "dono",
  desc: "Envia o conteúdo completo de um arquivo .js do bot em texto ou documento.",

  async executar(ctx) {
    if (!ctx.eDono) return ctx.reply(__rmd_wrap("🩷 Apenas o dono pode usar este comando."));

    const args = [...(ctx.args || [])];
    const doc = args.map(a => String(a).toLowerCase()).includes("/doc");
    const nome = args.filter(a => String(a).toLowerCase() !== "/doc").join(" ").trim();

    if (!nome) {
      return ctx.reply(__rmd_wrap(`🩷 Uso: *${ctx.prefixo}getjs nome.js*\n➤ Documento: *${ctx.prefixo}getjs nome.js /doc*`));
    }

    const full = safeResolve(nome);
    if (!full) return ctx.reply(__rmd_wrap("🩷 Arquivo .js não encontrado ou caminho inválido."));

    const rel = path.relative(ROOT, full).replace(/\\/g, "/");
    const fileName = path.basename(full);
    const buf = fs.readFileSync(full);

    if (doc) {
      return ctx.conn.sendMessage(ctx.from, {
        document: buf,
        mimetype: "application/javascript",
        fileName,
        caption: `📄 ${fileName}\n📁 ${rel}`,
      }, { quoted: ctx.msg });
    }

    return sendTextChunks(ctx, fileName, rel, buf.toString("utf8"));
  },
};
