import { fileURLToPath } from "node:url";
import { dirname as __pathDirname } from "node:path";
const __filename = fileURLToPath(import.meta.url);
const __dirname = __pathDirname(__filename);
import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import __pkg3 from "node:child_process";
const { execFile, exec } = __pkg3;
import path from "node:path";
import os from "node:os";
import { logger } from "../../ferramentas/logger.js";








const BOT_DIR     = path.join(__dirname, "../..");
const SCRIPTS_DIR = path.join(BOT_DIR, "scripts");

function sh(cmd, opts = {}) {
  return new Promise((resolve) => {
    exec(cmd, { cwd: BOT_DIR, timeout: 30_000, ...opts }, (err, stdout, stderr) => {
      resolve((stdout || stderr || "").trim());
    });
  });
}

function shFile(script, timeoutMs = 90_000) {
  return new Promise((resolve) => {
    execFile("bash", [path.join(SCRIPTS_DIR, script)], {
      timeout: timeoutMs, cwd: BOT_DIR,
    }, (err, stdout) => resolve((stdout || "").trim()));
  });
}

function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function traduzirQuando(quando) {
  if (!quando) return quando;
  return quando
    .replace(/(\d+) seconds? ago/, "$1 segundos atrás")
    .replace(/a second ago/, "1 segundo atrás")
    .replace(/(\d+) minutes? ago/, "$1 minutos atrás")
    .replace(/a minute ago/, "1 minuto atrás")
    .replace(/(\d+) hours? ago/, "$1 horas atrás")
    .replace(/an hour ago/, "1 hora atrás")
    .replace(/(\d+) days? ago/, "$1 dias atrás")
    .replace(/a day ago/, "1 dia atrás")
    .replace(/(\d+) weeks? ago/, "$1 semanas atrás")
    .replace(/a week ago/, "1 semana atrás")
    .replace(/(\d+) months? ago/, "$1 meses atrás")
    .replace(/a month ago/, "1 mês atrás")
    .replace(/(\d+) years? ago/, "$1 anos atrás")
    .replace(/a year ago/, "1 ano atrás");
}

function formatarCommits(commits) {
  if (!commits || commits.length === 0) return null;
  return commits.map((c, i) => {
    const emoji = i === 0 ? "🆕" : "📝";
    let bloco = `${emoji} *${c.msg}*\n    └ ${c.autor} • ${traduzirQuando(c.quando)}`;
    if (c.body && c.body.trim()) {
      const linhasBody = c.body.trim().split("\\n").filter(l => l.trim());
      for (const linha of linhasBody) bloco += `\n    │  _${linha.trim()}_`;
    }
    return bloco;
  }).join("\n\n");
}

export default {
  nome:    "atualizar",
  aliases: ["update", "gitpull"],

  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(__rmd_wrap("👑 Este comando é exclusivo do meu dono."));

    await ctx.reply(__rmd_wrap(
      "╭━━━〔 🔄 *GIT SYNC* 〕━━━╮\n" +
      "┃\n" +
      "├› 🔍 Verificando repositório...\n" +
      "├› ⏳ Aguarde a sincronização.\n" +
      "┃\n" +
      "╰┣━━━━━━━━━━━━━━╯"
    ));

    let resultado;
    try {
      const raw = await shFile("git_update.sh", 90_000);
      resultado = JSON.parse(raw);
    } catch (e) {
      return ctx.reply(__rmd_wrap("❌ Erro técnico ao processar atualização."));
    }

    if (resultado.status === "up_to_date") {
      return ctx.reply(__rmd_wrap(
        "╭━━━〔 ✅ *SISTEMA ATUALIZADO* 〕━━━╮\n" +
        "┃\n" +
        "├› 🩷 Nenhuma mudança pendente.\n" +
        "├› O bot já está na versão mais\n" +
        "├› recente do GitHub.\n" +
        "┃\n" +
        "╰┣━━━━━━━━━━━━━━╯"
      ));
    }

    if (resultado.status === "updated") {
      const commits  = resultado.commits || [];
      const listaFmt = formatarCommits(commits);
      const ramTotal = os.totalmem();
      const ramLivre = os.freemem();
      const ramUso   = ramTotal - ramLivre;
      const load     = os.loadavg()[0].toFixed(2);
      const uptime   = Math.floor(process.uptime());
      const h = Math.floor(uptime / 3600);
      const m = Math.floor((uptime % 3600) / 60);

      const logTecnico = [
        `╭━━━〔 🛠️ *LOG TÉCNICO DE UPDATE* 〕━━━╮`,
        `┃`,
        `├› 📡 *GIT STATUS*`,
        `├› └ Branch: \`${resultado.branch || "master"}\``,
        `├› └ Updates: \`${commits.length} commit(s)\``,
        `┃`,
        `├› 🖥️ *SYSTEM TELEMETRY*`,
        `├› └ RAM: \`${formatBytes(ramUso)}/${formatBytes(ramTotal)}\``,
        `├› └ Load: \`${load}\` | Uptime: \`${h}h ${m}m\``,
        `├› └ Node: \`${process.version}\` | OS: \`${os.platform()}\``,
        `┃`,
        `├› 📜 *CHANGELOG RECENTE*`,
        `┃`,
      ];

      if (listaFmt) {
        for (const linha of listaFmt.split("\n")) logTecnico.push(`├› ${linha}`);
      }

      logTecnico.push(`┃`);
      logTecnico.push(`├› 🔄 *Reiniciando processos...*`);
      logTecnico.push(`╰┣━━━━━━━━━━━━━━╯`);

      await ctx.reply(__rmd_wrap(logTecnico.join("\n")));

      setTimeout(async () => {
        try { await shFile("restart.sh", 30_000); } catch (e) { logger.error(e); }
      }, 2000);
      return;
    }

    return ctx.reply(__rmd_wrap(`⚠️ Status: ${resultado.status}`));
  },
};
