import { db } from "../banco/db.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — sistemas/restricoes.js                  \\
//   Núcleo único de modos restritos do bot:               \\
//     • bot off (apenas dono)                              \\
//     • soadm  (apenas admins do grupo)                    \\
//     • IA: normal | admin | dono | off                    \\
//     • bloqueio de comandos por grupo (admin / total)     \\
//     • bloqueio global de comandos (apenas dono)          \\
//   Tudo numa única tabela leve. Sem duplicação.           \\
// ════════════════════════════════════════════════════════ \\



db.exec(`
  CREATE TABLE IF NOT EXISTS bot_off (
    scope TEXT PRIMARY KEY  -- 'global' (sempre)
  );
  CREATE TABLE IF NOT EXISTS soadm (
    group_jid TEXT PRIMARY KEY
  );
  CREATE TABLE IF NOT EXISTS ia_modo (
    group_jid TEXT PRIMARY KEY,
    modo TEXT NOT NULL  -- 'normal' | 'admin' | 'dono' | 'off'
  );
  CREATE TABLE IF NOT EXISTS cmd_block_grupo (
    group_jid TEXT NOT NULL,
    cmd       TEXT NOT NULL,
    modo      TEXT NOT NULL,  -- 'admin' | 'all'
    PRIMARY KEY (group_jid, cmd)
  );
  CREATE TABLE IF NOT EXISTS cmd_block_global (
    cmd TEXT PRIMARY KEY
  );
`);

const S = {
  // bot off
  setBotOff:    db.prepare(`INSERT OR IGNORE INTO bot_off(scope) VALUES('global')`),
  delBotOff:    db.prepare(`DELETE FROM bot_off WHERE scope='global'`),
  hasBotOff:    db.prepare(`SELECT 1 FROM bot_off WHERE scope='global'`),
  // soadm
  setSoadm:     db.prepare(`INSERT OR IGNORE INTO soadm(group_jid) VALUES(?)`),
  delSoadm:     db.prepare(`DELETE FROM soadm WHERE group_jid=?`),
  hasSoadm:     db.prepare(`SELECT 1 FROM soadm WHERE group_jid=?`),
  // ia
  setIaModo:    db.prepare(`INSERT INTO ia_modo(group_jid,modo) VALUES(?,?) ON CONFLICT(group_jid) DO UPDATE SET modo=excluded.modo`),
  getIaModo:    db.prepare(`SELECT modo FROM ia_modo WHERE group_jid=?`),
  // block grupo
  setBlockGp:   db.prepare(`INSERT INTO cmd_block_grupo(group_jid,cmd,modo) VALUES(?,?,?) ON CONFLICT(group_jid,cmd) DO UPDATE SET modo=excluded.modo`),
  delBlockGp:   db.prepare(`DELETE FROM cmd_block_grupo WHERE group_jid=? AND cmd=?`),
  getBlockGp:   db.prepare(`SELECT modo FROM cmd_block_grupo WHERE group_jid=? AND cmd=?`),
  listBlockGp:  db.prepare(`SELECT cmd, modo FROM cmd_block_grupo WHERE group_jid=? ORDER BY cmd`),
  // block global
  setBlockGl:   db.prepare(`INSERT OR IGNORE INTO cmd_block_global(cmd) VALUES(?)`),
  delBlockGl:   db.prepare(`DELETE FROM cmd_block_global WHERE cmd=?`),
  getBlockGl:   db.prepare(`SELECT 1 FROM cmd_block_global WHERE cmd=?`),
  listBlockGl:  db.prepare(`SELECT cmd FROM cmd_block_global ORDER BY cmd`),
};

// ── Bot off ┣━━━━━━━━━━━━━━
function isBotOff()  { return !!S.hasBotOff.get(); }
function setBotOff(on) { on ? S.setBotOff.run() : S.delBotOff.run(); }

// ── soadm (por grupo) ┣━━━━━━━━━━━━━━
function isSoadm(jid) { return !!jid && !!S.hasSoadm.get(jid); }
function setSoadm(jid, on) { on ? S.setSoadm.run(jid) : S.delSoadm.run(jid); }

// ── IA modo (por grupo) ┣━━━━━━━━━━━━━━
// normal | admin | dono | off
function getIaModo(jid)  { return S.getIaModo.get(jid)?.modo || "normal"; }
function setIaModo(jid, modo) { S.setIaModo.run(jid, modo); }

// ── Bloqueio de comando ──
// modo grupo: 'admin' | 'all'
function setBlockGrupo(jid, cmd, modo) { S.setBlockGp.run(jid, cmd, modo); }
function removeBlockGrupo(jid, cmd)    { S.delBlockGp.run(jid, cmd); }
function getBlockGrupo(jid, cmd)       { return S.getBlockGp.get(jid, cmd)?.modo || null; }
function listBlockGrupo(jid)           { return S.listBlockGp.all(jid); }

function setBlockGlobal(cmd)    { S.setBlockGl.run(cmd); }
function removeBlockGlobal(cmd) { S.delBlockGl.run(cmd); }
function isBlockGlobal(cmd)     { return !!S.getBlockGl.get(cmd); }
function listBlockGlobal()      { return S.listBlockGl.all().map(r => r.cmd); }

/**
 * Decide se uma mensagem do usuário deve ser SILENCIOSAMENTE ignorada.
 * Recebe o ctx pronto (com eDono/eAdminGrupo/eAdminBot/eGrupo/jid).
 * `tipo` = 'cmd' ou 'ia'.
 * `cmdNome` = nome do comando (já resolvido pelo handler) — opcional.
 *
 * Retorna { ignorar: true|false, motivo?: string } — motivo é só p/ debug.
 * Importante: NUNCA envia mensagem. Apenas decide.
 */
function avaliarSilencio(ctx, { tipo = "cmd", cmdNome = null } = {}) {
  // 1) Bot off → tudo ignorado, exceto donos.
  if (isBotOff() && !ctx.eDono) return { ignorar: true, motivo: "botoff" };

  if (tipo === "cmd") {
    // 2) soadm: só admins/donos no grupo.
    if (ctx.eGrupo && isSoadm(ctx.jid)
        && !ctx.eDono && !ctx.eAdminBot && !ctx.eAdminGrupo) {
      return { ignorar: true, motivo: "soadm" };
    }
    // 3) Bloqueio global → só dono.
    if (cmdNome && isBlockGlobal(cmdNome) && !ctx.eDono) {
      return { ignorar: true, motivo: "blockglobal" };
    }
    // 4) Bloqueio por grupo.
    if (ctx.eGrupo && cmdNome) {
      const modo = getBlockGrupo(ctx.jid, cmdNome);
      if (modo === "all" && !ctx.eDono) {
        return { ignorar: true, motivo: "blockgrupo_all" };
      }
      if (modo === "admin"
          && !ctx.eDono && !ctx.eAdminBot && !ctx.eAdminGrupo) {
        return { ignorar: true, motivo: "blockgrupo_admin" };
      }
    }
  }


  return { ignorar: false };
}

export { isBotOff, setBotOff, isSoadm, setSoadm, getIaModo, setIaModo, setBlockGrupo, removeBlockGrupo, getBlockGrupo, listBlockGrupo, setBlockGlobal, removeBlockGlobal, isBlockGlobal, listBlockGlobal, avaliarSilencio };
