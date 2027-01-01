import { hasBV, getBV, hasBV2, getBV2, hasDesp, getDesp, getAnti, getGroupConfig, getLegenda, isListaNegra } from "../../banco/db.js";
import { extractNumber, toJid, getParticipantId, getBotNumber } from "../../ferramentas/utils.js";
import { aplicar as aplicarVars } from "../../ajudantes/bv_vars.js";
import { getFig } from "../../ajudantes/desp_fig.js";
import { isFake } from "../../filtros/antifake.js";
import { isDono } from "../../ferramentas/permissoes.js";
import { logger } from "../../ferramentas/logger.js";
import { resolverJidParticipante } from "../../ajudantes/grupo_helpers.js";
import { onBotEnteredGroup } from "../../sistemas/pagamento.js";
import { syncEntradaGrupo } from "../../sistemas/aniversario.js";
import { syncSaidaGrupo } from "../../sistemas/aniversario.js";
import { disableRpgOnJoin } from "../../rpg/services/groupService.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — nucleo/eventos/grupo.js                 \\
//   Boas-vindas, despedida e anti-fake no JOIN.           \\
// ════════════════════════════════════════════════════════ \\








// Fallback quando o usuário não tem foto de perfil
const SEMFOTO = "https://storageblack.cloud/midia/1739312972663.gif";

// Tempo máximo (ms) para esperar a foto/metadata antes de seguir com fallback
const TIMEOUT_MS = 1500;

