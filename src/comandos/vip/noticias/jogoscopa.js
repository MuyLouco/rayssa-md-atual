// Comando mantido para informar que a integração externa está indisponível.
export default {
  nome: "jogoscopa",
  aliases: ["copadate","copadia","jogoscopadia","tabelacopa"],
  categoria: "vip",
  desc: "Temporariamente indisponível",
  executar: async ctx => ctx.reply("⚠️ Este comando está temporariamente indisponível enquanto trocamos a integração externa.")
};
