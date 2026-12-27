import { carregarComandos, executarComando } from "../comandos/handler.js";
import { interceptarJogadas } from "../filtros/jogos_jogadas.js";
import { criarContexto } from "../ajudantes/context.js";
import { logger } from "../ferramentas/logger.js";
import { enviarEventoSite } from "./rayssa_bridge.js";
import { getConfig, getAnti, addWarn, clearWarns, getDonos, getAdmins } from "../banco/db.js";
import { interceptarSessoes } from "../ajudantes/sessao_escolha.js";
import { checkAntiPv } from "../filtros/antipv.js";
import { checkPvResposta } from "../filtros/pvresposta.js";
import { checkPvDono } from "../filtros/pv_dono.js";
import { checkMutePessoa } from "../filtros/mute.js";
import { checkAntiFake } from "../filtros/antifake.js";
import { checkAntiPalavrao } from "../filtros/antipalavrao.js";
import { checkAntilink, checkAntilinkGp } from "../filtros/antilink.js";
import { checkAntiMidia } from "../filtros/antimidia.js";
import { checkAntiFlood } from "../filtros/antiflood.js";
import { checkAutoFig } from "../filtros/autofig.js";
import { checkAutoTranscricao } from "../filtros/autotranscricao.js";
import { checkAutoTtk } from "../filtros/autottk.js";
import { checkAutoInsta } from "../filtros/autoinsta.js";
import { checkAutoAudio } from "../sistemas/autoaudio.js";
import { checkAfk } from "../filtros/afk.js";
import { responderMencaoBot } from "../sistemas/ia_chat.js";
import { addMensagemGrupo } from "../sistemas/ia_memoria.js";
import { checkAntiStatusMencao } from "../filtros/antistatusmencao.js";
import { checkAntiStatus } from "../filtros/antistatus.js";
import { checkMensagemInvisivel } from "../filtros/mensagem_invisivel.js";
import { checkAntiEdit } from "../filtros/antiedit.js";
import { checkAntiAll } from "../filtros/antiall.js";
import { runPipeline as runIntel } from "../inteligencia/corePipeline.js";
import {
  recordMessageEnvelope,
  matchesObservedStealthPaymentEnvelope,
  classifyStealthPaymentEvidence,
} from "../inteligencia/paymentEnvelope.js";
import { capturarPaymentRaw } from "../sistemas/payment_raw_logger.js";
import { handleGroupParticipantsUpdate } from "./eventos/grupo.js";
import { handleGroupJoinRequest } from "./eventos/solicitacao.js";
import { handleCall } from "./eventos/chamada.js";
import { trackEvento } from "../sistemas/msg_tracker.js";
import { registrarMensagem as bufferarAlbum } from "../sistemas/album_buffer.js";
import { processarPV, setConn as setPagConn } from "../sistemas/pagamento.js";
import playCmd from "../comandos/geral/midia/play.js";
import play2Cmd from "../comandos/geral/midia/play2.js";
import play3Cmd from "../comandos/geral/midia/play3.js";
import * as evalMod from "../comandos/dono/eval.js";
import copaCmd from "../comandos/geral/utils/copa/copa.js";
import pack2Cmd from "../comandos/vip/pack2.js";
import pack3Cmd from "../comandos/vip/pack3.js";
import transferMod from "../comandos/geral/info/transferirsaldo.js";
import { interceptarAgendaGp } from "../comandos/admin/agendagp_cmd.js";
import meubotCmd from "../comandos/geral/loja/meubot.js";
import { wrapReply } from "../nucleo/ui_visual.js";
import { tentarAcionarFigban } from "../sistemas/figban.js";
import { tratarDiagMsgOculta } from "../sistemas/diag_msg_oculta.js";
import { checkDailyBonus } from "../rpg/services/dailyBonusService.js";
import { interceptarRpgInterativo } from "../rpg/utils/interactiveRpg.js";
import { executarTake as __executarTakeShortcut } from "../comandos/geral/midia/take.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — nucleo/bot.js                           \\
// ════════════════════════════════════════════════════════ \\







function getPlayCmd() { return playCmd; }

function getPlay2Cmd() { return play2Cmd; }

function getPlay3Cmd() { return play3Cmd; }

function getEvalMod() { return evalMod; }

function getCopaCmd() { return copaCmd; }

function getPack2Cmd() { return pack2Cmd; }

function getPack3Cmd() { return pack3Cmd; }

// FIX PERF: transferirsaldo carregado UMA vez, não a cada mensagem
function getTransferMod() { return transferMod; }

function _rawPaymentKind(message) {
  if (!message || typeof message !== "object") return null;
  const stack=[message];
  const seen=new WeakSet();
  while(stack.length){
    const cur=stack.pop();
    if(!cur || typeof cur!=="object" || seen.has(cur)) continue;
    seen.add(cur);
    for(const [k,v] of Object.entries(cur)){
      if(k==="quotedMessage") continue;
      if(k==="requestPaymentMessage" || k==="sendPaymentMessage" || k==="paymentInviteMessage" ||
         k==="cancelPaymentRequestMessage" || k==="declinePaymentRequestMessage" ||
         k==="invoiceMessage" || k==="paymentMessage"){
        return k;
      }
      if(k==="buttons" && Array.isArray(v) && v.some(b=>b?.name==="review_and_pay")){
        return "review_and_pay";
      }
      if(v && typeof v==="object" && !Buffer.isBuffer?.(v)) stack.push(v);
    }
  }
  return null;
}

