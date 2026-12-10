// Wait until the quake answer names a place and the discs are on the globe.
// A shot taken while the camera is still flying, or before the glow is
// drawn, looks like the marks were lost.

const MARK_PIXELS = 80;

export async function waitForNamedQuakeMarks(page) {
  await page.waitForFunction(
    () => {
      const text =
        document.querySelector(".answer-card__text")?.textContent ?? "";
      return /around [A-Za-z]/.test(text);
    },
    null,
    { timeout: 25_000 }
  );
  const started = Date.now();
  let marks = 0;
  while (Date.now() - started < 20_000) {
    marks = await countGlobeMarks(page);
    if (marks >= MARK_PIXELS) return marks;
    await page.waitForTimeout(400);
  }
  throw new Error(
    `Quake marks were not on the globe (${marks} warm pixels). The card named a place, but the discs had not been drawn yet.`
  );
}

async function countGlobeMarks(page) {
  const png = await page.screenshot({ type: "png" });
  return page.evaluate(async (b64) => {
    const img = document.createElement("img");
    img.src = "data:image/png;base64," + b64;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return 0;
    ctx.drawImage(img, 0, 0);
    const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const { data, width, height } = frame;
    const xMax = Math.floor(width * (width > 700 ? 0.72 : 1));
    const yMin = Math.floor(height * 0.16);
    const yMax = Math.floor(height * 0.78);
    let count = 0;
    for (let y = yMin; y < yMax; y += 1) {
      for (let x = 0; x < xMax; x += 1) {
        const i = (y * width + x) * 4;
        const r = data[i] ?? 0;
        const g = data[i + 1] ?? 0;
        const b = data[i + 2] ?? 0;
        const red = r > 180 && g < 150 && b < 140 && r > g + 40 && r > b + 40;
        const orange =
          r > 190 && g > 80 && g < 210 && b < 130 && r > b + 50 && r > g;
        if (red || orange) count += 1;
      }
    }
    return count;
  }, png.toString("base64"));
}