// Promise que resolve em `ms` com o valor `fallback`
function withTimeout(promise, ms, fallback) {
  return Promise.race([
    promise,
    new Promise((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

// Baixa a foto como Buffer — mais confiável que passar a URL crua para o Baileys,
// pois a URL da CDN do WhatsApp expira e às vezes exige headers específicos.
async function baixarFoto(conn, jidP) {
  try {
    const url = await withTimeout(
      conn.profilePictureUrl(jidP, "image"),
      TIMEOUT_MS,
      null,
    );
    if (!url) return { url: SEMFOTO };

    const res = await withTimeout(fetch(url), TIMEOUT_MS, null);
    if (!res || !res.ok) return { url: SEMFOTO };

    const buf = Buffer.from(await res.arrayBuffer());
    return buf;
  } catch {
    return { url: SEMFOTO };
  }
}

function montarDados(num, meta, conn) {
  return {
    numero:    num,
    nome:      num,
    nomeGrupo: meta?.subject || "",
    descGrupo: meta?.desc    || "",
    membros:   meta?.participants?.length || meta?.size || "",
    botNumber: getBotNumber(conn),
    botNome:   "Rayssa MD",
  };
}

async function processarParticipante({ jid, jidP, num, action, conn, metaPromise }) {
  if (action === "add") {
    // ── Proteção de dono: nunca é pego por lista negra/anti-fake no JOIN ──
    const donoEntrando = isDono(num);

    // ── LISTA NEGRA no JOIN ┣━━━━━━━━━━━━━━
    if (!donoEntrando && isListaNegra(jid, num)) {
      try {
        await conn.sendMessage(jid, {
          text: `🚫 @${num} você não é bem-vindo(a) neste grupo. Já era, vaza! 👋`,
          mentions: [toJid(num)],
        });
        await conn.groupParticipantsUpdate(jid, [jidP], "remove");
      } catch (e) { logger.error(`[LISTA NEGRA join] ${e.message}`); }
      return;
    }

    // ── ANTI-FAKE no JOIN ┣━━━━━━━━━━━━━━
    const modoFake = getAnti(jid, "fake");
    if (!donoEntrando && modoFake !== "off" && isFake(num)) {
      try {
        await conn.sendMessage(jid, {
          text: `🩷 @${num} foi removido por número estrangeiro (anti-fake). 🌍`,
          mentions: [toJid(num)],
        });
        await conn.groupParticipantsUpdate(jid, [jidP], "remove");
      } catch (e) { logger.error(`[ANTI-FAKE join] ${e.message}`); }
      return;
    }

    // ── BV com foto ┣━━━━━━━━━━━━━━
    if (hasBV2(jid)) {
      const cfg = getBV2(jid);

      // Foto + metadata em paralelo, ambos com timeout — não trava o envio.
      const [meta, foto] = await Promise.all([
        withTimeout(metaPromise, TIMEOUT_MS, null),
        baixarFoto(conn, jidP),
      ]);

      const dados = montarDados(num, meta, conn);
      const txt = aplicarVars(cfg.mensagem || "🩷 Bem-vindo(a), @#numero#! 🎉", dados);

      // Envia sem await — fire-and-forget
      conn.sendMessage(jid, {
        image:    foto,
        caption:  txt,
        mentions: [toJid(num)],
      }).catch((e) => logger.error(`[BV2] ${e.message}`));
    }

    // ── BV texto ┣━━━━━━━━━━━━━━
    if (hasBV(jid)) {
      const meta = await withTimeout(metaPromise, TIMEOUT_MS, null);
      const cfg  = getBV(jid);
      const dados = montarDados(num, meta, conn);
      const txt = aplicarVars(cfg.mensagem || "🩷 Bem-vindo(a) ao grupo, @#numero#! 🎉", dados);
      conn.sendMessage(jid, { text: txt, mentions: [toJid(num)] }).catch(() => {});
    }
  }

  // ── SAÍDA (despedida texto / foto / figurinha) ┣━━━━━━━━━━━━━━
  if (action === "remove") {
    const meta  = await withTimeout(metaPromise, TIMEOUT_MS, null);
    const dados = montarDados(num, meta, conn);

    // 1) Despedida texto
    if (hasDesp(jid)) {
      const cfg = getDesp(jid);
      const txt = aplicarVars(cfg.mensagem || "🩷 Até logo, @#numero#! 👋", dados);
      conn.sendMessage(jid, { text: txt, mentions: [toJid(num)] }).catch(() => {});
    }

    // 2) Despedida 2 — com a foto de quem saiu (igual ao bemvindo2)
    if (getGroupConfig(jid, "despedida2", "off") === "on") {
      const foto = await baixarFoto(conn, jidP);
      const leg  = getLegenda(jid, "legendasaiu2", "") || "🩷 Até logo, @#numero#! Sentiremos sua falta. 👋";
      const txt  = aplicarVars(leg, dados);
      conn.sendMessage(jid, {
        image:    foto,
        caption:  txt,
        mentions: [toJid(num)],
      }).catch((e) => logger.error(`[DESP2] ${e.message}`));
    }

    // 3) Despedida 3 — figurinha respondendo uma "fake msg" de quem saiu
    if (getGroupConfig(jid, "despedida3", "off") === "on") {
      const fig = getFig(jid);
      if (fig) {
        const fakeTxt = aplicarVars(
          getGroupConfig(jid, "fakemsgdesp", "") || "Tchau gente, vou sentir saudades 😢",
          dados,
        );
        // Mensagem falsa atribuída a quem saiu — o bot "responde" ela com a figurinha
        const fakeQuoted = {
          key: {
            remoteJid:   jid,
            fromMe:      false,
            id:          "FAKE" + Date.now(),
            participant: toJid(num),
          },
          message: { conversation: fakeTxt },
        };

        conn.sendMessage(jid, { sticker: fig }, { quoted: fakeQuoted })
          .catch((e) => logger.error(`[DESP3] ${e.message}`));

        // Mensagem que a figurinha "marca" (menciona a pessoa)
        const marca = getGroupConfig(jid, "figdesp_msg", "");
        if (marca) {
          conn.sendMessage(jid, {
            text:     aplicarVars(marca, dados),
            mentions: [toJid(num)],
          }).catch(() => {});
        }
      }
    }
  }
}

async function handleGroupParticipantsUpdate(update, conn) {
  const { id: jid, participants, action } = update;

  // Dispara metadata uma única vez, em paralelo — não bloqueia o envio
  const metaPromise = conn.groupMetadata(jid).catch(() => null);

  // Processa TODOS os participantes em paralelo (antes era for sequencial = atraso)
  

  const botNum = getBotNumber(conn);
  const selfIds = new Set([botNum, conn?.user?.id, conn?.user?.lid, conn?.authState?.creds?.me?.id, conn?.authState?.creds?.me?.lid].map(v=>String(v||"").split(":")[0].split("@")[0].replace(/\D/g,"")).filter(Boolean));

  await Promise.all(
    participants.map((p) => {
      const jidReal = resolverJidParticipante(p);
      const num     = extractNumber(jidReal);

      // A própria conta não recebe boas-vindas, antifake ou despedida.
      // Ao entrar (inclusive reentrada), Ray City exige uma nova ativação explícita.
      if (num && selfIds.has(num)) {
        if (action === "add") {
          try { disableRpgOnJoin(jid); } catch (e) { logger.error(`[RPG] Não foi possível desativar na entrada: ${e.message}`); }
          try { onBotEnteredGroup(conn, jid).catch(() => {}); } catch {}
        }
        return Promise.resolve();
      }

      // Sync aniversário global → grupo quando pessoa entra
      if (action === "add" && num && num !== botNum) {
        try {
          
          syncEntradaGrupo(num, jid);
        } catch {}
      }

      // Remove da lista de aniversário do grupo quando pessoa sai
      if (action === "remove" && num && num !== botNum) {
        try {
          
          syncSaidaGrupo(num, jid);
        } catch {}
      }

      return processarParticipante({ jid, jidP: jidReal, num, action, conn, metaPromise })
        .catch((e) => logger.error(`[grupo] ${e.message}`));
    }),
  );
}

export { handleGroupParticipantsUpdate };
