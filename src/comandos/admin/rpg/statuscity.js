import rpg from "./rpg.js";

export default { ...rpg, nome: "statuscity", aliases: [], executar: (ctx) => rpg.executar({ ...ctx, args: ["status"] }) };
