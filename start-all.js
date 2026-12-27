
import { spawn } from 'node:child_process';

const root = '/home/container';

const jobs = [
  {
    name: 'Rayssa MD',
    cwd: root,
    file: 'src/index.js'
  },
  {
    name: 'Rayssa Bridge',
    cwd: `${root}/rayssa-bridge`,
    file: 'src/server.js'
  }
];

const children = jobs.map(job => {
  const child = spawn(process.execPath, [job.file], {
    cwd: job.cwd,
    env: process.env,
    stdio: 'inherit'
  });

  console.log(`[START] ${job.name}: PID ${child.pid}`);

  child.on('error', err => {
    console.error(`[ERRO] ${job.name}:`, err.message);
  });

  return child;
});

function stopAll() {
  for (const child of children) child.kill('SIGTERM');
}

process.on('SIGTERM', stopAll);
process.on('SIGINT', stopAll);