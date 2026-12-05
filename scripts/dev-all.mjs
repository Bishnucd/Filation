import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

const serverProc = spawn('node', ['server/index.js'], { stdio: 'inherit' });
const clientProc = spawn(npmCmd, ['run', 'dev:client'], { stdio: 'inherit', shell: isWin });

function shutdown(code = 0) {
  serverProc.kill();
  clientProc.kill();
  process.exit(code);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

clientProc.on('exit', (code) => shutdown(code ?? 0));
serverProc.on('exit', (code) => {
  if (code && code !== 0) {
    console.error(`Backend server exited with code ${code}`);
  }
});
