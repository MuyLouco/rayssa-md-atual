
// Usa fetch nativo do Node.js 18+ (sem node-fetch)
// Usa regex para parsear HTML (sem jsdom)

async function webp_mp4(imageBuffer) {
  // --- Step 1: upload do webp ---
  const boundary = "----FormBoundary" + Math.random().toString(36).slice(2);

  const buildMultipart = (fields, fileBuffer) => {
    const lines = [];
    for (const [name, value] of Object.entries(fields)) {
      lines.push(`--${boundary}`);
      lines.push(`Content-Disposition: form-data; name="${name}"`);
      lines.push("");
      lines.push(value);
    }
    lines.push(`--${boundary}`);
    lines.push(`Content-Disposition: form-data; name="new-image"; filename="image.webp"`);
    lines.push("Content-Type: image/webp");
    lines.push("");
    const header = Buffer.from(lines.join("\r\n") + "\r\n");
    const footer = Buffer.from(`\r\n--${boundary}--\r\n`);
    return Buffer.concat([header, fileBuffer, footer]);
  };

  const body1 = buildMultipart({ "new-image-url": "" }, imageBuffer);

  const res1 = await fetch("https://ezgif.com/webp-to-mp4", {
    method: "POST",
    headers: {
      "Content-Type": `multipart/form-data; boundary=${boundary}`,
      "User-Agent": "Mozilla/5.0",
    },
    body: body1,
  });

  const html1 = await res1.text();

  // Extrair inputs do formulário via regex
  const inputRegex = /<input[^>]+name="([^"]+)"[^>]*value="([^"]*)"/g;
  const formValues = {};
  let m;
  while ((m = inputRegex.exec(html1)) !== null) {
    formValues[m[1]] = m[2];
  }

  if (!formValues.file) throw new Error("Não encontrou campo 'file' no formulário ezgif.");

  // --- Step 2: converter ---
  const boundary2 = "----FormBoundary" + Math.random().toString(36).slice(2);
  const parts = Object.entries(formValues)
    .map(([name, value]) =>
      `--${boundary2}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}`
    )
    .join("\r\n");
  const body2 = Buffer.from(parts + `\r\n--${boundary2}--\r\n`);

  const res2 = await fetch(`https://ezgif.com/webp-to-mp4/${formValues.file}`, {
    method: "POST",
    headers: {
      "Content-Type": `multipart/form-data; boundary=${boundary2}`,
      "User-Agent": "Mozilla/5.0",
    },
    body: body2,
  });

  const html2 = await res2.text();

  // Extrair src do <source> dentro do <video>
  const srcMatch = html2.match(/<source[^>]+src="([^"]+\.mp4[^"]*)"/i);
  if (!srcMatch) throw new Error("Não encontrou URL do mp4 no retorno do ezgif.");

  return new URL(srcMatch[1], res2.url).toString();
}

export default webp_mp4;
