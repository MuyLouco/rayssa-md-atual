import { modoTexto } from "../../ajudantes/sessao_escolha.js";
import { enviarBottomSheet } from "../../ajudantes/botoes.js";

export default {
  nome: "listamenus",
  aliases: ["menulista", "todosmenus"],
  executar: async (ctx) => {
    const p = ctx.prefixo;
    const rows = [
      { title: "𓆩🩷𓆪 MENU GERAL", id: `${p}menugeral` },
      { title: "𓆩🎭𓆪 MENU BRINCADEIRAS", id: `${p}menubrincadeiras` },
      { title: "𓆩📥𓆪 MENU DOWNLOADS", id: `${p}menudownloads` },
    ];
    if (ctx.eAdminBot || ctx.eAdminGrupo || ctx.eDono)
      rows.push({ title: "𓆩🛡️𓆪 MENU ADM", id: `${p}menuadm` });
    rows.push(
      { title: "𓆩⚔️𓆪 MENU RPG", id: `${p}menurpg` },
      { title: "𓆩💎𓆪 MENU VIP", id: `${p}menuvip` },
    );
    if (ctx.eDono) rows.push({ title: "𓆩👑𓆪 MENU DONO", id: `${p}menudono` });

    if (modoTexto(ctx)) {
      return ctx.reply(rows.map(r => r.title + `  •  ${r.id}`).join("\n"));
    }
    return enviarBottomSheet(ctx, {
      body: "𓆩🩷𓆪 *RAYSSA MD*",
      listTitle: "Selecionar menu",
      sections: [{ title: "MENUS", rows }],
    });
  },
};