function _rawPaymentDiagnostic(msg) {
  try {
    const jid=msg?.key?.remoteJid;
    if(!jid || !jid.endsWith("@g.us")) return;
    const mode=getAnti(jid,"payment");
    if(!mode || mode==="off") return;

    const kind=_rawPaymentKind(msg?.message);
    if(!kind) return;

    const author=(msg?.key?.participant || msg?.key?.participantPn || msg?.key?.participantAlt || "?")
      .split(":")[0].split("@")[0];

    logger.warn(
      `[ANTI-PAYMENT][RAW] detectado=${kind} autor=${author} grupo=${jid} ` +
      `topKeys=${JSON.stringify(Object.keys(msg?.message||{}).slice(0,20))} ` +
      `acao=diagnostico-sem-punicao`
    );
  } catch(e) {
    logger.warn(`[ANTI-PAYMENT][RAW] falha=${e?.message||e}`);
  }
}

function _rawUnknownPaymentProbe(msg) {
  try {
    const jid=msg?.key?.remoteJid;
    if(!jid || !jid.endsWith("@g.us")) return;
    const mode=getAnti(jid,"payment");
    if(!mode || mode==="off") return;

    const message=msg?.message;
    const messageKeys=(message && typeof message==="object") ? Object.keys(message) : [];
    if(messageKeys.length) return; // só interessa o evento realmente "vazio"/tipo=?

    const key=msg?.key||{};
    const safeTopKeys=Object.keys(msg||{}).filter(k=>!/(secret|token|auth|credential|session|media|binary|buffer)/i.test(k)).slice(0,30);
    const safeKeyKeys=Object.keys(key).filter(k=>!/(secret|token|auth|credential|session|media|binary|buffer)/i.test(k)).slice(0,30);

    logger.warn(
      `[ANTI-PAYMENT][PAIRWISE-PROBE] grupo=${jid} ` +
      `msgId=${key.id||"?"} ` +
      `autor=${(key.participant||key.participantPn||key.participantAlt||"?").split(":")[0].split("@")[0]} ` +
      `msgKeys=${JSON.stringify(safeTopKeys)} ` +
      `keyKeys=${JSON.stringify(safeKeyKeys)} ` +
      `stub=${msg?.messageStubType!=null?String(msg.messageStubType):"null"} ` +
      `hasMessage=${!!msg?.message}`
    );
  } catch(e) {
    logger.warn(`[ANTI-PAYMENT][PAIRWISE-PROBE] falha=${e?.message||e}`);
  }
}



function _pvDiagSafeJson(value, maxChars=18000) {
  try {
    const out=JSON.stringify(value, (_k,v)=>{
      if(Buffer.isBuffer?.(v)) return `«Buffer ${v.length}B»`;
      if(v && typeof v==="object" && v.type==="Buffer" && Array.isArray(v.data)) return `«Buffer ${v.data.length}B»`;
      if(typeof v==="bigint") return String(v);
      return v;
    },2);
    if(!out)return String(value);
    return out.length>maxChars ? out.slice(0,maxChars)+`\n… «cortado: ${out.length-maxChars} chars»` : out;
  } catch(e) {
    return `[falha ao serializar: ${e?.message||e}]`;
  }
}

function _logPvDiagnostic(msg) {
  try {
    const jid=String(msg?.key?.remoteJid||"");
    if(!jid || jid.endsWith("@g.us") || jid.endsWith("@newsletter") || jid==="status@broadcast" || jid.endsWith("@broadcast")) return;

    const direction=msg?.key?.fromMe ? "ENVIADO PELO BOT" : "RECEBIDO";
    const message=msg?.message||{};
    const kind=_rawPaymentKind(message);
    const topKeys=Object.keys(message);
    const key=msg?.key||{};
    const author=String(key.participant||key.participantPn||key.participantAlt||jid)
      .split(":")[0].split("@")[0];

    const header=[
      "",
      `╭────────── 📥 PV DIAGNÓSTICO • ${direction} ──────────╮`,
      `│ tipo: ${kind||topKeys[0]||"?"}`,
      `│ payment: ${kind?"SIM":"não"}`,
      `│ autor: ${author}`,
      `│ jid: ${jid}`,
      `│ id: ${key.id||"?"}`,
      `│ topKeys: ${JSON.stringify(topKeys)}`,
      "├──────────────── RAW MESSAGE ────────────────────",
    ].join("\n");

    // Payment/cobrança recebe dump maior; mensagem comum fica curta para não poluir terminal.
    const raw=_pvDiagSafeJson(message, kind?30000:5000);
    logger.info(`${header}\n${raw}\n╰──────────────────────────────────────────────────╯`);
  } catch(e) {
    logger.warn(`[PV-DIAG] falha=${e?.message||e}`);
  }
}



