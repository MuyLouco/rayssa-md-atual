// Comando mantido para informar que a integração externa está indisponível.
export default {
  nome: "restart",
  aliases: ["reiniciar","reboot","reiniciarpainel","rpainel"],
  categoria: "dono",
  desc: "Temporariamente indisponível",
  executar: async ctx => ctx.reply("⚠️ Reinicie o servidor pelo painel da hospedagem.")
};
