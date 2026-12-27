import { ensureRpgPlayer, blockIfFrozen } from "../../../rpg/utils/guard.js";
export default {
  nome:"oficina", aliases:["workshop"], soGrupo:true,
  executar: async(ctx)=>{
    const p=await ensureRpgPlayer(ctx); if(!p)return; if(await blockIfFrozen(ctx,p))return;
    return ctx.reply(
`╭━━━ 🔧 𝗢𝗙𝗜𝗖𝗜𝗡𝗔 𝗥𝗔𝗬 𝗖𝗜𝗧𝗬
┃
┣› 🔨 ${ctx.prefixo}reparar — reparar
┣› 🔧 ${ctx.prefixo}melhorar — melhorar
┣› 🧰 ${ctx.prefixo}manutencao — manutenção
┣› ♻️ ${ctx.prefixo}restaurar — restaurar desgaste
┣› 💰 ${ctx.prefixo}vender — vender equipamento
┣› 🎒 ${ctx.prefixo}ferramentas — seus equipamentos
╰━━━`);

  }
};