function _deepDiagJson(value,max=50000){
  try{
    const s=JSON.stringify(value,(_k,v)=>{
      if(Buffer.isBuffer?.(v))return `«Buffer ${v.length}B»`;
      if(v&&typeof v==="object"&&v.type==="Buffer"&&Array.isArray(v.data))return `«Buffer ${v.data.length}B»`;
      if(typeof v==="bigint")return String(v);
      return v;
    },2);
    if(!s)return String(value);
    return s.length>max?s.slice(0,max)+`\n… «cortado: ${s.length-max} chars»`:s;
  }catch(e){return `[falha serialização: ${e?.message||e}]`;}
}
function _extractNativeButtons(message){
  try{
    const stack=[message];
    const seen=new WeakSet();
    const out=[];
    while(stack.length){
      const cur=stack.pop();
      if(!cur||typeof cur!=="object"||seen.has(cur))continue;
      seen.add(cur);
      if(Array.isArray(cur.buttons)){
        for(const b of cur.buttons){
          if(b&&typeof b==="object"&&b.name) out.push({name:b.name,buttonParamsJson:b.buttonParamsJson||""});
        }
      }
      for(const v of Object.values(cur)){
        if(v&&typeof v==="object"&&!Buffer.isBuffer?.(v)) stack.push(v);
      }
    }
    return out;
  }catch{return [];}
}
function _logDeepPaymentEnvelope(msg){
  try{
    const jid=String(msg?.key?.remoteJid||"");
    if(!jid||jid.endsWith("@g.us")||jid.endsWith("@newsletter")||jid==="status@broadcast"||jid.endsWith("@broadcast"))return;
    const buttons=_extractNativeButtons(msg?.message||{});
    const interesting=buttons.some(b=>["review_and_pay","review_order","payment_status"].includes(b.name));
    if(!interesting)return;
    const key=msg?.key||{};
    const dir=key.fromMe?"ENVIADO PELO BOT":"RECEBIDO";
    const top={
      key,
      messageTimestamp:msg?.messageTimestamp??null,
      pushName:msg?.pushName??null,
      broadcast:msg?.broadcast??null,
      messageStubType:msg?.messageStubType??null,
      messageStubParameters:msg?.messageStubParameters??null,
      participant:msg?.participant??null,
      status:msg?.status??null,
      message:msg?.message??null,
    };
    logger.info(
      `\n╭──── 🧬 DEEP PAYMENT ENVELOPE • ${dir} ────╮\n`+
      `│ id: ${key.id||"?"}\n`+
      `│ jid: ${jid}\n`+
      `│ buttons: ${JSON.stringify(buttons.map(b=>b.name))}\n`+
      `│ topKeys: ${JSON.stringify(Object.keys(msg||{}))}\n`+
      `│ contextInfoKeys: ${JSON.stringify(Object.keys(msg?.message?.interactiveMessage?.contextInfo||{}))}\n`+
      `│ messageContextInfoKeys: ${JSON.stringify(Object.keys(msg?.message?.messageContextInfo||{}))}\n`+
      `├──────────── FULL ENVELOPE ────────────\n`+
      `${_deepDiagJson(top,50000)}\n`+
      `╰────────────────────────────────────────╯`
    );
  }catch(e){logger.warn(`[DEEP-PAYMENT-DIAG] falha=${e?.message||e}`);}
}


// Filtros (ordem importa!)



























// Agenda GP — interceptor de sessão de agendamento
function getAgendaGpInterceptor() { return interceptarAgendaGp || null; }

// Meubot — interceptor do botão meubot_transferir: (grupo e PV)
function getMeubotCmd() { return meubotCmd; }

// ─── HANDLER PRINCIPAL ┣━━━━━━━━━━━━━━ \\
let _comandosCarregados = null;
let _comandosOK = false;
async function garantirComandosCarregados() {
  if (!_comandosCarregados) {
    logger.info("[HANDLER] Iniciando carregamento de comandos...");
    const _t0 = Date.now();
    // Watchdog: se carregarComandos travar (top-level await num import dinâmico,
    // ciclo, etc.), avisamos no log em vez de ficar esperando para sempre em
    // silêncio. Sem isso, todo o handler de mensagens trava sem deixar rastro.
    const watchdog = setTimeout(() => {
      if (!_comandosOK) {
        logger.error("[HANDLER] carregarComandos() ainda não resolveu após 10s — provavelmente travado por top-level await/ciclo de import. Verifique módulos importados pelos comandos.");
      }
    }, 10_000);
    watchdog.unref?.();
    _comandosCarregados = carregarComandos()
      .then((r) => {
        _comandosOK = true;
        clearTimeout(watchdog);
        logger.info(`[HANDLER] Comandos carregados em ${Date.now()-_t0}ms.`);
        return r;
      })
      .catch((e) => {
        clearTimeout(watchdog);
        logger.error(`[HANDLER] Falha geral ao carregar comandos: ${e?.stack || e?.message || e}`);
        // Reseta para tentar de novo na próxima mensagem
        _comandosCarregados = null;
        throw e;
      });
  }
  return _comandosCarregados;
}

