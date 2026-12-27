// Palavras PT-BR organizadas por tamanho (4..7) + dica.
const RAW = [
  ["bolo",    "doce de aniversário"],
  ["faca",    "objeto de cozinha"],
  ["gato",    "animal de estimação"],
  ["mesa",    "móvel da sala"],
  ["pato",    "ave aquática"],
  ["rosa",    "flor vermelha"],
  ["vela",    "ilumina sem energia"],
  ["sapo",    "anfíbio verde"],
  ["lobo",    "animal selvagem"],
  ["sopa",    "comida quente"],

  ["amigo",   "pessoa querida"],
  ["banho",   "para se limpar"],
  ["carro",   "veículo de 4 rodas"],
  ["dente",   "fica na boca"],
  ["festa",   "celebração"],
  ["gente",   "pessoas em geral"],
  ["livro",   "feito de páginas"],
  ["nuvem",   "está no céu"],
  ["praia",   "areia e mar"],
  ["tempo",   "passa sem parar"],
  ["fruta",   "alimento natural"],

  ["amigos",  "grupo de pessoas queridas"],
  ["brasil",  "país da copa"],
  ["coelho",  "pula e tem orelha grande"],
  ["doente",  "quem está mal de saúde"],
  ["escola",  "lugar de estudar"],
  ["livros",  "vários para ler"],
  ["mulher",  "pessoa do sexo feminino"],
  ["sabado",  "fim de semana"],
  ["camisa",  "peça de roupa"],
  ["futebol", "esporte com bola"],

  ["abacate", "fruta verde"],
  ["amizade", "laço entre amigos"],
  ["caderno", "para escrever"],
  ["cebolas", "tempero forte"],
  ["escolas", "várias salas de aula"],
  ["familia", "pessoas próximas"],
  ["maquina", "objeto mecânico"],
  ["sapatos", "calçados"],
  ["domingo", "fim de semana"],
  ["semente", "vira planta"],
];

export const PALAVRAS = { 4: [], 5: [], 6: [], 7: [] };
for (const par of RAW) {
  const t = par[0].length;
  if (PALAVRAS[t]) PALAVRAS[t].push(par);
}

export function sortearPalavra(tam) {
  const lista = (PALAVRAS[tam] && PALAVRAS[tam].length) ? PALAVRAS[tam] : PALAVRAS[5];
  return lista[Math.floor(Math.random() * lista.length)];
}
