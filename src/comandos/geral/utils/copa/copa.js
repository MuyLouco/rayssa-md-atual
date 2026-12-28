// Comando mantido para informar que a integração externa está indisponível.
export default {
  nome: "copa",
  aliases: ["mundial","worldcup"],
  categoria: "geral",
  desc: "Temporariamente indisponível",
  interceptarEscolha: () => false,
  executar: async ctx => ctx.reply("⚠️ Este comando está temporariamente indisponível enquanto trocamos a integração externa.")
};
