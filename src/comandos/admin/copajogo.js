import { desativarGrupo } from "../../sistemas/copajogo.js";
export default {
 nome:"copajogo", aliases:["copagol","alertacopa"], categoria:"admin", apenasGrupo:true, apenasAdmin:true,
 desc:"Alerta de gol temporariamente indisponível",
 executar:async ctx=>{if (["off","desativar","desligar"].includes((ctx.args?.[0]||"").toLowerCase())) {desativarGrupo(ctx.jid);return ctx.reply("✅ Alertas desativados neste grupo.");} return ctx.reply("⚠️ Alertas de gol temporariamente indisponíveis enquanto trocamos a fonte de dados.");}
};
