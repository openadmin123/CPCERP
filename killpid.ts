import { execSync } from 'child_process';
try {
  execSync('kill -9 4385 4396 4408 4414');
  console.log('Killed');
} catch(e) {}
