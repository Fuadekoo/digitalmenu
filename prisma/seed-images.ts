/**
 * Images for the demo seed.
 *
 * - Dish/drink photos are looked up by name on TheMealDB / TheCocktailDB
 *   (free recipe databases), resized with sharp and stored in /filedata like
 *   any upload. They are demo images: replace them with your own photos.
 * - Anything not found (or when offline) gets a generated illustrated card,
 *   so seeding always works.
 * - Files are cached by name: re-running the seed doesn't download again.
 */
import fs from "fs/promises";
import path from "path";
import sharp from "sharp";

const UPLOAD_DIR = path.resolve(process.cwd(), "filedata");

export type ImageSource = { meal: string } | { drink: string } | { generate: true };

const exists = (p: string) => fs.access(p).then(() => true, () => false);

const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** fetch with timeout and retries (the free APIs throttle bursts of requests). */
async function fetchWithRetry(url: string, timeout: number) {
  let lastError: unknown;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(timeout) });
      if (res.ok) return res;
      lastError = new Error(`${res.status} ${url}`);
      if (res.status < 429 && res.status !== 408) break; // not worth retrying
    } catch (e) {
      lastError = e;
    }
    await sleep(800 * 2 ** attempt);
  }
  throw lastError;
}

async function fetchJson(url: string) {
  const res = await fetchWithRetry(url, 15_000);
  const text = await res.text();
  // Throttled responses sometimes come back as empty/non-JSON bodies.
  if (!text.trim().startsWith("{")) throw new Error(`Unexpected response from ${url}`);
  return JSON.parse(text);
}

async function fetchBuffer(url: string) {
  const res = await fetchWithRetry(url, 20_000);
  return Buffer.from(await res.arrayBuffer());
}

/** The search API breaks on "&": search on the last part (still a substring match). */
const searchTerm = (name: string) => name.split("&").pop()!.trim();

/** Under throttling the API can answer { meals: null } for names it knows; retry those. */
async function retryEmpty<T>(load: () => Promise<T>, list: (d: T) => unknown[] | null | undefined) {
  let data = await load();
  for (let i = 0; i < 2 && !list(data)?.length; i++) {
    await sleep(1500 * (i + 1));
    data = await load();
  }
  return data;
}

/** Find a photo URL for an exact dish/drink name (case-insensitive). */
async function lookupPhotoUrl(source: ImageSource): Promise<string | null> {
  if ("meal" in source) {
    const data = await retryEmpty(() => fetchJson(`https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(searchTerm(source.meal))}`), (d) => d.meals);
    const hit = (data.meals ?? []).find((m: { strMeal: string }) => m.strMeal.toLowerCase() === source.meal.toLowerCase()) ?? data.meals?.[0];
    return hit?.strMealThumb ?? null;
  }
  if ("drink" in source) {
    const data = await retryEmpty(() => fetchJson(`https://www.thecocktaildb.com/api/json/v1/1/search.php?s=${encodeURIComponent(searchTerm(source.drink))}`), (d) => d.drinks);
    const hit = (data.drinks ?? []).find((d: { strDrink: string }) => d.strDrink.toLowerCase() === source.drink.toLowerCase()) ?? data.drinks?.[0];
    return hit?.strDrinkThumb ?? null;
  }
  return null;
}

const escapeXml = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!);

/** Split a title into at most two lines for the generated card. */
function lines(title: string, max = 16) {
  const words = title.split(" ");
  const out = [""];
  for (const w of words) {
    const cur = out[out.length - 1];
    if ((cur + " " + w).trim().length > max && out.length < 2 && cur) out.push(w);
    else out[out.length - 1] = (cur + " " + w).trim();
  }
  return out;
}

const PALETTES: [string, string][] = [
  ["#f97316", "#7c2d12"],
  ["#d97706", "#78350f"],
  ["#b45309", "#451a03"],
  ["#ea580c", "#9a3412"],
  ["#65a30d", "#1a2e05"],
  ["#0d9488", "#134e4a"],
  ["#be123c", "#4c0519"],
  ["#7c3aed", "#2e1065"],
];

