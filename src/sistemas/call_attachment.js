// Local media supplied in WhatsApp; no external search or download provider required.
export const MAX_CALL_ATTACHMENT_BYTES = 12 * 1024 * 1024;

export function findCallAttachment(ctx) {
  const message = ctx?.quotedMsg || ctx?.msg?.message;
  if (!message) return null;
  // Only ordinary audio messages and explicitly audio-typed documents.
  // Do not unwrap view-once or protected messages.
  const audio = message.audioMessage;
  const doc = message.documentMessage;
  if (audio) return { media: audio, type: "audio", title: "Áudio enviado" };
  if (doc && /^audio\//i.test(String(doc.mimetype || ""))) {
    return { media: doc, type: "document", title: String(doc.fileName || "Arquivo de áudio").slice(0, 100) };
  }
  return null;
}

export async function readCallAttachment(source, download) {
  const declared = Number(source?.media?.fileLength || 0);
  if (Number.isFinite(declared) && declared > MAX_CALL_ATTACHMENT_BYTES) {
    throw new Error("O arquivo deve ter até 12 MB.");
  }
  const chunks = [];
  let size = 0;
  const stream = await download(source.media, source.type);
  for await (const chunk of stream) {
    const part = Buffer.from(chunk);
    size += part.length;
    if (size > MAX_CALL_ATTACHMENT_BYTES) throw new Error("O arquivo deve ter até 12 MB.");
    chunks.push(part);
  }
  if (!size) throw new Error("Não foi possível ler o arquivo de áudio.");
  return Buffer.concat(chunks, size);
}