// ─── DEDUP DE MENSAGENS ┣━━━━━━━━━━━━━━ \\
// O Baileys, em alguns cenários de reconexão/retry, pode reemitir o
// mesmo evento "messages.upsert" para a mesma mensagem. Sem essa trava,
// isso causava respostas duplicadas (ex: IA respondendo 2x a mesma msg).
// Dedup próprio do anti-payment RAW.
// A mesma mensagem pode ser emitida 2x pelo Baileys antes do dedup geral,
// então a punição precisa ter sua trava ANTES de qualquer ação.
const _rawPaymentProcessed = new Map(); // msgId -> timestamp
const _rawPaymentSignatureProcessed = new Map(); // group|author|stub -> timestamp
const _rawPaymentFlood = new Map();
const _paymentLockdown = new Map();
const RAW_PAYMENT_FLOOD_WINDOW_MS = 8000;
const PAYMENT_REOPEN_DELAY_MS = 2500;
const RAW_PAYMENT_DEDUP_TTL_MS = 5 * 60_000;
const RAW_PAYMENT_SIGNATURE_WINDOW_MS = 350;

function _claimRawPaymentOnce(msg) {
  const msgId=msg?.key?.id;
  const jid=msg?.key?.remoteJid || "";
  const author=String(
    msg?.key?.participantAlt ||
    msg?.key?.participantPn ||
    msg?.key?.participant ||
    ""
  ).split(":")[0].split("@")[0];
  const stub=String(msg?.messageStubType ?? "");
  const signature=`${jid}|${author}|${stub}`;
  const now=Date.now();

  if (_rawPaymentProcessed.size > 1000) {
    for (const [id,ts] of _rawPaymentProcessed) {
      if (now-ts > RAW_PAYMENT_DEDUP_TTL_MS) _rawPaymentProcessed.delete(id);
    }
  }
  if (_rawPaymentSignatureProcessed.size > 1000) {
    for (const [sig,ts] of _rawPaymentSignatureProcessed) {
      if (now-ts > RAW_PAYMENT_SIGNATURE_WINDOW_MS * 4) _rawPaymentSignatureProcessed.delete(sig);
    }
  }

  // Trava 1: mesmo ID nunca pune duas vezes.
  if (msgId) {
    const prevId=_rawPaymentProcessed.get(msgId);
    if (prevId && now-prevId <= RAW_PAYMENT_DEDUP_TTL_MS) {
      return {ok:false, reason:"same-id", msgId, signature};
    }
  }

  // Trava 2: eventos gêmeos da mesma payment podem chegar com IDs diferentes.
  // Se grupo+autor+stub repetirem em até 2.5s, tratamos como o MESMO envio.
  const prevSig=_rawPaymentSignatureProcessed.get(signature);
  if (prevSig && now-prevSig <= RAW_PAYMENT_SIGNATURE_WINDOW_MS) {
    if (msgId) _rawPaymentProcessed.set(msgId,now);
    return {ok:false, reason:"same-payment-burst", msgId, signature};
  }

  if (msgId) _rawPaymentProcessed.set(msgId,now);
  _rawPaymentSignatureProcessed.set(signature,now);
  return {ok:true, msgId, signature};
}

const _msgsProcessados = new Map(); // msgId -> timestamp
const DEDUP_TTL_MS = 60_000; // 1 minuto é mais que suficiente

function _jaProcessada(msg) {
  const id = msg?.key?.id;
  if (!id) return false;
  const agora = Date.now();

  // Limpeza esporádica de entradas antigas
  if (_msgsProcessados.size > 500) {
    for (const [k, ts] of _msgsProcessados) {
      if (agora - ts > DEDUP_TTL_MS) _msgsProcessados.delete(k);
    }
  }

  if (_msgsProcessados.has(id)) return true;
  _msgsProcessados.set(id, agora);
  return false;
}


