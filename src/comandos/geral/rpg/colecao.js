import { ensureRpgPlayer } from "../../../rpg/utils/guard.js";
import { collectionRows,reconcileCollection } from "../../../rpg/services/resourceService.js";
import { saveData } from "../../../rpg/services/persistenceService.js";

const map={mineracao:"mining","mineração":"mining",mining:"mining",pesca:"fishing",fishing:"fishing",lenha:"woodcutting",madeira:"woodcutting",woodcutting:"woodcutting"};
const labels={mining:"⛏️ MINERAÇÃO",fishing:"🎣 PESCA",woodcutting:"🪓 LENHA"};
const order=["mining","fishing","woodcutting"];

function renderGroup(rows,activity){
  const list=rows.filter(r=>r.activity===activity);
  const found=list.filter(r=>r.discovered).length;
  let out=`┣━━ ${labels[activity]} • ${found}/${list.length}\n┃\n`;
  list.forEach(r=>{
    out+=r.discovered
      ? `┣› ✅ ${r.name} • Encontrado ${r.found}x\n`
      : `┣› ❔ Não descoberto\n`;
  });
  return out;
}

export default {
  nome:"colecao",aliases:["coleção"],soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx);if(!p)return;
    const repaired=reconcileCollection(p);if(repaired)await saveData({critical:true});
    const activity=map[String(ctx.args?.[0]||"").toLowerCase()]||null;
    const rows=collectionRows(p,activity);
    const found=rows.filter(r=>r.discovered).length;
    let out=`╭━━━ 📖 𝗖𝗢𝗟𝗘𝗖̧𝗔̃𝗢 • ${found}/${rows.length}\n┃\n`;
    if(activity) out+=renderGroup(rows,activity);
    else {
      for(const a of order) out+=renderGroup(rows,a)+"┃\n";
    }
    out+=`┣› ⛏️ ${ctx.prefixo}colecao mineracao\n`;
    out+=`┣› 🎣 ${ctx.prefixo}colecao pesca\n`;
    out+=`┣› 🪓 ${ctx.prefixo}colecao lenha\n╰━━━`;
    return ctx.reply(out);
  }
};