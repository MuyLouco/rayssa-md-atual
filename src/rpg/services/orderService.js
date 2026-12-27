import { RAYCITY_RESOURCES } from "../config/gameplay.config.js";
import { removeResource } from "./resourceService.js";
import { addGold } from "./financeService.js";
import { saveData } from "./persistenceService.js";
import { currentDayKey } from "./playerService.js";

function ensureOrders(player){
  player.rayCity ||= {};
  const day=currentDayKey();
  if(player.rayCity.orders?.day!==day){
    const entries=Object.entries(RAYCITY_RESOURCES);
    const picked=[];
    const used=new Set();
    while(picked.length<3&&used.size<entries.length){
      const [key,d]=entries[Math.floor(Math.random()*entries.length)];
      if(used.has(key))continue;used.add(key);
      const qty=2+Math.floor(Math.random()*5);
      const reward=Math.floor(d.baseValue*qty*(1.18+Math.random()*.14));
      picked.push({key,qty,reward,done:false});
    }
    player.rayCity.orders={day,items:picked};
  }
  return player.rayCity.orders;
}
async function deliverOrder(player,index,{groupId}={}){
  const o=ensureOrders(player),item=o.items[index];
  if(!item)return {ok:false,reason:"notFound"};
  if(item.done)return {ok:false,reason:"done"};
  if(!removeResource(player,item.key,item.qty))return {ok:false,reason:"qty",qty:item.qty};
  await addGold(null,player,item.reward,{reason:"pedido_cidade",category:"orders",groupId,save:false});
  item.done=true;item.doneAt=Date.now();
  await saveData({critical:true});return {ok:true,item};
}
export {ensureOrders,deliverOrder};