// Starts the backend and the frontend dev servers together (no extra dependencies).
// If either one exits, the other is stopped as well.
import { spawn, spawnSync } from 'node:child_process';

const isWindows = process.platform === 'win32';

// A single command string (no args array) avoids Node's DEP0190 warning for shell: true.
const processes = ['dev:server', 'dev:web'].map((script) =>
  spawn(`npm run ${script}`, { stdio: 'inherit', shell: true }),
);

/** Kills a child together with its descendants (npm -> shell -> node). */
function killTree(child) {
  if (child.exitCode !== null || child.pid === undefined) return;
  if (isWindows) {
    // child.kill() on Windows would only stop the shell and orphan the dev server.
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    child.kill('SIGTERM');
  }
}

let shuttingDown = false;

function shutdown(code) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of processes) killTree(child);
  process.exit(code);
}

for (const child of processes) {
  child.on('exit', (code) => shutdown(code ?? 0));
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
