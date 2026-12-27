import zlib from "node:zlib";
import { downloadContentFromMessage } from "../lib/baileys.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — sistemas/juntarpack_core.js                \\
//   Extrai as figurinhas de dentro de uma mensagem de       \\
//   "pack nativo" (aquela enviada com cover+stickers[] via   \\
//   @systemzero/baileys) que foi citada/respondida no chat.  \\
//                                                             \\
//   🩷 DESCOBERTA (olhando o debug real que a API devolveu):    \\
//   os itens de "stickers" de um pack nativo SÓ têm metadados   \\
//   (fileName, isAnimated, emojis, mimetype, accessibilityLabel, \\
//   isLottie) — NÃO trazem a mídia embutida neles. A mídia de     \\
//   verdade é UM ÚNICO arquivo (zip) encriptado, anexado no nível   \\
//   do PRÓPRIO stickerPackMessage, e cada item aponta pro seu        \\
//   "fileName" dentro desse zip. Por isso a versão antiga (que        \\
//   tentava baixar cada item individualmente) sempre falhava.          \\
//                                                                        \\
//   Este arquivo agora tenta, NESTA ORDEM:                                \\
//     1) Baixar o zip único do pack (nível do stickerPackMessage) e         \\
//        casar cada "fileName" com o arquivo dentro do zip.                  \\
//     2) (fallback) formato antigo: mídia embutida em cada item.              \\
//   Se as duas falharem, o erro devolvido já vem com as chaves reais           \\
//   encontradas tanto no item quanto no pack, pra dar pra ajustar                \\
//   rapidinho sem precisar adivinhar de novo.                                     \\
// ════════════════════════════════════════════════════════ \\

// Acha a chave do pack de figurinhas dentro da mensagem citada
// (ex: "stickerPackMessage", "stickerPackMessageV2" etc.)
function _acharChavePack(quotedMsg) {
  if (!quotedMsg || typeof quotedMsg !== "object") return null;
  return Object.keys(quotedMsg).find((k) => /sticker.*pack/i.test(k)) || null;
}

// Acha, dentro do objeto do pack, o array que contém as figurinhas
// (ex: "stickers"), procurando o primeiro array de objetos.
function _acharArrayFiguras(obj) {
  if (!obj || typeof obj !== "object") return null;
  for (const [k, v] of Object.entries(obj)) {
    if (Array.isArray(v) && v.length && typeof v[0] === "object") return { chave: k, arr: v };
  }
  return null;
}

// ── Leitor de ZIP mínimo, sem dependências externas ────────────────
// Suporta os dois métodos de compressão usados em ~100% dos zips reais:
// 0 (stored/sem compressão) e 8 (deflate). É o suficiente pra ler o
// arquivo que o WhatsApp gera pros packs nativos.
function _lerZip(buf) {
  if (!buf || buf.length < 22) return null;

  const EOCD_SIG = 0x06054b50;
  let eocdOffset = -1;
  const inicioBusca = Math.max(0, buf.length - 22 - 65535); // 22 = EOCD fixo, 65535 = comentário máx
  for (let i = buf.length - 22; i >= inicioBusca; i--) {
    if (buf.readUInt32LE(i) === EOCD_SIG) { eocdOffset = i; break; }
  }
  if (eocdOffset === -1) return null;

  const totalEntradas = buf.readUInt16LE(eocdOffset + 10);
  const offsetCentral  = buf.readUInt32LE(eocdOffset + 16);

  const CENTRAL_SIG = 0x02014b50;
  const LOCAL_SIG   = 0x04034b50;

  const arquivos = [];
  let ptr = offsetCentral;

  for (let i = 0; i < totalEntradas; i++) {
    if (ptr + 46 > buf.length || buf.readUInt32LE(ptr) !== CENTRAL_SIG) break;

    const metodo       = buf.readUInt16LE(ptr + 10);
    const tamComprimido = buf.readUInt32LE(ptr + 20);
    const tamNome       = buf.readUInt16LE(ptr + 28);
    const tamExtra      = buf.readUInt16LE(ptr + 30);
    const tamComentario = buf.readUInt16LE(ptr + 32);
    const offsetLocal   = buf.readUInt32LE(ptr + 42);
    const nome          = buf.toString("utf8", ptr + 46, ptr + 46 + tamNome);

    if (offsetLocal + 30 <= buf.length && buf.readUInt32LE(offsetLocal) === LOCAL_SIG) {
      const nomeLocalLen  = buf.readUInt16LE(offsetLocal + 26);
      const extraLocalLen = buf.readUInt16LE(offsetLocal + 28);
      const inicioDados   = offsetLocal + 30 + nomeLocalLen + extraLocalLen;
      const dadosBrutos   = buf.subarray(inicioDados, inicioDados + tamComprimido);

      let dados = null;
      try {
        if (metodo === 0)      dados = Buffer.from(dadosBrutos);
        else if (metodo === 8) dados = zlib.inflateRawSync(dadosBrutos);
      } catch { dados = null; }

      if (dados) arquivos.push({ nome, dados });
    }

    ptr += 46 + tamNome + tamExtra + tamComentario;
  }

  return arquivos.length ? arquivos : null;
}

function _pareceZip(buf) {
  if (!buf || buf.length < 4) return false;
  const sig = buf.readUInt32LE(0);
  return sig === 0x04034b50 || sig === 0x06054b50 || sig === 0x08074b50;
}

