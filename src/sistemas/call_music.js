import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import ffmpegStatic from "ffmpeg-static";

// Estado ÚNICO das calls de música.
// byGroup permite #stopcall achar a call pelo grupo.
// byCall permite o listener global sock.ev.on('call') achar o player pelo callId.
const byGroup = new Map();
const byCall = new Map();

function ffmpegBin() {
  if (process.env.FFMPEG_PATH && fs.existsSync(process.env.FFMPEG_PATH)) {
    return process.env.FFMPEG_PATH;
  }

  if (typeof ffmpegStatic === "string" && fs.existsSync(ffmpegStatic)) {
    return ffmpegStatic;
  }

  for (const p of ["/usr/bin/ffmpeg", "/usr/local/bin/ffmpeg"]) {
    try {
      if (fs.existsSync(p)) return p;
    } catch {}
  }

  throw new Error(
    "FFmpeg não encontrado: instale o binário ffmpeg-static ou configure FFMPEG_PATH."
  );
}

function tmp(ext) {
  return path.join(os.tmpdir(), `rayssa_call_${Date.now()}_${process.pid}_${Math.random().toString(36).slice(2)}${ext}`);
}

export function getCallMusic(groupJid) { return byGroup.get(groupJid) || null; }
export function getCallMusicById(callId) { return byCall.get(callId) || null; }
export function isManagedCall(callId) { return !!(callId && byCall.has(callId)); }

export function setCallMusic(groupJid, state) {
  const full = { ...state, groupJid };
  byGroup.set(groupJid, full);
  if (full.callId) byCall.set(full.callId, full);
  return full;
}

export function patchCallMusic(groupJid, patch = {}) {
  const old = byGroup.get(groupJid);
  if (!old) return null;
  const next = { ...old, ...patch, groupJid };
  byGroup.set(groupJid, next);
  if (old.callId && old.callId !== next.callId) byCall.delete(old.callId);
  if (next.callId) byCall.set(next.callId, next);
  return next;
}

export function clearCallMusic(groupJid) {
  const state = byGroup.get(groupJid);
  if (state?.callId) byCall.delete(state.callId);
  byGroup.delete(groupJid);
  if (state?.watchdog) clearInterval(state.watchdog);
  if (state?.timeout) clearTimeout(state.timeout);
  if (state?.endTimer) clearTimeout(state.endTimer);
  return state || null;
}

export async function audioToPcm(buffer, { maxSeconds = 0 } = {}) {
  const input = tmp(".audio");
  const output = tmp(".pcm");
  fs.writeFileSync(input, buffer);
  try {
    await new Promise((resolve, reject) => {
      const durationLimit = maxSeconds > 0 ? ["-t", String(maxSeconds + 1)] : [];
      const ff = spawn(ffmpegBin(), ["-hide_banner", "-loglevel", "error", "-y", "-protocol_whitelist", "file,pipe", "-i", input, ...durationLimit, "-vn", "-f", "s16le", "-acodec", "pcm_s16le", "-ac", "1", "-ar", "16000", output]);
      let err = "";
      const timer = setTimeout(() => { try { ff.kill("SIGKILL"); } catch {} reject(new Error("conversão demorou demais")); }, 180000);
      ff.stderr.on("data", d => { err += d.toString(); });
      ff.on("error", e => { clearTimeout(timer); reject(e); });
      ff.on("close", code => {
        clearTimeout(timer);
        if (code !== 0) return reject(new Error(err.slice(-500) || `ffmpeg saiu com código ${code}`));
        resolve();
      });
    });
    const pcm = fs.readFileSync(output);
    if (pcm.length < 3200) throw new Error("áudio convertido ficou vazio");
    if (maxSeconds > 0 && pcm.length > maxSeconds * 32000) throw new Error("O áudio deve ter até 15 minutos.");
    return pcm;
  } finally {
    try { fs.unlinkSync(input); } catch {}
    try { fs.unlinkSync(output); } catch {}
  }
}

function callIdOf(call) {
  const attrs = call?.attrs || {};
  return call?.callId || call?.id || attrs.id || attrs["call-id"] || null;
}

function statusOf(call) {
  const attrs = call?.attrs || {};
  return String(call?.status || attrs.status || call?.tag || "").toLowerCase();
}

function hasConnectedPeer(conn, callId) {
  const entry = conn?.calls?.[callId];
  // SystemZero Baileys 1.1.6 creates entry.audio only after the media
  // transport/DataChannel is ready. A ringing call or a non-empty pids
  // array alone is not proof that audio can be transmitted.
  // O SystemZero devolve um objeto de funções vazias quando opusscript
  // não carrega ou quando não consegue derivar as chaves E2E.
  // Esses stubs têm playPcm/stopTrack, mas NÃO têm os métodos da sessão real.
  return !!(
    entry &&
    entry.audio &&
    typeof entry.audio.playPcm === "function" &&
    typeof entry.audio.stopTrack === "function" &&
    typeof entry.audio.getTrackState === "function" &&
    typeof entry.audio.getRtpState === "function" &&
    typeof entry.audio.resumeTrack === "function"
  );
}

