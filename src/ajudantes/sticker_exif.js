
// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — ajudantes/sticker_exif.js                 \\
//   Reescreve metadados (pack/author) de uma figurinha WebP \\
//   sem reencodar — preserva qualidade, alfa e animação.    \\
//   v2: NÃO cria VP8X artificial em WebP animado (AWEBP).  \\
//   Isso evitava figurinha em branco no WhatsApp.           \\
// ════════════════════════════════════════════════════════ \\

function buildExifPayload({ pack = "", author = "", emojis = [] } = {}) {
  const json = JSON.stringify({
    "sticker-pack-id":        "com.rayssa.bot",
    "sticker-pack-name":      String(pack || ""),
    "sticker-pack-publisher": String(author || ""),
    emojis: Array.isArray(emojis) && emojis.length ? emojis : ["🩷"],
  });
  const header = Buffer.from([
    0x49, 0x49, 0x2A, 0x00,
    0x08, 0x00, 0x00, 0x00,
    0x01, 0x00,
    0x41, 0x57,
    0x07, 0x00,
    0x00, 0x00, 0x00, 0x00,
    0x16, 0x00, 0x00, 0x00,
  ]);
  const body = Buffer.from(json, "utf-8");
  header.writeUInt32LE(body.length, 14);
  return Buffer.concat([header, body]);
}

// Lê chunks RIFF do WebP.
function lerChunks(buf) {
  if (buf.slice(0, 4).toString() !== "RIFF" || buf.slice(8, 12).toString() !== "WEBP") {
    throw new Error("Arquivo WebP inválido (sem cabeçalho RIFF/WEBP).");
  }
  const chunks = [];
  let pos = 12;
  while (pos + 8 <= buf.length) {
    const fourcc = buf.slice(pos, pos + 4).toString("ascii");
    const size   = buf.readUInt32LE(pos + 4);
    if (pos + 8 + size > buf.length) break;
    const data = buf.slice(pos + 8, pos + 8 + size);
    chunks.push({ fourcc, data });
    pos += 8 + size + (size % 2);
  }
  return chunks;
}

function escreverWebp(chunks) {
  const partes = [Buffer.from("WEBP", "ascii")];
  for (const c of chunks) {
    const fourcc = Buffer.from((c.fourcc + "    ").slice(0, 4), "ascii");
    const size   = Buffer.alloc(4);
    size.writeUInt32LE(c.data.length, 0);
    partes.push(fourcc, size, c.data);
    if (c.data.length % 2) partes.push(Buffer.from([0]));
  }
  const corpo  = Buffer.concat(partes);
  const header = Buffer.alloc(8);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(corpo.length, 4);
  return Buffer.concat([header, corpo]);
}

/**
 * Detecta se o WebP é animado (tem chunk ANIM → AWEBP).
 * WebP animado já tem VP8X com dimensões corretas —
 * não podemos criar um VP8X artificial senão corrompemos o sticker.
 */
function isAnimatedWebP(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 16) return false;
  if (buf.slice(0, 4).toString() !== "RIFF") return false;
  if (buf.slice(8, 12).toString() !== "WEBP") return false;
  for (let i = 12; i < Math.min(buf.length - 8, 200); i++) {
    if (buf.slice(i, i + 4).toString() === "ANIM") return true;
  }
  return false;
}

/**
 * Aplica metadados (pack/author) numa figurinha WebP existente.
 * Para WebP animado (ANIM chunk): só adiciona EXIF no VP8X existente,
 * NUNCA cria VP8X artificial (causaria figurinha em branco).
 * Para WebP estático: comportamento original.
 */
function aplicarMetadados(webpBuffer, { pack = "🩷 Rayssa", author = "Rayssa MD", emojis } = {}) {
  const chunks = lerChunks(webpBuffer);
  const animado = chunks.some(c => c.fourcc === "ANIM");

  let vp8x = chunks.find(c => c.fourcc === "VP8X");

  if (!vp8x) {
    if (animado) {
      // WebP animado sem VP8X é inválido — não toca, retorna original
      return webpBuffer;
    }
    // Sticker estático sem VP8X: cria VP8X padrão 512x512
    const data = Buffer.alloc(10);
    const w = 511, h = 511;
    data[4] =  w        & 0xFF;
    data[5] = (w >>> 8) & 0xFF;
    data[6] = (w >>> 16) & 0xFF;
    data[7] =  h        & 0xFF;
    data[8] = (h >>> 8) & 0xFF;
    data[9] = (h >>> 16) & 0xFF;
    vp8x = { fourcc: "VP8X", data };
    chunks.unshift(vp8x);
  }

  // Liga o flag de EXIF (bit 3 = 0x08)
  vp8x.data[0] = vp8x.data[0] | 0x08;

  // Remove EXIF antigo e adiciona novo no fim
  const semExif = chunks.filter(c => c.fourcc !== "EXIF");
  semExif.push({ fourcc: "EXIF", data: buildExifPayload({ pack, author, emojis }) });

  // VP8X deve ser sempre o primeiro chunk após o WEBP header
  semExif.sort((a, b) =>
    a.fourcc === "VP8X" ? -1 : b.fourcc === "VP8X" ? 1 : 0
  );

  return escreverWebp(semExif);
}

export { aplicarMetadados, buildExifPayload, isAnimatedWebP };
