import { fileURLToPath } from "node:url";
import { dirname as __pathDirname } from "node:path";
const __filename = fileURLToPath(import.meta.url);
const __dirname = __pathDirname(__filename);
import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import __pkg4 from "node:child_process";
const { execFile, exec } = __pkg4;
import path from "node:path";
import fs from "node:fs";
import os from "node:os";








const BOT_DIR     = path.join(__dirname, "../..");
const SCRIPTS_DIR = path.join(BOT_DIR, "scripts");

function sh(cmd, opts = {}) {
  return new Promise((resolve) => {
    exec(cmd, { cwd: BOT_DIR, timeout: 30_000, ...opts }, (err, stdout, stderr) => {
      resolve((stdout || stderr || "").trim());
    });
  });
}

function shFile(script, args = [], opts = {}) {
  return new Promise((resolve) => {
    execFile("bash", [path.join(SCRIPTS_DIR, script), ...args], {
      cwd: BOT_DIR, timeout: 120_000, ...opts,
    }, (err, stdout) => resolve((stdout || "").trim()));
  });
}

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let i = 0;
  while (bytes >= 1024 && i < units.length - 1) { bytes /= 1024; i++; }
  return `${bytes.toFixed(1)} ${units[i]}`;
}

function formatUptime(seconds) {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function box(titulo, linhas) {
  const corpo = linhas.map(l => `│ ${l}`).join("\n");
  return `╭━━━ ${titulo}\n${corpo}\n╰━━━━━━━━━━━━━━`;
}

function detectarRAM() {
  const total = os.totalmem();
  const livre = os.freemem();
  const mem   = process.memoryUsage();
  const limite = (() => {
    try {
      const v2 = "/sys/fs/cgroup/memory.max";
      if (fs.existsSync(v2)) {
        const raw = fs.readFileSync(v2, "utf8").trim();
        if (raw !== "max") { const n = parseInt(raw); if (n > 0 && n < 1e15) return n; }
      }
      const v1 = "/sys/fs/cgroup/memory/memory.limit_in_bytes";
      if (fs.existsSync(v1)) {
        const raw = fs.readFileSync(v1, "utf8").trim();
        const n = parseInt(raw);
        if (n > 0 && n < 1e15) return n;
      }
      return null;
    } catch { return null; }
  })();
  return { rss: mem.rss, heap: mem.heapUsed, heapTotal: mem.heapTotal, total, livre, limite };
}

async function detectarDisco() {
  const hostLine = await sh("df -h . 2>/dev/null | tail -1");
  let discoBot = "N/D";
  if (hostLine) {
    const p = hostLine.split(/\s+/);
    discoBot = p.length >= 5 ? `${p[2]} usado / ${p[1]} total (${p[4]})` : hostLine;
  }
  const rootLine = await sh("df -h / 2>/dev/null | tail -1");
  let discoRaiz = null;
  if (rootLine && rootLine !== hostLine) {
    const p = rootLine.split(/\s+/);
    discoRaiz = p.length >= 5 ? `${p[2]} usado / ${p[1]} total (${p[4]})` : null;
  }
  return { discoBot, discoRaiz };
}

async function detectarGerenciador() {
  if (process.env.PM2_HOME || process.env.PM2_JSON_PROCESSING) return "PM2 ✅";
  const pm2 = await sh("pm2 list 2>/dev/null | grep -c online || echo 0");
  if (pm2 && parseInt(pm2) > 0) return "PM2 ✅";
  if (process.env.PTERODACTYL_UUID || process.env.P_SERVER_UUID) return "Pterodactyl 🦅";
  return "Processo direto / outro";
}

async function detectarHostname() {
  const hostname = await sh("hostname 2>/dev/null || echo ''");
  const ip       = await sh("hostname -I 2>/dev/null | awk '{print $1}' || echo ''");
  return { hostname, ip };
}

async function getProcessLogs(n = 40) {
  const pm2log = await sh(`pm2 logs --lines ${n} --nostream 2>/dev/null || echo ""`);
  if (pm2log && pm2log.length > 50) return pm2log;
  const logDir = path.join(BOT_DIR, "logs");
  if (fs.existsSync(logDir)) {
    const files = fs.readdirSync(logDir).filter(f => f.endsWith(".log")).sort().reverse();
    if (files[0]) {
      const raw = await sh(`tail -${n} "${path.join(logDir, files[0])}" 2>/dev/null`);
      if (raw && raw.length > 10) return raw;
    }
  }
  return sh(`journalctl -u rayssa --lines=${n} --no-pager 2>/dev/null || echo "Log não disponível"`);
}

const subcomandos = {
  menu: async (ctx) => {
    const p = ctx.prefixo;
    const H = (emoji, titulo) => `╭┈ׅׄ┉ׅ━━ׁ۫━፝֟━̷━𑁁━${emoji}━𑁁━፝֟━̷━ׁ۫━━┉ֹׅ┈ׅ╮\n┃֪࣪𝆺᮫𝅥   𓆩${emoji} *${titulo}* ${emoji}𓆪`;
    const C = (emoji) => `╰ׅ┈ׅׄ┉ׅ━━ׁ۫━፝֟━̷━𑁁━${emoji}━𑁁━፝֟━̷━ׁ۫━━┉ֹׅ┈ׅ╯`;
    const I = (cmd) => `┃֪࣪𝆺᮫𝅥✧ ${cmd}`;
    await ctx.reply(__rmd_wrap([
      `𑁍༺ 🔄 *𝐌𝐄𝐍𝐔 𝐆𝐈𝐓* ༻𑁍`, ``,
      H(`🚀`,`ATUALIZAÇÃO`), I(`${p}atualizar`), C(`🚀`), ``,
      H(`💻`,`SISTEMA`), I(`${p}git sistema`), C(`💻`), ``,
      H(`📋`,`LOGS`), I(`${p}git logs`), I(`${p}git erros`), C(`📋`),
    ].join("\n")));
  },

  sistema: async (ctx) => {
    await ctx.reply(__rmd_wrap("⏳ Coletando dados reais do sistema..."));
    const ram         = detectarRAM();
    const disco       = await detectarDisco();
    const gerenciador = await detectarGerenciador();
    const host        = await detectarHostname();
    const node        = await sh("node --version 2>/dev/null || echo 'N/D'");
    const cpuModel    = os.cpus()?.[0]?.model?.trim() || "N/D";
    const cpuCores    = os.cpus()?.length || 0;
    const loadAvg     = os.loadavg().map(v => v.toFixed(2)).join(", ");
    let ramLinha;
    if (ram.limite) {
      const usado = ram.total - ram.livre;
      ramLinha = `${formatBytes(usado)} / ${formatBytes(ram.limite)} (${Math.round((usado / ram.limite) * 100)}%)`;
    } else {
      const usado = ram.total - ram.livre;
      ramLinha = `${formatBytes(usado)} / ${formatBytes(ram.total)} (${Math.round((usado / ram.total) * 100)}%)`;
    }
    const linhas = [
      `🖥️  Host: ${host.hostname || "N/D"}${host.ip ? ` · ${host.ip}` : ""}`,
      `🏳️  Plataforma: ${os.platform()} ${os.arch()}`,
      ``,
      `🧠 RAM: ${ramLinha}`,
      `   └ heap JS: ${formatBytes(ram.heap)} / ${formatBytes(ram.heapTotal)}`,
      `   └ RSS processo: ${formatBytes(ram.rss)}`,
      ``,
      `💾 Disco (bot): ${disco.discoBot}`,
      ...(disco.discoRaiz ? [`💾 Disco (/):   ${disco.discoRaiz}`] : []),
      ``,
      `🖥️  CPU: ${cpuModel}`,
      `   └ ${cpuCores} core(s) · load avg: ${loadAvg}`,
      ``,
      `⏱️  Bot rodando há: ${formatUptime(process.uptime())}`,
      `🖥️  Sistema ativo há: ${formatUptime(os.uptime())}`,
      ``,
      `🟢 Node.js: ${node}`,
      `⚙️  Gerenciador: ${gerenciador}`,
    ];
    if (process.env.PTERODACTYL_UUID || process.env.P_SERVER_UUID) {
      linhas.push(`🐦 Pterodactyl: ✅ detectado`);
      if (process.env.SERVER_MEMORY) linhas.push(`   └ RAM alocada: ${process.env.SERVER_MEMORY} MB`);
      if (process.env.SERVER_DISK)   linhas.push(`   └ Disco alocado: ${process.env.SERVER_DISK} MB`);
    }
    await ctx.reply(__rmd_wrap(box("💻 SISTEMA (DADOS REAIS)", linhas)));
  },

  logs: async (ctx, args) => {
    const n = Math.min(parseInt(args[0]) || 40, 100);
    await ctx.reply(__rmd_wrap(`⏳ Coletando últimas ${n} linhas de log...`));
    const raw = await getProcessLogs(n);
    if (!raw || raw.length < 10) return ctx.reply(__rmd_wrap("❌ Logs não disponíveis.\n\n💡 Configure PM2 ou journalctl para ter logs persistentes."));
    const saida = raw.length > 3500 ? "..." + raw.slice(-3500) : raw;
    await ctx.reply(__rmd_wrap("```\n" + saida + "\n```"));
  },

  erros: async (ctx) => {
    await ctx.reply(__rmd_wrap("🔍 Filtrando erros nos logs..."));
    const raw = await getProcessLogs(150);
    const erroLines = raw.split("\n")
      .filter(l => /error|erro|fatal|exception|unhandled|crash|ENOENT|ECONNREFUSED|ETIMEDOUT|TypeError|ReferenceError|SyntaxError/i.test(l))
      .slice(-30);
    if (!erroLines.length) return ctx.reply(__rmd_wrap("✅ Nenhum erro encontrado nos logs recentes!"));
    await ctx.reply(__rmd_wrap(box(`⚠️ ERROS RECENTES (${erroLines.length})`, erroLines.map(l => l.slice(0, 100)))));
  },
};

export default {
  nome:    "menugit",
  aliases: ["git"],
  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(__rmd_wrap("🩷 Apenas o *dono do bot* pode usar o MenuGit."));
    const args    = (ctx.args || []);
    const sub     = (args[0] || "menu").toLowerCase();
    const subArgs = args.slice(1);
    if (subcomandos[sub]) return subcomandos[sub](ctx, subArgs);
    return subcomandos.menu(ctx, []);
  },
};
