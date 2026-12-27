import { ensureRpgPlayer } from "../../../rpg/utils/guard.js";
import { ensurePlayerTips,setTipsEnabled } from "../../../rpg/services/tipService.js";
export default {
  nome:"dicas",aliases:["dicarpg"],soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx);if(!p)return;
    const arg=String(ctx.args?.[0]||"").toLowerCase();
    if(["on","ativar","1"].includes(arg)){await setTipsEnabled(p,true);return ctx.reply("💡 DICAS\n\nSuas dicas da Ray City foram ativadas.");}
    if(["off","desativar","0"].includes(arg)){await setTipsEnabled(p,false);return ctx.reply("💡 DICAS\n\nSuas dicas individuais foram desativadas.");}
    const s=ensurePlayerTips(p);
    return ctx.reply(`💡 DICAS\n\nEstado: ${s.enabled?"✅ Ativadas":"❌ Desativadas"}\n\n${ctx.prefixo}dicas 1 | ${ctx.prefixo}dicas 0`);
  }
};