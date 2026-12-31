import { wrapReply } from "../../nucleo/ui_visual.js";
import { getCallPlayerSnapshot, controlCallPlayer, stopGroupCallMusic } from "../../sistemas/call_music.js";
const stamp=ms=>{const s=Math.max(0,Math.floor(ms/1000));return `${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`};
const status={waiting_peer:"Aguardando participante",playing:"Tocando",paused:"Pausada",stopping:"Encerrando",error:"Falha no transporte"};
const show=(s,prefix)=>{
  const part=s.durationMs?Math.min(10,Math.floor(s.positionMs/s.durationMs*10)):0;
  return ["🎧 *PLAYER DA CALL*",`🎵 ${s.title}`,`Conexão: ${status[s.status]||"Indisponível"}`,`${"━".repeat(part)}${"─".repeat(10-part)} ${stamp(s.positionMs)} / ${stamp(s.durationMs)}`,"",
    `⏸️ ${prefix}playercall pausar`,`▶️ ${prefix}playercall retomar`,`⏪ ${prefix}playercall voltar`,`⏩ ${prefix}playercall avancar`,`⏹️ ${prefix}playercall parar`,"Painel sincronizado: https://rayssamd.shop/painel#call-player"].join("\n");
};
export default {
  nome:"playercall",aliases:["callplayer"],soGrupo:true,soDono:true,
  desc:"Exibe e controla a reprodução da call: pausa, retomada, +/-10 segundos e encerramento.",
  async executar(ctx){
    if(!ctx.eDono)return ctx.reply(wrapReply("Este player é exclusivo do dono."));
    const action=String(ctx.args?.[0]||"status").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
    const current=getCallPlayerSnapshot(ctx.conn,ctx.jid);
    if(!current)return ctx.reply(wrapReply(`Nenhuma call de áudio ativa. Responda a um áudio autorizado com ${ctx.prefixo}playcall.`));
    try{
      if(["parar","stop"].includes(action)){
        if(!await stopGroupCallMusic(ctx.conn,ctx.jid,current.callId))throw new Error("A call mudou. Consulte o player.");
        return ctx.reply(wrapReply("⏹️ Call encerrada."));
      }
      let next=current;
      if(["pausar","pause"].includes(action))next=controlCallPlayer(ctx.conn,ctx.jid,current.callId,"pause");
      else if(["retomar","resume","continuar"].includes(action))next=controlCallPlayer(ctx.conn,ctx.jid,current.callId,"resume");
      else if(["voltar","avancar"].includes(action))next=controlCallPlayer(ctx.conn,ctx.jid,current.callId,"skip",action==="voltar"?-10:10);
      else if(!["status","info"].includes(action))throw new Error("Use status, pausar, retomar, voltar, avancar ou parar.");
      return ctx.reply(wrapReply(show(next,ctx.prefixo)));
    }catch(e){return ctx.reply(wrapReply(`Não foi possível: ${String(e?.message||e).slice(0,200)}`))}
  }
};
