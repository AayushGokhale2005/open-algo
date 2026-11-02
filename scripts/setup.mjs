import { existsSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
if (!existsSync('backend/.dev.vars')) {
  writeFileSync(
    'backend/.dev.vars',
    `ADMIN_TOKEN=${randomBytes(32).toString('hex')}\nYOUTUBE_API_KEY=\n`,
    { mode: 0o600 },
  );
  console.log('Created backend/.dev.vars with a random admin token.');
}
if (!existsSync('frontend/.env.local')) {
  writeFileSync('frontend/.env.local', 'NEXT_PUBLIC_API_URL=http://localhost:8787\n');
  console.log('Created frontend/.env.local.');
}