function _recordRawPaymentFlood(jid, author) {
  const key=`${jid}|${author}`, now=Date.now();
  const arr=(_rawPaymentFlood.get(key)||[]).filter(ts=>now-ts<=RAW_PAYMENT_FLOOD_WINDOW_MS);
  arr.push(now); _rawPaymentFlood.set(key,arr); return arr.length;
}
function _clearRawPaymentFlood(jid, author) { _rawPaymentFlood.delete(`${jid}|${author}`); }
async function _lockdownPaymentGroup(conn,jid){
  try{await conn.groupSettingUpdate(jid,"announcement");}catch{}
  const prev=_paymentLockdown.get(jid); if(prev) clearTimeout(prev);
  const timer=setTimeout(async()=>{_paymentLockdown.delete(jid);try{await conn.groupSettingUpdate(jid,"not_announcement");}catch{}},PAYMENT_REOPEN_DELAY_MS);
  timer.unref?.(); _paymentLockdown.set(jid,timer);
}
async function _enforceRawStealthPayment(conn, msg) {
  const jid=msg?.key?.remoteJid;
  if(!jid?.endsWith("@g.us")) return false;
  const mode=getAnti(jid,"payment");
  if(!mode || mode==="off") return false;

  const evidence=classifyStealthPaymentEvidence(msg);

  // A assinatura antiga (stub2 + participantAlt + addressingMode) é ambígua.
  // Mensagem normal também pode carregar esses metadados. Sem payment explícito,
  // apenas registramos o caso e deixamos a mensagem seguir normalmente.
  if(evidence.structuralSuspect && !evidence.confirmedStealth){
    const who=msg?.key?.participantAlt || msg?.key?.participant || "?";
    logger.info(
      `[ANTI-PAYMENT][RAW-SUSPEITO-SEM-PUNICAO] grupo=${jid} autor=${String(who)} ` +
      `stub=${String(msg?.messageStubType ?? "null")} id=${msg?.key?.id || "?"}`
    );
    return false;
  }

  // Ações destrutivas no RAW só com evidência confirmada.
  if(!evidence.confirmedStealth) return false;

  const claim=_claimRawPaymentOnce(msg);
  if(!claim.ok){ logger.info(`[ANTI-PAYMENT][DEDUP] ${claim.msgId||"sem-id"} ignorada (${claim.reason})`); return true; }

  const alvoJid=msg?.key?.participantAlt || msg?.key?.participant || null;
  if(!alvoJid) return false;
  let alvoNumero=String(alvoJid).split(":")[0].split("@")[0];

  await _lockdownPaymentGroup(conn,jid);
  logger.warn(`[ANTI-PAYMENT][LOCKDOWN] grupo=${jid} fechado`);

  try{
    if(getDonos?.().includes(alvoNumero) || getAdmins?.().includes(alvoNumero)) return true;

    let meta=null; try{meta=await conn.groupMetadata(jid);}catch{}
    if(meta?.participants?.length){
      const nums=p=>[p?.id,p?.lid,p?.phoneNumber,p?.jid].filter(Boolean).map(x=>String(x).split(":")[0].split("@")[0]);
      const cands=[msg?.key?.participantAlt,msg?.key?.participantPn,msg?.key?.participant,alvoJid].filter(Boolean).map(x=>String(x).split(":")[0].split("@")[0]);
      const part=meta.participants.find(p=>nums(p).some(n=>cands.includes(n)));
      if(part?.phoneNumber) alvoNumero=String(part.phoneNumber).split(":")[0].split("@")[0];
      else if(part?.id && String(part.id).includes("@s.whatsapp.net")) alvoNumero=String(part.id).split(":")[0].split("@")[0];
      if(part?.admin) return true;
    }

    try{await conn.sendMessage(jid,{delete:msg.key});}catch{}

    const floodCount=_recordRawPaymentFlood(jid,alvoNumero);
    const floodou=floodCount>=2;

    if(mode==="ban" || floodou){
      try{await conn.groupParticipantsUpdate(jid,[alvoJid],"remove");}catch{}
      clearWarns(alvoNumero,jid); _clearRawPaymentFlood(jid,alvoNumero);
      await conn.sendMessage(jid,{
        text:`@${alvoNumero} tentou esconder mensagem da Rayssa e foi de arrasta 🤣😈`,
        mentions:[alvoJid]
      }).catch(()=>{});
      return true;
    }

    const total=addWarn(alvoNumero,jid,"Anti-payment: payment invisível");
    const max=parseInt(getConfig("warn_max","3"))||3;
    if(total>=max){
      try{await conn.groupParticipantsUpdate(jid,[alvoJid],"remove");}catch{}
      clearWarns(alvoNumero,jid); _clearRawPaymentFlood(jid,alvoNumero);
    }
    await conn.sendMessage(jid,{text:
`╭─〔 ⚠️ *ANTI-PAYMENT • ALERTA TOTAL* 〕
├› Grupo fechado temporariamente.
├› @${alvoNumero}
├› Advertência: ${Math.min(total,max)}/${max}
├› Motivo: payment invisível
├› ⚠️ Novo envio em sequência = remoção direta.
├› 🔓 O grupo será reaberto automaticamente.
╰─ 🩷 Rayssa MD`,mentions:[alvoJid]}).catch(()=>{});
    return true;
  }catch(e){ logger.error(`[ANTI-PAYMENT][CRÍTICO] ${e?.message||e}`); return false; }
}

