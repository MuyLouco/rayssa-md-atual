import axios from "axios";
import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { getConfig, setConfig } from "../../../banco/db.js";
import { downloadMediaMessage } from "../../../lib/baileys.js";
import { zoneConfig } from "../../../lib/zone.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/info/ping2.js
//   Ping detalhado + disponibilidade da Zone API
//   + suporte a foto marcada
//   Cmds foto: ftping / fotoping / pingft / pingfoto
// ════════════════════════════════════════════════════════

const API_BASE = zoneConfig().base;
const SEP = `┣━━━━━━━━━━━━━━`;
const KEY_FOTO = "ping2_foto_url";

function classificar(ms) {
  if (ms <= 300)  return { txt: "🟢 Excelente" };
  if (ms <= 600)  return { txt: "🟢 Rápido"    };
  if (ms <= 1000) return { txt: "🟡 Normal"    };
  if (ms <= 1500) return { txt: "🟠 Lento"     };
  return            { txt: "🔴 Crítico"  };
}

function barra(ms) {
  const total = 10;
  const cheio = Math.min(total, Math.max(1, Math.round((ms / 1500) * total)));
  const cor   = ms <= 600 ? "🟩" : ms <= 1000 ? "🟨" : "🟥";
  return cor.repeat(cheio) + "⬜".repeat(total - cheio);
}

function fmtUptime(s) {
  s = Math.floor(s);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sc = s % 60;
  const parts = [];
  if (d) parts.push(`${d}d`);
  parts.push(`${String(h).padStart(2,"0")}h`, `${String(m).padStart(2,"0")}m`, `${String(sc).padStart(2,"0")}s`);
  return parts.join(" ");
}

function memoriaLocal() {
  const mb = (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(1);
  return `${mb} MB`;
}

function medirPing(ctx) {
  const msgTimestamp = ctx.msg?.messageTimestamp
    || ctx.msg?.message?.messageTimestamp
    || ctx.timestamp;

  if (msgTimestamp) {
    const enviadoEm = Number(msgTimestamp) * 1000;
    const ms = Date.now() - enviadoEm;
    if (ms >= 0 && ms <= 60_000) return ms;
  }
  return ctx._receivedAt ? Date.now() - ctx._receivedAt : 0;
}

// ─── Consulta status da API4 ┣━━━━━━━━━━━━━━
async function apiStatus() {
  try {
    const t0 = Date.now();
    const { data } = await axios.get(`${API_BASE}/`, { timeout: 8000 });
    const rtt = Date.now() - t0;
    return {
      ok: true,
      rtt,
      ping:    data?.ping ?? data?.latency ?? data?.latency_ms ?? null,
      uptime:  data?.uptime ?? data?.uptime_seconds ?? null,
      cpu:     data?.cpu ?? data?.cpu_usage ?? null,
      ramUsed: data?.ram?.used ?? data?.memory?.used ?? null,
      ramTot:  data?.ram?.total ?? data?.memory?.total ?? null,
      cores:   data?.cpu_cores ?? data?.cores ?? null,
      cache:   data?.cache ?? null,
    };
  } catch (e) {
    return { ok: false, err: e.message };
  }
}

const FOTO_CMDS = ["ftping", "fotoping", "pingft", "pingfoto"];

export default {
  nome: "ping2",
  aliases: [...FOTO_CMDS, "pingdetalhado", "pinginfo"],
  executar: async (ctx) => {
    const cmdUsado = ctx.comando?.toLowerCase() || "";

    // ── Definir foto ┣━━━━━━━━━━━━━━
    if (FOTO_CMDS.includes(cmdUsado)) {
      if (!ctx.eDono && !ctx.eAdminBot)
        return ctx.reply(__rmd_wrap("🩷 Apenas *admins do bot* podem definir a foto do ping."));

      const img = ctx.quotedMsg?.imageMessage || ctx.msg?.message?.imageMessage;
      if (!img)
        return ctx.reply(__rmd_wrap("📸 *Marque* (cite) uma imagem junto com o comando para definir a foto do ping."));

      const buffer = await downloadMediaMessage(
        { message: ctx.quotedMsg ? { imageMessage: ctx.quotedMsg.imageMessage } : ctx.msg.message },
        "buffer", {}
      );
      const b64 = buffer.toString("base64");
      const mime = img.mimetype || "image/jpeg";
      const dataUrl = `data:${mime};base64,${b64}`;
      setConfig(KEY_FOTO, dataUrl);
      return ctx.reply(__rmd_wrap("✅ Foto do *ping2* definida com sucesso!"));
    }

    // ── Medir ping local + status da API em paralelo
    const ms = medirPing(ctx);
    const { txt } = classificar(ms);
    const api = await apiStatus();

    const linhasApi = [];
    linhasApi.push(`├› 🛰️ *Zone API:* ${api.ok ? "🟢 ONLINE" : "🔴 OFFLINE"}`);
    if (api.ok) {
      if (api.ping != null) linhasApi.push(`├› 📡 *Latência API:* ${api.ping}ms`);
      linhasApi.push(`├› 🛰️ *RTT bot→API:* ${api.rtt}ms`);
      if (api.uptime != null) linhasApi.push(`├› ⏱️ *Uptime API:* ${fmtUptime(Number(api.uptime))}`);
      if (api.cpu != null)    linhasApi.push(`├› 🧮 *CPU API:* ${api.cpu}%${api.cores ? `  (${api.cores} vCPU)` : ""}`);
      if (api.ramUsed != null && api.ramTot != null)
        linhasApi.push(`├› 💾 *RAM API:* ${api.ramUsed} / ${api.ramTot} GB`);
      if (api.cache != null)  linhasApi.push(`├› 📦 *Cache:* ${typeof api.cache === "object" ? JSON.stringify(api.cache) : api.cache}`);
    } else {
      linhasApi.push(`├› ⚠️ ${api.err || "sem resposta"}`);
    }

    const corpo = [
      `╭━━━ 🏓 𝐏𝐈𝐍𝐆 𝐃𝐄𝐓𝐀𝐋𝐇𝐀𝐃𝐎`,
      `├› ⚡ *${ms}ms*  ${txt}`,
      `├› ${barra(ms)}`,
      `┃`,
      `├› 🕐 *Uptime bot:* ${fmtUptime(process.uptime())}`,
      `├› 🧠 *Memória bot:* ${memoriaLocal()}`,
      `├› 🌐 *Node:* ${process.version}`,
      `┃`,
      ...linhasApi,
      `╰› `,
      ``,
      SEP,
      `├› 🟢 até 300ms   excelente`,
      `├› 🟢 até 600ms   rápido`,
      `├› 🟡 até 1000ms  normal`,
      `├› 🟠 até 1500ms  lento`,
      `├› 🔴 acima disso crítico`,
      SEP,
    ].join("\n");

    const fotoSalva = getConfig(KEY_FOTO, "");

    if (fotoSalva && fotoSalva.startsWith("data:")) {
      try {
        const [header, b64] = fotoSalva.split(",");
        const mime = header.match(/:(.*?);/)?.[1] || "image/jpeg";
        const buffer = Buffer.from(b64, "base64");
        await ctx.conn.sendMessage(ctx.from, {
          image:    buffer,
          mimetype: mime,
          caption:  corpo,
        }, { quoted: ctx.msg });
        return;
      } catch { /* fallback */ }
    }

    await ctx.reply(__rmd_wrap(corpo));
  },
};
