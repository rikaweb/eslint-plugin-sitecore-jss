#!/usr/bin/env node
// Type-checks the project with its own TypeScript and tsconfig.json, and prints as JSON only the
// errors in the given files, plus a count of the errors elsewhere. Writes nothing (no emit, no
// tsbuildinfo).
//
//   node check-types.mjs <file> [...]      (run from the project root)
//
// Used after scaffolding or fixing a component: projects often carry unrelated type errors, and
// one command with a filtered result needs no shell pipeline.
import { createRequire } from "node:module";
import { join, relative, resolve } from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";

const cwd = process.cwd();
const print = (value) => process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
const normalize = (path) => resolve(cwd, path).replace(/\\/g, "/").toLowerCase();

const targets = process.argv.slice(2);
if (targets.length === 0) {
  print({ error: "No files given. Usage: node check-types.mjs <file> [...]" });
  process.exit(0);
}

let ts;
try {
  const require = createRequire(pathToFileURL(join(cwd, "package.json")));
  ts = require("typescript");
} catch {
  print({ error: `TypeScript is not installed in ${cwd}. Run this from the project root.`, kind: "no-typescript" });
  process.exit(0);
}

const configPath = ts.findConfigFile(cwd, ts.sys.fileExists, "tsconfig.json");
if (!configPath) {
  print({ error: `No tsconfig.json found at or above ${cwd}.`, kind: "no-tsconfig" });
  process.exit(0);
}

const text = (message) => ts.flattenDiagnosticMessageText(message, "\n");
const configErrors = [];
const parsed = ts.getParsedCommandLineOfConfigFile(
  configPath,
  { noEmit: true, incremental: false, composite: false, tsBuildInfoFile: undefined },
  { ...ts.sys, onUnRecoverableConfigFileDiagnostic: (diagnostic) => configErrors.push(text(diagnostic.messageText)) },
);
if (!parsed || configErrors.length > 0) {
  print({ error: configErrors.join("\n") || `Could not read ${configPath}.`, kind: "bad-tsconfig" });
  process.exit(0);
}

const program = ts.createProgram({ rootNames: parsed.fileNames, options: parsed.options });
const wanted = new Set(targets.map(normalize));
const inProgram = new Set(program.getSourceFiles().map((file) => normalize(file.fileName)));

const errors = [];
let elsewhere = 0;
for (const diagnostic of ts.getPreEmitDiagnostics(program)) {
  if (diagnostic.category !== ts.DiagnosticCategory.Error) continue;
  const file = diagnostic.file;
  if (!file || !wanted.has(normalize(file.fileName))) {
    elsewhere += 1;
    continue;
  }
  const { line, character } = file.getLineAndCharacterOfPosition(diagnostic.start ?? 0);
  errors.push({
    file: relative(cwd, file.fileName).replace(/\\/g, "/"),
    line: line + 1,
    column: character + 1,
    code: `TS${diagnostic.code}`,
    message: text(diagnostic.messageText),
  });
}

print({
  typescript: ts.version,
  tsconfig: relative(cwd, configPath).replace(/\\/g, "/"),
  errors,
  // Errors in files that were not asked about: not this change's problem, but worth one line.
  errorsElsewhere: elsewhere,
  // A file that tsconfig does not include is not type-checked at all, so "no errors" means nothing.
  notInProject: targets.filter((target) => !inProgram.has(normalize(target))),
});