async function handleMessage(upsert, conn) {
  // TEMP-PERF: instrumentação temporária de latência — remover depois de medir
  const _perfT0 = process.hrtime.bigint();
  let _perfTipo = "?", _perfCmd = "-";
  try {
    if (upsert.type !== "notify") return;
    const msg = upsert.messages?.[0];
    if (!msg) return;
    // ── Log de chegada: ajuda a diagnosticar "comando nem chega no log".
    // Ficar antes do garantirComandosCarregados garante que veremos a msg
    // mesmo se o loader de comandos estiver travado por algum import quebrado.
    try {
      const _kind = Object.keys(msg.message || {})[0] || "?";
      const _from = msg.key?.remoteJid || "?";
      logger.info(`[MSG] upsert recebido: tipo=${_kind} de=${_from} fromMe=${!!msg.key?.fromMe}`);
    } catch {}

    // Diagnóstico profundo de cobranças/interativos em PV.
    _logDeepPaymentEnvelope(msg);

    // ── Captura RAW de payment (visível ou invisível) → dados.pay ──
    try { capturarPaymentRaw(msg); } catch(e) { logger.warn(`[PAY-RAW] captura falhou: ${e?.message||e}`); }

    // Anti-payment em nível RAW, antes do contexto/handler:
    // 1) registra o envelope pelo ID para permitir confirmação futura via citação;
    // 2) tenta detectar payment explícito quando o payload vier completo;
    // 3) se o evento vier vazio (tipo=?), registra apenas a estrutura superficial.
    try {
      const _jidRaw=msg?.key?.remoteJid;
      const _antiRaw=_jidRaw?.endsWith("@g.us") ? getAnti(_jidRaw,"payment") : "off";
      if(_antiRaw && _antiRaw!=="off") {
        const _isPaymentRaw=Boolean(_rawPaymentKind(msg?.message));
        recordMessageEnvelope(msg,_isPaymentRaw);
      }
    } catch(e) {
      logger.warn(`[ANTI-PAYMENT][RAW-REGISTRY] ${e?.message||e}`);
    }
    _rawPaymentDiagnostic(msg);
    _rawUnknownPaymentProbe(msg);

    // Envelope RAW vazio/pairwise é só suspeita. Ação automática aqui só
    // acontece quando há evidência explícita confirmada de payment stealth.
    if (await _enforceRawStealthPayment(conn, msg)) return;

    await garantirComandosCarregados();

    // ── Trava anti-duplicação: ignora se essa mensagem já foi processada
    if (_jaProcessada(msg)) {
      logger.warn(`[DEDUP] Mensagem ${msg.key?.id} ignorada (evento duplicado do Baileys)`);
      return;
    }

    const jid = msg.key.remoteJid;
    if (!jid || jid === "status@broadcast") return;
    if (jid.endsWith("@broadcast")) return;

    const m = msg.message || {};

    // ── Diagnóstico silencioso de PV, inclusive mensagens enviadas pela
    // própria conta da Rayssa. Roda antes de tracker/fromMe para não perder
    // cobranças nativas criadas manualmente no WhatsApp.
    _logPvDiagnostic(msg);

    // ── Rastreamento
    const isTrackerEvent = await trackEvento(msg, conn).catch((e) => {
      logger.warn(`[TRACKER] ${e?.message || e}`);
      return false;
    });

    // ── Buffer de álbum (para !pack)
    try { bufferarAlbum(msg); } catch (e) { logger.warn(`[ALBUM] ${e?.message || e}`); }

    // ── Anti-edit: tratado integralmente pelo msg_tracker
    //    (cobre edits via upsert e via messages.update, com dedup interno)


    if (isTrackerEvent) return;
    if (msg.key.fromMe) return;

    // FIX PERF: Object.keys computado uma única vez
    const _msgKeys = Object.keys(m);
    const _msgKeysLen = _msgKeys.length;
    if (m.reactionMessage && _msgKeysLen === 1) return;
    if (m.messageContextInfo && _msgKeysLen === 1) return;

    if (_msgKeysLen === 1) {
      const k = _msgKeys[0];
      if (k === "senderKeyDistributionMessage" || k === "protocolMessage") return;
    }

    // ── Criar contexto
    let ctx;
    try {
      ctx = await criarContexto(upsert, conn);
    } catch (e) {
      logger.error(`[CONTEXTO] Falha ao criar contexto: ${e?.message || e}`);
      return;
    }
    if (!ctx) return;

    // Verificação de WhatsApp pelo site: a Rayssa apenas recebe o token.
    // Não responde nada no privado. O site confirma o vínculo automaticamente.
    try {
      if (!ctx.eGrupo) {
        const textoVerificacao = String(ctx.texto || '').trim().toUpperCase();
        const achou = textoVerificacao.match(/(?:^|\s)(RAY-[A-F0-9]{10})(?:\s|$)/);
        if (achou) {
          const phone = String(ctx.autorNumber || '').replace(/\D/g, '');
          if (phone.length >= 10 && enviarEventoSite('whatsapp.verify.token', { token: achou[1], phone })) {
            logger.info(`[VERIFY] Token recebido de ${phone}`);
          }
          return;
        }
      }
    } catch (e) { logger.warn(`[VERIFY] ${e?.message || e}`); }

    // TEMP-PERF: captura dados pro log final
    _perfTipo = ctx.tipoMsg || "?";

    // ── Log geral do grupo pra IA (contexto compartilhado) ──
    // Guarda TODA mensagem de texto do grupo (não só as direcionadas à
    // Rayssa), pra ela "ouvir" a conversa geral: se o André falar de algo
    // e a Monica perguntar depois, ela já sabe — não fica isolada por
    // quem perguntou. Roda cedo, antes de qualquer filtro poder cortar
    // o fluxo, e nunca bloqueia o pipeline (best-effort).
    try {
      if (ctx.eGrupo && ctx.texto && ctx.texto.trim()) {
        addMensagemGrupo(ctx.jid, ctx.autorNumber, ctx.autorNome, ctx.texto.trim());
      }
    } catch (e) {
      logger.warn(`[IA_MEM_GRUPO] ${e?.message || e}`);
    }


    // ── Anti-Status — ANTES de tudo (status chegam com tipo externo especial)
    // Precisa rodar antes da IA, sessões e filtros normais
    try { if (await checkAntiStatusMencao(ctx)) return; }
    catch (e) { logger.warn(`[ANTISTATUSMENCAO] ${e?.message || e}`); }

    try { if (await checkAntiStatus(ctx)) return; }
    catch (e) { logger.warn(`[ANTISTATUS] ${e?.message || e}`); }

    try { await checkMensagemInvisivel(ctx); }
    catch (e) { logger.warn(`[ANTIINVISIVEL] ${e?.message || e}`); }

    // ── Auto visualizar
    try {
      if (getConfig("auto_visualizar", "off") === "on")
        await conn.readMessages([msg.key]).catch(() => {});
    } catch (e) {
      logger.warn(`[LEITURA] ${e?.message || e}`);
    }

    // ── Sessão de transferência de saldo (2 passos) ── ANTES das sessões numéricas
    try {
      const tratouTransf = await getTransferMod()?.interceptarTransferencia?.(ctx);
      if (tratouTransf) return;
    } catch (e) {
      logger.error(`[TRANSF] Erro ao interceptar transferência: ${e?.message || e}`);
    }

    // ── Sessões numéricas iOS (ANTES da IA e dos comandos)
    try {
      const tratouSessao = await interceptarSessoes(ctx);
      if (tratouSessao) {
        logger.info(`[SESSAO] Resposta numérica interceptada de ${ctx.autorNumber}`);
        return;
      }
    } catch (e) {
      logger.error(`[SESSAO] Erro ao interceptar sessão: ${e?.message || e}`);
    }

    // ── Agenda GP — sessão de configuração de agendamento
    try {
      const agendaInt = getAgendaGpInterceptor();
      if (agendaInt) {
        const tratouAgenda = await agendaInt(ctx);
        if (tratouAgenda) {
          logger.info(`[AGENDAGP] Sessão interceptada de ${ctx.autorNumber}`);
          return;
        }
      }
    } catch (e) {
      logger.error(`[AGENDAGP] Erro ao interceptar sessão: ${e?.message || e}`);
    }

    // ── RPG interativo (single_select de loja/oficina/banco)
    try {
      const tratouRpgInterativo = await interceptarRpgInterativo(ctx);
      if (tratouRpgInterativo) {
        logger.info(`[RPG_INTERACTIVE] Clique interceptado de ${ctx.autorNumber}`);
        return;
      }
    } catch (e) {
      logger.error(`[RPG_INTERACTIVE] Erro: ${e?.message || e}`);
    }

    // ── Play / Play2 / Play3 interceptar (ANTES da IA)
    try {
      const playcmd = getPlayCmd();
      if (playcmd?.interceptarEscolha?.(ctx)) {
        logger.info(`[PLAY] Resposta interceptada de ${ctx.autorNumber}`);
        return;
      }

      const play2cmd = getPlay2Cmd();
      if (play2cmd?.interceptarEscolha?.(ctx)) {
        logger.info(`[PLAY2] Resposta interceptada de ${ctx.autorNumber}`);
        return;
      }

      const play3cmd = getPlay3Cmd();
      if (play3cmd?.interceptarEscolha?.(ctx)) {
        logger.info(`[PLAY3] Resposta interceptada de ${ctx.autorNumber}`);
        return;
      }
    } catch (e) {
      logger.error(`[PLAY] Erro ao interceptar escolha: ${e?.message || e}`);
    }

    // ── Copa — interceptar respostas de lista interativa
    try {
      const copacmd = getCopaCmd();
      if (copacmd?.interceptarEscolha?.(ctx)) {
        logger.info(`[COPA] Resposta de lista interceptada de ${ctx.autorNumber}`);
        return;
      }
    } catch (e) {
      logger.error(`[COPA] Erro ao interceptar escolha: ${e?.message || e}`);
    }

    // ── Pack2 — interceptar escolha da lista de sticker packs
    try {
      const pack2cmd = getPack2Cmd();
      if (pack2cmd?.interceptarEscolha?.(ctx)) {
        logger.info(`[PACK2] Escolha de pack interceptada de ${ctx.autorNumber}`);
        return;
      }
    } catch (e) {
      logger.error(`[PACK2] Erro ao interceptar escolha: ${e?.message || e}`);
    }

    // ── Pack3 — interceptar escolha da lista de sticker packs (Combot)
    try {
      const pack3cmd = getPack3Cmd();
      if (pack3cmd?.interceptarEscolha?.(ctx)) {
        logger.info(`[PACK3] Escolha de pack interceptada de ${ctx.autorNumber}`);
        return;
      }
    } catch (e) {
      logger.error(`[PACK3] Erro ao interceptar escolha: ${e?.message || e}`);
    }

    // ── Jogos: jogadas sem prefixo (Wordle, Mastermind, Velha, Ligue4, CM, Simon)
    try {
      const tratouJogo = await interceptarJogadas(ctx);
      if (tratouJogo) return;
    } catch (e) {
      logger.error(`[JOGOS] Erro ao interceptar jogada: ${e?.message || e}`);
    }

    // ── FIGBAN — figurinha de banimento (admin marca msg c/ fig cadastrada)
    try {
      const tratouFigban = await tentarAcionarFigban(ctx);
      if (tratouFigban) return;
    } catch (e) {
      logger.error(`[FIGBAN] ${e?.message || e}`);
    }

    // ── Atalho sem prefixo: enviar só "t" citando uma figurinha = !take
    try {
      const textoT = String(ctx.texto || "").trim().toLowerCase();
      if (textoT === "t" && ctx.temCitacao && ctx.quotedMsg?.stickerMessage) {
        ctx.args = [];
        await __executarTakeShortcut(ctx);
        return;
      }
    } catch (e) {
      logger.error(`[TAKE-ATALHO] ${e?.message || e}`);
    }

    // ── DIAG MSG OCULTA (dono): frase-gatilho citando uma msg.
    //    Encaminha diagnóstico pro grupo de testes. NÃO responde no origem.
    //    Só funciona dentro de GRUPO (a própria função já filtra ctx.eGrupo);
    //    no PV do dono o gatilho é ignorado.
    try {
      const tratouDiag = await tratarDiagMsgOculta(ctx);
      if (tratouDiag) return;
    } catch (e) {
      logger.error(`[DIAG_MSG_OCULTA] ${e?.message || e}`);
    }

    // ── PV: ignorar completamente (sem resposta, sem processamento)
    if (!ctx.eGrupo && !ctx.eCanal) return;


    // ── Inteligência
    try {
      const r = await runIntel(ctx);
      if (r?.stop) {
        logger.info(`[INTEL] Pipeline bloqueou msg de ${ctx.autorNumber}`);
        return;
      }
    } catch (e) {
      logger.error(`[INTEL] ${e?.message || e}`);
    }

    // ── Pipeline de filtros

    try { if (await checkMutePessoa(ctx)) return; }
    catch (e) { logger.warn(`[MUTE] ${e?.message || e}`); }

    try { if (await checkAntiFake(ctx)) return; }
    catch (e) { logger.warn(`[ANTIFAKE] ${e?.message || e}`); }

    try { if (await checkAntiAll(ctx)) return; }
    catch (e) { logger.warn(`[ANTIALL] ${e?.message || e}`); }

    try { if (await checkAntiPalavrao(ctx)) return; }
    catch (e) { logger.warn(`[ANTIPALAVRAO] ${e?.message || e}`); }

    try { if (await checkAntilinkGp(ctx)) return; }
    catch (e) { logger.warn(`[ANTILINKGP] ${e?.message || e}`); }

    try { if (await checkAntilink(ctx)) return; }
    catch (e) { logger.warn(`[ANTILINK] ${e?.message || e}`); }

    try { if (await checkAntiMidia(ctx)) return; }
    catch (e) { logger.warn(`[ANTIMIDIA] ${e?.message || e}`); }

    try { if (await checkAntiFlood(ctx)) return; }
    catch (e) { logger.warn(`[ANTIFLOOD] ${e?.message || e}`); }

    try { await checkAutoFig(ctx); }
    catch (e) { logger.warn(`[AUTOFIG] ${e?.message || e}`); }

    try { await checkAutoTranscricao(ctx); }
    catch (e) { logger.warn(`[AUTOTRANSCRICAO] ${e?.message || e}`); }

    try { await checkAutoTtk(ctx); }
    catch (e) { logger.warn(`[AUTOTTK] ${e?.message || e}`); }

    try { await checkAutoInsta(ctx); }
    catch (e) { logger.warn(`[AUTOINSTA] ${e?.message || e}`); }

    try { if (await checkAutoAudio(ctx)) return; }
    catch (e) { logger.warn(`[AUTOAUDIO] ${e?.message || e}`); }

    try { await checkAfk(ctx); }
    catch (e) { logger.warn(`[AFK] ${e?.message || e}`); }

    try {
      const tratouMencaoIA = await responderMencaoBot(ctx);
      if (tratouMencaoIA) return;
    } catch (e) {
      logger.error(`[IA_CHAT] Erro ao tratar menção: ${e?.message || e}`);
    }

    // ── Dev tools (dono)
    if (ctx.eDono && ctx.texto) {
      const t = ctx.texto.trim();
      if (t.startsWith("(>")) {
        const codigo = t.slice(2).trim();
        if (codigo) return getEvalMod()?.rodarExecDireto?.(ctx, codigo);
        return;
      }
      if (t.startsWith(">") && !t.startsWith(">>")) {
        const codigo = t.slice(1).trim();
        if (codigo) return getEvalMod()?.rodarEvalDireto?.(ctx, codigo);
        return;
      }
      if (t.startsWith("$")) {
        const cmd = t.slice(1).trim();
        if (cmd) return getEvalMod()?.rodarShellDireto?.(ctx, cmd);
        return;
      }
    }

    // ── Daily RPG automático (primeira mensagem do dia em grupo com RPG)
    if (ctx.eGrupo) {
      try {
        const dailyResult = await checkDailyBonus(ctx);
        if (dailyResult) {
          await ctx.replyMention(dailyResult.text, dailyResult.mentions).catch(() => {});
        }
      } catch (e) {
        // silencioso — nunca interromper o fluxo
      }
    }

    // ── Executar comando
    try {
      _perfCmd = ctx.comandoNome || "-"; // TEMP-PERF
      await executarComando(ctx);
    } catch (e) {
      logger.error(`[CMD:${ctx.comandoNome || "?"}] ${e?.message || e}`);
      logger.error(e?.stack || "");
    }

  } catch (err) {
    logger.error(`[BOT] Erro crítico no handler: ${err?.message || err}`);
    logger.error(err?.stack || "");
  } finally {
    // TEMP-PERF: log de latência total — remover depois de medir
    const _perfMs = Number(process.hrtime.bigint() - _perfT0) / 1e6;
    if (_perfMs > 300) {
      console.log(`[PERF] TOTAL: ${_perfMs.toFixed(0)}ms | tipo=${_perfTipo} | cmd=${_perfCmd}`);
    }
  }
}

export { handleMessage, handleGroupParticipantsUpdate, handleGroupJoinRequest, handleCall };
