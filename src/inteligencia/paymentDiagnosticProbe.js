import { logger } from "../ferramentas/logger.js";

const SENSITIVE_KEY_RE = /(secret|token|auth|credential|keydata|identity|session|mediaKey|cipher|iv|hash|thumbnail|jpeg|base64|binary)/i;

function safeKeys(obj, limit=40){
  if(!obj || typeof obj!=="object") return [];
  return Object.keys(obj).filter(k=>!SENSITIVE_KEY_RE.test(k)).slice(0,limit);
}
function bool(v){ return Boolean(v); }

function buildUnknownMessageProbe(msg, classified){
  const top=msg?.message;
  const key=msg?.key||{};
  const topKeys=safeKeys(top);
  const rawType=classified?.rawType||null;

  const contextCandidates=[];
  for(const k of topKeys){
    const node=top?.[k];
    const ctx=node?.contextInfo;
    if(ctx && typeof ctx==="object"){
      contextCandidates.push({
        parent:k,
        keys:safeKeys(ctx,25),
        hasQuoted:bool(ctx.quotedMessage),
        hasParticipant:typeof ctx.participant==="string",
        hasStanzaId:typeof ctx.stanzaId==="string",
        isForwarded:bool(ctx.isForwarded),
        forwardingScore:Number.isFinite(ctx.forwardingScore)?ctx.forwardingScore:undefined,
      });
    }
  }

  return {
    rawType,
    tipo:classified?.tipo||"outro",
    topKeys,
    topKeyCount:top && typeof top==="object" ? Object.keys(top).length : 0,
    messageStubType:msg?.messageStubType!=null ? String(msg.messageStubType) : null,
    keyFlags:{
      fromMe:bool(key.fromMe),
      hasParticipant:typeof key.participant==="string",
      hasParticipantAlt:typeof key.participantAlt==="string",
      hasParticipantPn:typeof key.participantPn==="string",
      hasParticipantLid:typeof key.participantLid==="string",
      hasId:typeof key.id==="string",
    },
    wrappers:{
      ephemeral:bool(top?.ephemeralMessage),
      viewOnce:bool(top?.viewOnceMessage||top?.viewOnceMessageV2||top?.viewOnceMessageV2Extension),
      protocol:bool(top?.protocolMessage),
      senderKeyDistribution:bool(top?.senderKeyDistributionMessage),
      messageContextInfo:bool(top?.messageContextInfo),
      edited:bool(top?.editedMessage),
    },
    contextInfo:contextCandidates.slice(0,6),
  };
}

function logUnknownMessageProbe(ctx, classified){
  try{
    const probe=buildUnknownMessageProbe(ctx?.msg,classified);
    logger.warn?.(`[ANTI-PAYMENT][PROBE] grupo=${ctx?.jid||"?"} autor=${ctx?.autorNumber||"?"} estrutura=${JSON.stringify(probe)}`);
    return probe;
  }catch(e){
    logger.warn?.(`[ANTI-PAYMENT][PROBE] falha=${e?.message||e}`);
    return null;
  }
}

export { buildUnknownMessageProbe, logUnknownMessageProbe };
