import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { join } from 'node:path';
import { loadEnvFile } from 'node:process';

const root = join(import.meta.dirname, '..');
// Load optional developer-specific settings.
const localEnvPath = join(root, '.env.local');

if (existsSync(localEnvPath)) {
  loadEnvFile(localEnvPath);
}

function getLocalIP() {
  const interfaces = networkInterfaces();
  const candidates = [];

  for (const [name, addresses] of Object.entries(interfaces)) {
    for (const address of addresses ?? []) {
      if (
        address.family === 'IPv4' &&
        !address.internal &&
        !address.address.startsWith('169.254.')
      ) {
        candidates.push({ name, ip: address.address });
      }
    }
  }

  // Prefer a physical Wi-Fi or Ethernet adapter.
  const preferred = candidates.find(
    ({ name }) => /wi-fi|wifi|wlan|ethernet|en0/i.test(name)
  );

  return preferred?.ip ?? candidates[0]?.ip ?? null;
}

const localIP = getLocalIP();

const agentURL =
  process.env.EXPO_PUBLIC_PAM_AGENT_URL ??
  (localIP ? `http://${localIP}:8787` : 'http://localhost:8787');

console.log(`[dev] PAM agent URL: ${agentURL}`);
const windows = process.platform === 'win32';
const uvicorn = join(root, 'backend', '.venv', windows ? 'Scripts' : 'bin', windows ? 'uvicorn.exe' : 'uvicorn');

const major = Number(process.versions.node.split('.')[0]);
if (major < 22) fail(`Node 22 or newer is required (you have ${process.versions.node}). Run: nvm use 22`);

const setup = [
  [join(root, 'node_modules'), 'npm ci'],
  [join(root, 'pam-agent', 'node_modules'), 'cd pam-agent && npm ci'],
  [join(root, 'pam-agent', '.env'), 'cp pam-agent/.env.example pam-agent/.env, then fill it in'],
  [uvicorn, 'see backend/README.md (Setup)'],
  [join(root, 'backend', '.env'), 'cp backend/.env.example backend/.env, then fill it in'],
];
const missing = setup.filter(([path]) => !existsSync(path));
if (missing.length > 0) fail(['Setup is not finished:', ...missing.map(([, fix]) => `  ${fix}`)].join('\n'));

const children = [];
let stopping = false;

function fail(message) {
  console.error(message);
  process.exit(1);
}

function prefixed(name, stream, output) {
  let buffered = '';
  stream.on('data', (chunk) => {
    const lines = (buffered + chunk).split('\n');
    buffered = lines.pop();
    for (const line of lines) output.write(`[${name}] ${line}\n`);
  });
}

function start(name, command, args, cwd, interactive = false, env = process.env) {
  const child = spawn(command, args, {
    cwd,
    env,
    stdio: interactive ? 'inherit' : ['ignore', 'pipe', 'pipe'],
  });
  if (!interactive) {
    prefixed(name, child.stdout, process.stdout);
    prefixed(name, child.stderr, process.stderr);
  }
  child.on('exit', (code) => {
    if (stopping) return;
    console.error(`[${name}] stopped (exit ${code}). Shutting everything down.`);
    stop(code ?? 1);
  });
  children.push(child);
}

function stop(code = 0) {
  stopping = true;
  for (const child of children) if (child.exitCode === null) child.kill();
  setTimeout(() => process.exit(code), 500);
}

process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());

start('api', uvicorn, ['main:app', '--reload'], join(root, 'backend'));
start('agent', process.execPath, ['--env-file=.env', 'server.js'], join(root, 'pam-agent'));
start(
  'expo',
  process.execPath,
  [join(root, 'node_modules', 'expo', 'bin', 'cli'), 'start', ...process.argv.slice(2)],
  root,
  true,
  {
    ...process.env,
    EXPO_PUBLIC_PAM_AGENT_URL: agentURL,
  }
);
