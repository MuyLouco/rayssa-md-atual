// RAY CITY — cliente de IA dedicado da agente Rayssa.
// Evita prompt grande em querystring: POST JSON primeiro, GET só como fallback
// para prompts curtos. Mantido separado do roteador geral do bot.
import { zoneConfig } from "../../lib/zone.js";

const BASE = "https://zone.api.br";
const APIKEY = zoneConfig().key;
const TIMEOUT_MS = 35_000;
const SAFE_GET_URL = 1_700;

function pick(...xs) {
  for (const x of xs) if (x !== undefined && x !== null && x !== "") return x;
  return null;
}

function extractText(data) {
  return pick(
    data?.result, data?.answer, data?.resposta, data?.message,
    data?.text, data?.texto, data?.response, data?.output,
    data?.data?.result, data?.data?.answer, data?.data?.text
  );
}

async function fetchJson(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    const raw = await res.text();
    let data;
    try { data = JSON.parse(raw); }
    catch { throw new Error(`Zone IA retornou resposta não-JSON (${res.status})`); }

    if (!res.ok || data?.status === false || data?.success === false) {
      const msg = pick(data?.error, data?.message, data?.msg, `HTTP ${res.status}`);
      throw new Error(String(msg).slice(0, 180));
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

async function postThenShortGet(path, fields) {
  // 1) POST: prompt vai no corpo, sem estourar URL/proxy.
  try {
    return await fetchJson(`${BASE}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(fields),
    });
  } catch (postErr) {
    // 2) GET só se a URL continuar realmente curta.
    const qs = new URLSearchParams(
      Object.entries(fields).map(([k, v]) => [k, String(v ?? "")])
    );
    const url = `${BASE}${path}?${qs.toString()}`;
    if (url.length > SAFE_GET_URL) throw postErr;
    return fetchJson(url);
  }
}

async function zoneClaudeHaiku(prompt) {
  const data = await postThenShortGet("/api/ia/claude-haiku", {
    text: prompt,
    apikey: APIKEY,
  });
  const text = extractText(data);
  if (!String(text || "").trim()) throw new Error("Claude Haiku retornou vazio");
  return String(text);
}

async function zoneGptSol(prompt) {
  const data = await postThenShortGet("/api/ia/gpt-5-6-sol", {
    text: prompt,
    apikey: APIKEY,
    effort: "low",
  });
  const text = extractText(data);
  if (!String(text || "").trim()) throw new Error("GPT Sol retornou vazio");
  return String(text);
}

export { zoneClaudeHaiku, zoneGptSol };
