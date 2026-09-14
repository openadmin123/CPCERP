import { execSync } from 'child_process';
try {
  const pids = execSync('lsof -t -i:3000').toString().split('\n').filter(Boolean);
  for (const pid of pids) {
     console.log('killing', pid);
     process.kill(parseInt(pid, 10), 'SIGKILL');
  }
} catch (e) { console.log('no process on 3000'); }
