import { spawn } from 'node:child_process';

const children = [];

function run(name, args) {
  const child = spawn(process.execPath, args, { stdio: ['ignore', 'pipe', 'pipe'] });
  const prefix = (stream) => (data) => {
    for (const line of data.toString().split('\n')) {
      if (line.trim()) process.stdout.write(`[${name}] ${line}\n`);
    }
  };
  child.stdout.on('data', prefix('out'));
  child.stderr.on('data', prefix('err'));
  child.on('exit', (code) => {
    process.stdout.write(`[${name}] exited with code ${code}\n`);
    shutdown(code ?? 0);
  });
  children.push(child);
  return child;
}

let shuttingDown = false;
function shutdown(code) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) child.kill();
  process.exit(code);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

run('api', ['--env-file=.env.local', '--watch', 'dev/server.ts']);
run('web', ['node_modules/vite/bin/vite.js']);