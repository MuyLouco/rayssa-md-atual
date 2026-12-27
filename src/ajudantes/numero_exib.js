
// ════════════════════════════════════════════════════════
//   RAYSSA MD — ajudantes/numero_exib.js
//
//   Padroniza como o bot mostra/marca números, @, IDs e
//   nomes de grupos em qualquer mensagem.
//
//   Use SEMPRE estas funções quando for exibir um
//   número/cliente/usuário/grupo. Nunca chame
//   `.replace(/\D/g, '')` direto em JID, pois para JIDs
//   @lid isso devolve um número FALSO (que vira um
//   wa.me/<lixo>).
// ════════════════════════════════════════════════════════

const LID_NET  = "@lid";
const SNET     = "@s.whatsapp.net";

// Telefones reais do WhatsApp tem entre 8 e 15 dígitos.
function _ehTelefoneReal(num) {
  const s = String(num || "").replace(/\D/g, "");
  return s.length >= 8 && s.length <= 15;
}

/**
 * Devolve só os dígitos de um JID/número quando ele é um
 * telefone real (@s.whatsapp.net ou número puro).
 * Se for @lid, devolve string vazia — pois o LID NÃO é
 * um telefone discável.
 */
function numeroReal(valor) {
  if (!valor) return "";
  const raw = String(valor).trim();
  if (raw.includes(LID_NET)) return "";   // @lid não é telefone
  const num = raw.split("@")[0].split(":")[0].replace(/\D/g, "");
  return _ehTelefoneReal(num) ? num : "";
}

/**
 * Devolve o JID completo (@s.whatsapp.net) para uso em
 * `mentions:` do Baileys.
 *   - se já é @lid ou @s.whatsapp.net → mantém.
 *   - se é um telefone puro          → vira @s.whatsapp.net
 *   - se não dá pra resolver         → string vazia.
 */
function paraMencao(valor) {
  if (!valor) return "";
  const raw = String(valor).trim();
  if (raw.endsWith(LID_NET)) return raw;
  if (raw.endsWith(SNET))    return raw;
  const num = raw.split("@")[0].split(":")[0].replace(/\D/g, "");
  if (!_ehTelefoneReal(num)) return "";
  return `${num}${SNET}`;
}

/**
 * Formata um cliente/usuário para exibição.
 * Retorna `{ linha, mention }`:
 *   - linha: string pronta pra colocar no texto
 *           (`wa.me/<num>` quando telefone, `ID interno`
 *            quando @lid, ou `_(dono)_` quando vazio).
 *   - mention: JID para `mentions:` (ou null).
 *
 * @param {string} valor JID, número ou @lid.
 * @param {object} [opts]
 * @param {string} [opts.vazio]  texto quando vazio.
 * @param {string} [opts.lid]    texto quando é @lid.
 * @param {boolean}[opts.marcar] se true e tiver mention, devolve `@num`.
 */
function formatarCliente(valor, opts = {}) {
  const { vazio = "_(dono)_", lid = "ID interno", marcar = false } = opts;
  if (!valor) return { linha: vazio, mention: null };
  const raw = String(valor).trim();
  if (raw.includes(LID_NET)) return { linha: lid, mention: raw };
  const num = numeroReal(raw);
  if (!num) return { linha: lid, mention: null };
  const mention = `${num}${SNET}`;
  const linha = marcar ? `@${num}` : `wa.me/${num}`;
  return { linha, mention };
}

/**
 * Nome amigável de um grupo. Quando o nome verdadeiro
 * está vazio/`undefined`, usa um sufixo curto do JID em
 * vez de mostrar o JID inteiro.
 */
function nomeDoGrupo(jid, nome) {
  if (nome && String(nome).trim()) return String(nome).trim();
  const id = String(jid || "").split("@")[0];
  if (!id) return "Grupo";
  return `Grupo ${id.slice(-6)}`;
}

/**
 * Atalho: faz strip seguro de `.replace(/\D/g,'')` em JID.
 * Se for @lid devolve "" pra evitar mostrar número falso.
 */
function digitosSeguro(valor) {
  return numeroReal(valor);
}

export { numeroReal, paraMencao, formatarCliente, nomeDoGrupo, digitosSeguro };