/** A warm illustrated "plate" card with the dish name. */
function generatedCardSvg(title: string, subtitle: string, w = 800, h = 600) {
  const [a, b] = PALETTES[[...title].reduce((n, c) => n + c.charCodeAt(0), 0) % PALETTES.length];
  const [l1, l2] = lines(title);
  const cx = w / 2;
  const cy = h * 0.42;
  return `
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>
    <radialGradient id="plate" cx="0.45" cy="0.4" r="0.6"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e7e5e4"/></radialGradient>
    <radialGradient id="food" cx="0.4" cy="0.35" r="0.7"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)"/>
  <g opacity="0.12" fill="#fff">
    <circle cx="${w * 0.1}" cy="${h * 0.15}" r="60"/><circle cx="${w * 0.92}" cy="${h * 0.2}" r="90"/><circle cx="${w * 0.85}" cy="${h * 0.9}" r="70"/><circle cx="${w * 0.05}" cy="${h * 0.85}" r="40"/>
  </g>
  <ellipse cx="${cx}" cy="${cy + 120}" rx="190" ry="24" fill="#000" opacity="0.18"/>
  <circle cx="${cx}" cy="${cy}" r="150" fill="url(#plate)"/>
  <circle cx="${cx}" cy="${cy}" r="112" fill="none" stroke="#d6d3d1" stroke-width="3"/>
  <circle cx="${cx}" cy="${cy}" r="88" fill="url(#food)" opacity="0.92"/>
  <g fill="#fff" opacity="0.55"><circle cx="${cx - 30}" cy="${cy - 22}" r="12"/><circle cx="${cx + 26}" cy="${cy - 30}" r="9"/><circle cx="${cx + 10}" cy="${cy + 24}" r="14"/><circle cx="${cx - 36}" cy="${cy + 26}" r="7"/></g>
  <g stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity="0.5">
    <path d="M ${cx - 40} ${cy - 175} q 14 -18 0 -36 q -14 -18 0 -36"/><path d="M ${cx} ${cy - 180} q 14 -18 0 -36 q -14 -18 0 -36"/><path d="M ${cx + 40} ${cy - 175} q 14 -18 0 -36 q -14 -18 0 -36"/>
  </g>
  <text x="${cx}" y="${h - (l2 ? 118 : 92)}" text-anchor="middle" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="52" font-weight="700" fill="#fff">${escapeXml(l1)}</text>
  ${l2 ? `<text x="${cx}" y="${h - 62}" text-anchor="middle" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="52" font-weight="700" fill="#fff">${escapeXml(l2)}</text>` : ""}
  <text x="${cx}" y="${h - 24}" text-anchor="middle" font-family="Segoe UI, Arial, Helvetica, sans-serif" font-size="22" letter-spacing="4" fill="#fff" opacity="0.85">${escapeXml(subtitle.toUpperCase())}</text>
</svg>`;
}

/** Generated cards end in "-gen.jpg"; downloaded photos don't. */
export const isGeneratedFile = (file: string | null | undefined) => !!file && file.endsWith("-gen.jpg");

/**
 * Get (and cache) an image for a dish/drink. Returns the stored file name.
 * `kind` decides the output size: product/category 800x600, banner 1600x700.
 *
 * Photos are cached as "seed-<kind>-<name>.jpg". When a photo can't be
 * downloaded, a generated card is stored as "...-gen.jpg" instead; the next
 * seed run tries the download again (a different file name, so browsers
 * never keep showing the old card).
 */
