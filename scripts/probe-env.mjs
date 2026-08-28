import fs from 'fs';
const raw = fs.readFileSync('.env.local', 'utf-8');
const lines = raw.split(/\r?\n/);
const dbLine = lines.find(l => l.startsWith('DATABASE_URL='));
const val = dbLine.replace(/^DATABASE_URL=/, '').trim();
// mask credentials for logging
const masked = val.replace(/\/\/([^:]+):([^@]+)@/, '//$1:<pw>@');
console.log('RAW_LEN', val.length);
console.log('MASKED', masked);
console.log('HAS_SCHEME', /^postgres/.test(val));