// ── Baixa o BLOB único do pack (anexado no nível do stickerPackMessage) ──
// O "tipo" passado pro downloadContentFromMessage influencia a derivação
// da chave de descriptografia — como não temos documentação de qual esse
// fork usa pra pack nativo, testamos os candidatos mais prováveis, na
// ordem, e ficamos com o primeiro que resultar num ZIP de verdade
// (confirmado pelos magic bytes "PK").
async function _baixarBlobDoPack(packObj) {
  const tiposCandidatos = ["sticker-pack", "sticker", "document", "image"];

  for (const tipo of tiposCandidatos) {
    try {
      const stream = await downloadContentFromMessage(packObj, tipo);
      const chunks = [];
      for await (const c of stream) chunks.push(c);
      const buf = Buffer.concat(chunks);
      if (_pareceZip(buf)) return buf;
    } catch { /* tenta o próximo tipo */ }
  }
  return null;
}

// ── Formato antigo (fallback): mídia embutida em cada item individual ──
async function _baixarItemComoBuffer(item) {
  const candidatos = [item?.data, item?.sticker, item?.media, item?.stickerMessage, item];

  for (const candidato of candidatos) {
    if (!candidato || typeof candidato !== "object") continue;
    for (const tipo of ["sticker", "image"]) {
      try {
        const stream = await downloadContentFromMessage(candidato, tipo);
        const chunks = [];
        for await (const c of stream) chunks.push(c);
        const buf = Buffer.concat(chunks);
        if (buf?.length) return buf;
      } catch { /* tenta o próximo formato */ }
    }
  }
  return null;
}

// Extrai { nome, publisher, description, buffers, total, baixados }
// de uma mensagem citada que deveria ser um pack nativo.
// Lança Error com mensagem detalhada (debug) se não conseguir.
async function extrairPackDaMensagem(quotedMsg) {
  if (!quotedMsg) throw new Error("Nenhuma mensagem citada foi encontrada.");

  const chavePack = _acharChavePack(quotedMsg);
  if (!chavePack) {
    const chaves = Object.keys(quotedMsg).join(", ") || "(nenhuma)";
    throw new Error(
      `A mensagem citada não parece ser um pack de figurinhas nativo. ` +
      `Chaves encontradas na mensagem: ${chaves}`
    );
  }

  const packObj = quotedMsg[chavePack] || {};
  const nome        = packObj.name || packObj.packName || packObj.title || "Pack";
  const publisher   = packObj.publisher || packObj.author || "Rayssa MD";
  const description = packObj.description || "";

  const achado = _acharArrayFiguras(packObj);
  if (!achado) {
    const chavesInternas = Object.keys(packObj).join(", ") || "(nenhuma)";
    throw new Error(
      `Encontrei o pack ("${chavePack}") mas não achei a lista de figurinhas ` +
      `dentro dele. Chaves internas: ${chavesInternas}`
    );
  }

  const { chave: chaveArr, arr: itensFig } = achado;

  // ── Tentativa 1: zip único no nível do pack (formato nativo atual) ──
  let buffers = [];
  let tentouZip = false;
  let zipAchouArquivos = false;
  try {
    const zipBuf = await _baixarBlobDoPack(packObj);
    if (zipBuf) {
      tentouZip = true;
      const arquivos = _lerZip(zipBuf);
      if (arquivos?.length) {
        zipAchouArquivos = true;
        for (const item of itensFig) {
          const alvoNome = item?.fileName;
          const alvo =
            arquivos.find((a) => a.nome === alvoNome) ||
            arquivos.find((a) => a.nome?.endsWith(`/${alvoNome}`)) ||
            arquivos.find((a) => a.nome?.split("/").pop() === alvoNome);
          if (alvo) buffers.push(alvo.dados);
        }
      }
    }
  } catch { /* segue pra próxima tentativa */ }

  // ── Tentativa 2 (fallback): formato antigo, mídia embutida no item ──
  if (!buffers.length) {
    for (let i = 0; i < itensFig.length; i++) {
      const buf = await _baixarItemComoBuffer(itensFig[i]);
      if (buf) buffers.push(buf);
    }
  }

  if (!buffers.length) {
    const chavesItem = Object.keys(itensFig[0] || {}).join(", ") || "(nenhuma)";
    const chavesPack = Object.keys(packObj).filter((k) => k !== chaveArr).join(", ") || "(nenhuma)";
    let motivoZip;
    if (!tentouZip)              motivoZip = "não consegui baixar/descriptografar nenhum arquivo do pack (testei os tipos sticker-pack/sticker/document/image)";
    else if (!zipAchouArquivos)  motivoZip = "baixei um arquivo, mas ele não é um zip válido (o tipo usado na descriptografia provavelmente está errado)";
    else                          motivoZip = "abri o zip do pack, mas nenhum \"fileName\" dos itens bateu com os arquivos de dentro dele";

    throw new Error(
      `Achei o pack "${nome}" com ${itensFig.length} item(ns) em "${chaveArr}", ` +
      `mas não consegui baixar nenhuma figura (${motivoZip}). ` +
      `Chaves de um item: ${chavesItem}. ` +
      `Chaves no nível do pack (pra achar o campo de mídia certo): ${chavesPack}.`
    );
  }

  return {
    nome, publisher, description,
    buffers,
    total:    itensFig.length,
    baixados: buffers.length,
  };
}

export { extrairPackDaMensagem };