export async function seedImage(
  title: string,
  source: ImageSource,
  opts: { subtitle?: string; kind?: "product" | "banner"; prefix?: string } = {}
): Promise<{ file: string; from: "cache" | "photo" | "generated" }> {
  const kind = opts.kind ?? "product";
  const [w, h] = kind === "banner" ? [1600, 700] : [800, 600];
  const base = `seed-${opts.prefix ?? kind}-${slug(title)}`;
  const photoFile = `${base}.jpg`;
  const genFile = `${base}-gen.jpg`;
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  const save = (input: Buffer, file: string) =>
    sharp(input).resize(w, h, { fit: "cover", position: "attention" }).jpeg({ quality: 82, mozjpeg: true }).toFile(path.join(UPLOAD_DIR, file));

  if (!("generate" in source)) {
    if (await exists(path.join(UPLOAD_DIR, photoFile))) return { file: photoFile, from: "cache" };
    try {
      const url = await lookupPhotoUrl(source);
      if (url) {
        await save(await fetchBuffer(url), photoFile);
        // The fallback card (if any) is no longer needed.
        await fs.rm(path.join(UPLOAD_DIR, genFile), { force: true });
        return { file: photoFile, from: "photo" };
      }
    } catch {
      // offline, throttled or not found -> generated card below
    }
  }
  if (await exists(path.join(UPLOAD_DIR, genFile))) return { file: genFile, from: "cache" };
  await save(Buffer.from(generatedCardSvg(title, opts.subtitle ?? "Digital Menu", w, h)), genFile);
  return { file: genFile, from: "generated" };
}

/** A simple monogram logo for the demo hotel. */
export async function seedLogo(name: string) {
  const file = `seed-logo-${slug(name)}.png`;
  const target = path.join(UPLOAD_DIR, file);
  if (await exists(target)) return file;
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fb923c"/><stop offset="1" stop-color="#c2410c"/></linearGradient></defs>
  <rect width="512" height="512" rx="112" fill="url(#g)"/>
  <circle cx="256" cy="256" r="170" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="10"/>
  <text x="256" y="300" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="150" font-weight="700" fill="#fff">${escapeXml(initials)}</text>
</svg>`;
  await sharp(Buffer.from(svg)).png().toFile(target);
  return file;
}

/** A clearly-labelled SAMPLE transfer receipt for demo payments. */
export async function seedReceipt(opts: { bank: string; amount: string; reference: string; date: string }) {
  const file = `seed-receipt-${slug(opts.reference)}.png`;
  const target = path.join(UPLOAD_DIR, file);
  if (await exists(target)) return file;
  const row = (y: number, label: string, value: string) =>
    `<text x="60" y="${y}" font-family="Segoe UI, Arial, sans-serif" font-size="26" fill="#6b7280">${escapeXml(label)}</text>
     <text x="660" y="${y}" text-anchor="end" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="600" fill="#111827">${escapeXml(value)}</text>`;
  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="720" height="960" viewBox="0 0 720 960">
  <rect width="720" height="960" fill="#f3f4f6"/>
  <rect x="30" y="30" width="660" height="900" rx="24" fill="#ffffff"/>
  <circle cx="360" cy="160" r="56" fill="#dcfce7"/>
  <path d="M 332 160 l 20 20 l 38 -40" stroke="#16a34a" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  <text x="360" y="270" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="34" font-weight="700" fill="#111827">Transfer successful</text>
  <text x="360" y="345" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="56" font-weight="800" fill="#111827">${escapeXml(opts.amount)}</text>
  <line x1="60" y1="400" x2="660" y2="400" stroke="#e5e7eb" stroke-width="2" stroke-dasharray="8 8"/>
  ${row(460, "Bank", opts.bank)}
  ${row(520, "Reference", opts.reference)}
  ${row(580, "Date", opts.date)}
  ${row(640, "Status", "Completed")}
  <line x1="60" y1="700" x2="660" y2="700" stroke="#e5e7eb" stroke-width="2" stroke-dasharray="8 8"/>
  <text x="360" y="790" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="30" font-weight="700" fill="#dc2626" letter-spacing="6">SAMPLE · DEMO DATA</text>
  <text x="360" y="835" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" fill="#9ca3af">Generated by the Digital Menu seed — not a real receipt</text>
</svg>`;
  await sharp(Buffer.from(svg)).png().toFile(target);
  return file;
}
