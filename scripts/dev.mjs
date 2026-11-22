import { spawn } from 'node:child_process';

const commands = [
  ['client', ['run', 'dev', '--workspace', 'client']],
  ['server', ['run', 'dev', '--workspace', 'server']],
];

const children = commands.map(([name, args]) => ({
  name,
  process: spawn('npm', args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  }),
}));

let stopping = false;

function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.process.kill('SIGTERM');
  process.exit(code);
}

for (const { name, process: child } of children) {
  child.on('error', (error) => {
    console.error(`[${name}] failed to start:`, error);
    stop(1);
  });
  child.on('exit', (code) => {
    if (!stopping) {
      console.log(`[${name}] exited with code ${code ?? 1}; stopping the other process.`);
      stop(code ?? 1);
    }
  });
}

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
