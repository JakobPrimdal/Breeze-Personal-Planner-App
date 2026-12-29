import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const packageJson = JSON.parse(read("package.json"));
const packageLock = JSON.parse(read("package-lock.json"));
const tauriConfig = JSON.parse(read("src-tauri/tauri.conf.json"));
const cargoToml = read("src-tauri/Cargo.toml");
const cargoLock = read("src-tauri/Cargo.lock");
const appSource = read("src/App.tsx");

const cargoPackage = cargoToml.match(/\[package\]([\s\S]*?)(?:\n\[|$)/)?.[1] ?? "";
const cargoVersion = cargoPackage.match(/^version\s*=\s*"([^"]+)"/m)?.[1];
const cargoLockVersion = cargoLock.match(
  /\[\[package\]\]\nname = "planner-app"\nversion = "([^"]+)"/,
)?.[1];

const versions = {
  "package.json": packageJson.version,
  "package-lock.json": packageLock.version,
  'package-lock.json packages[""]': packageLock.packages?.[""]?.version,
  "src-tauri/tauri.conf.json": tauriConfig.version,
  "src-tauri/Cargo.toml": cargoVersion,
  "src-tauri/Cargo.lock": cargoLockVersion,
};

const missing = Object.entries(versions).filter(([, version]) => !version).map(([file]) => file);
if (missing.length) {
  console.error(`Could not read the version from: ${missing.join(", ")}`);
  process.exit(1);
}

const unique = new Set(Object.values(versions));
if (unique.size !== 1) {
  console.error("Version mismatch:");
  for (const [file, version] of Object.entries(versions)) {
    console.error(`  ${file}: ${version}`);
  }
  process.exit(1);
}

const hasDynamicVersionLabel =
  appSource.includes('import { getVersion } from "@tauri-apps/api/app"')
  && appSource.includes("getVersion()")
  && appSource.includes("Version {appVersion}");
const hardcodedVersionLabel = appSource.match(/Version\s+(?:v\.?\s*)?\d+\.\d+(?:\.\d+)?/);
if (!hasDynamicVersionLabel || hardcodedVersionLabel) {
  console.error(
    "src/App.tsx must render the menu version label dynamically via getVersion() "
    + '(expected "Version {appVersion}" with no hardcoded version)',
  );
  process.exit(1);
}

console.log(`All version files match: ${[...unique][0]}; menu label uses dynamic version`);
