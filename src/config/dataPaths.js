import path from "node:path";

const CWD = process.cwd();
// Se o processo for iniciado dentro de /src, os dados sobem um nível para não
// serem apagados quando a pasta src for substituída em atualizações.
const INFERRED_ROOT = path.basename(CWD).toLowerCase() === "src"
  ? path.dirname(CWD)
  : CWD;

const DATA_ROOT = process.env.RAYSSA_DATA_DIR
  ? path.resolve(process.env.RAYSSA_DATA_DIR)
  : INFERRED_ROOT;

const USING_EXTERNAL_DATA_ROOT = path.resolve(DATA_ROOT) !== path.resolve(CWD);

function dataPath(...parts) {
  return path.join(DATA_ROOT, ...parts);
}

function dataDir(name) {
  return dataPath(name);
}

function legacyProjectPath(...parts) {
  return path.join(CWD, ...parts);
}

export { DATA_ROOT, USING_EXTERNAL_DATA_ROOT, dataPath, dataDir, legacyProjectPath };
