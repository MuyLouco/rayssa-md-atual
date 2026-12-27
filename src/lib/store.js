import { readFile, writeFile, mkdir } from "fs/promises";
import { existsSync } from "node:fs";
import { dirname } from "node:path";

const FILE = "src/data/raycity.json";
const DEFAULT = { groups: {}, players: {} };
let cache = null;
let saveTimer = null;

async function ensure() {
  if (!existsSync(dirname(FILE))) await mkdir(dirname(FILE), { recursive: true });
  if (!existsSync(FILE)) await writeFile(FILE, JSON.stringify(DEFAULT, null, 2));
}

export async function load() {
  if (cache) return cache;
  await ensure();
  try {
    cache = JSON.parse(await readFile(FILE, "utf8"));
  } catch {
    cache = structuredClone(DEFAULT);
  }
  cache.groups ||= {};
  cache.players ||= {};
  return cache;
}

export function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(async () => {
    saveTimer = null;
    try {
      await writeFile(FILE, JSON.stringify(cache, null, 2));
    } catch (e) {
      console.error("save error", e);
    }
  }, 300);
}
