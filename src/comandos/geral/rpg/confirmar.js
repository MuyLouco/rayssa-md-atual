import { ensureRpgPlayer, blockIfFrozen } from "../../../rpg/utils/guard.js";
import { confirmPending } from "../../../rpg/services/workshopService.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";
export default {
  nome:"confirmar", aliases:[], soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx); if(!p)return; if(await blockIfFrozen(ctx,p))return;
    const r=await confirmPending(p,{groupId:ctx.jid});
    if(!r.ok){
      if(r.reason==="gold")return ctx.reply(`🔧 OFICINA\n\nVocê precisa de ${formatRayGold(r.cost)} para concluir.`);
      return ctx.reply("🔧 OFICINA\n\nVocê não tem nenhuma confirmação pendente ou ela já expirou.");
    }
    if(r.kind==="repair")return ctx.reply(`🔧 REPARO CONCLUÍDO\n\n${r.name || "Equipamento"} foi reparado.\n💰 Custo: ${formatRayGold(r.cost)}`);
    if(r.kind==="sell")return ctx.reply(`💰 EQUIPAMENTO VENDIDO\n\n${r.name || "Equipamento"} foi removido da mochila.\nVocê recebeu ${formatRayGold(r.value)}.`);
  }
};