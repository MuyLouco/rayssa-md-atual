import { buildActivityCommand } from "../../../rpg/utils/activityCommand.js";

const EXPLORE_PHRASES = {
  common: [
    "andou pela City, achou uma carteira caída e GANHOU {gold}.",
    "passou por uma praça meio vazia e encontrou um trocado. GANHOU {gold}.",
    "vasculhou um beco tranquilo e voltou com {gold} no bolso. GANHOU.",
    "deu uma volta no centro e achou uma oportunidade pequena. GANHOU {gold}.",
  ],
  good: [
    "entrou num mercadinho antigo, ajudou o dono e GANHOU {gold}.",
    "achou uma encomenda perdida, entregou no lugar certo e GANHOU {gold}.",
    "explorou a feira da City e voltou com um negócio bom. GANHOU {gold}.",
    "seguiu uma pista estranha e encontrou um pacote valioso. GANHOU {gold}.",
  ],
  rare: [
    "achou uma sala esquecida nos fundos da estação. GANHOU {gold}.",
    "encontrou um cofre velho aberto por sorte e GANHOU {gold}.",
    "foi longe demais e a City recompensou a coragem. GANHOU {gold}.",
    "descobriu um esconderijo raro perto do túnel antigo. GANHOU {gold}.",
  ],
  legendary: [
    "RARAMENTE ACONTECE: encontrou um mapa premiado da RAY CITY e GANHOU {gold}.",
    "A CITY PAROU PRA VER: abriu uma mala esquecida e GANHOU {gold}.",
    "SORTE ABSURDA: achou uma relíquia urbana e GANHOU {gold}.",
  ],
  loss: [
    "foi curioso demais, caiu num golpe de rua e PERDEU {gold}.",
    "entrou no lugar errado, saiu correndo e PERDEU {gold}.",
    "tentou bancar o esperto numa viela e PERDEU {gold}.",
    "achou que era lucro fácil, mas era cilada. PERDEU {gold}.",
  ],
};

export default {
  nome: "explorar",
  aliases: ["explore", "exp"],
  soGrupo: true,
  executar: buildActivityCommand("explore", EXPLORE_PHRASES, {
    emoji: "🧭",
    title: "EXPLORAR",
    comando: "explorar",
  }),
};
