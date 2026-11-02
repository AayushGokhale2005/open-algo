import { readFileSync } from 'node:fs';
const args = process.argv.slice(2),
  source = args[0] ?? 'youtube';
if (!['youtube', 'hackernews', 'hackertube'].includes(source)) {
  console.error(
    'Usage: npm run import -- youtube URL... | hackernews | hackertube mapped-dataset.json',
  );
  process.exit(1);
}
let vars = '';
try {
  vars = readFileSync('backend/.dev.vars', 'utf8');
} catch {}
const token = process.env.ADMIN_TOKEN ?? vars.match(/^ADMIN_TOKEN=(.*)$/m)?.[1]?.trim();
if (!token) {
  console.error('ADMIN_TOKEN is not configured. Run npm run setup.');
  process.exit(1);
}
const payload =
  source === 'youtube'
    ? { source, urls: args.slice(1) }
    : source === 'hackernews'
      ? { source, limit: 100 }
      : { source, dataset: JSON.parse(readFileSync(args[1], 'utf8')) };
const response = await fetch(`${process.env.API_URL ?? 'http://localhost:8787'}/api/admin/ingest`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
  body: JSON.stringify(payload),
  signal: AbortSignal.timeout(180000),
});
let result;
try {
  result = await response.json();
} catch {
  console.error('The API returned a non-JSON response. Check the Worker is running and retry.');
  process.exit(1);
}
console.log(JSON.stringify(result, null, 2));
if (!response.ok) process.exit(1);
