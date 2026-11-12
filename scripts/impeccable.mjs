import { spawnSync } from 'node:child_process';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const isWindows = process.platform === 'win32';
const scriptName = isWindows ? 'impeccable.cmd' : 'impeccable';
const scriptPath = path.join(rootDir, '.agents', 'skills', 'impeccable', 'scripts', scriptName);

const args = process.argv.slice(2);

const result = spawnSync(scriptPath, args, {
  cwd: rootDir,
  stdio: 'inherit',
  shell: isWindows,
  env: process.env,
});

process.exit(result.status ?? 0);
