import { readFileSync } from 'node:fs';
const token =
  process.env.ADMIN_TOKEN ??
  readFileSync('backend/.dev.vars', 'utf8')
    .match(/^ADMIN_TOKEN=(.*)$/m)?.[1]
    ?.trim();
const res = await fetch(`${process.env.API_URL ?? 'http://localhost:8787'}/api/admin/enrich`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${token}` },
});
console.log(await res.text());
if (!res.ok) process.exit(1);