async function startAudioForState(conn, state, reason = "call-event") {
  if (!state || state.audioStarted || state.starting || state.stopped) return false;
  const live = byCall.get(state.callId);
  if (!live || live !== state) return false;

  state.starting = true;
  state.lastStartReason = reason;

  try {
    // SystemZero 1.1.6 exposes the ready media session at sock.calls[id].audio.
    // Wait for it instead of treating "ringing"/pids as a connected audio peer.
    const deadline = Date.now() + 30000;
    let entry = null;
    while (Date.now() < deadline) {
      const current = byCall.get(state.callId);
      if (!current || current.stopped) return false;
      entry = conn?.calls?.[state.callId];
      if (hasConnectedPeer(conn, state.callId)) break;
      // Se a sessão existe, mas é um stub, não espere 30s fingindo que está pronta.
      if (entry?.audio && !hasConnectedPeer(conn, state.callId)) {
        throw new Error(
          "O transporte da call abriu, mas o SystemZero criou uma sessão de áudio inativa. " +
          "Verifique se opusscript está instalado/carregando na host e se a callKey foi derivada corretamente."
        );
      }
      await new Promise(r => setTimeout(r, 500));
    }

    const current = byCall.get(state.callId);
    if (!current || current.stopped || current.audioStarted) return false;
    entry = conn?.calls?.[state.callId];
    if (!hasConnectedPeer(conn, state.callId)) {
      throw new Error("A chamada abriu, mas a sessão de áudio real do SystemZero não está pronta ou está inativa.");
    }
    if (!Buffer.isBuffer(current.pcmBuffer) || current.pcmBuffer.length < 3200) {
      throw new Error("Buffer PCM inválido ou vazio.");
    }
    if (typeof conn.playCallAudio !== "function") {
      throw new Error("SystemZero Baileys não disponibiliza playCallAudio().");
    }
    if (typeof conn.stopCallMedia !== "function") {
      throw new Error("SystemZero Baileys não disponibiliza stopCallMedia().");
    }

    // 1.1.6 playCallAudio awaits media.playAudio(), which calls entry.audio.playPcm().
    await conn.playCallAudio(state.callId, state.pcmBuffer);

    current.audioStarted = true;
    current.startedAt = Date.now();
    current.status = "playing";
    current.lastError = null;

    const durationMs = Math.ceil((current.pcmBuffer.length / 32000) * 1000);
    current.endTimer = setTimeout(async () => {
      const active = byCall.get(state.callId);
      if (!active || active.stopped) return;
      active.stopped = true;
      try { await conn.stopCallMedia(state.callId); } catch {}
      try { await conn.endCall(state.callId); } catch {}
      clearCallMusic(active.groupJid);
    }, durationMs + 1200);
    current.endTimer.unref?.();

    try { await current.onStarted?.(); } catch {}
    return true;
  } catch (error) {
    const current = byCall.get(state.callId);
    if (current) {
      current.lastError = String(error?.stack || error?.message || error);
      current.audioFatal = /sessão de áudio inativa|sessão de áudio real/i.test(String(error?.message || error));
      current.starting = false;
      try { await current.onError?.(error); } catch {}
    }
    return false;
  } finally {
    const current = byCall.get(state.callId);
    if (current) current.starting = false;
  }
}

// Chamado pelo listener GLOBAL sock.ev.on('call').
export async function handleCallMusicEvent(calls, conn) {
  const list = Array.isArray(calls) ? calls : [calls];
  for (const call of list) {
    const callId = callIdOf(call);
    if (!callId) continue;
    const state = byCall.get(callId);
    if (!state) continue;

    const status = statusOf(call);
    state.lastEventStatus = status;
    state.lastEventAt = Date.now();

    if (["accept", "accepted", "connected"].includes(status)) {
      try {
        await startAudioForState(conn, state, `event:${status}`);
      } catch (error) {
        state.lastError = String(error?.stack || error?.message || error);
        try { await state.onError?.(error); } catch {}
      }
      continue;
    }

    if (["reject", "rejected", "timeout", "terminate", "terminated", "ended", "end"].includes(status)) {
      state.stopped = true;
      clearCallMusic(state.groupJid);
      try { await state.onEnded?.(status); } catch {}
    }
  }
}

// Fallback: alguns builds não emitem 'accept' para cada entrada em group call.
// Então também observa o estado interno sock.calls[callId].
export function armCallMusicWatchdog(conn, groupJid) {
  const state = byGroup.get(groupJid);
  if (!state || !state.callId) return null;
  if (state.watchdog) return state.watchdog;

  const watchdog = setInterval(async () => {
    const live = byGroup.get(groupJid);
    if (!live || live.stopped || live.audioStarted || live.starting || live.audioFatal) return;
    if (hasConnectedPeer(conn, live.callId)) {
      try { await startAudioForState(conn, live, "systemzero-audio-session-ready"); } catch (e) {
        live.starting = false;
        live.lastError = String(e?.message || e);
        try { await live.onError?.(e); } catch {}
      }
    }
  }, 700);
  watchdog.unref?.();
  state.watchdog = watchdog;

  state.timeout = setTimeout(async () => {
    const live = byGroup.get(groupJid);
    if (!live || live.audioStarted || live.stopped) return;
    live.stopped = true;
    try { conn.stopCallAudio(live.callId); } catch {}
    try { await conn.endCall(live.callId); } catch {}
    clearCallMusic(groupJid);
    try { await live.onTimeout?.(); } catch {}
  }, 90000);
  state.timeout.unref?.();

  return watchdog;
}

export async function stopGroupCallMusic(conn, groupJid) {
  const state = byGroup.get(groupJid);
  if (!state) return false;
  state.stopped = true;
  clearCallMusic(groupJid);
  try { conn.stopCallAudio(state.callId); } catch {}
  try { await conn.endCall(state.callId); } catch {}
  return true;
}
