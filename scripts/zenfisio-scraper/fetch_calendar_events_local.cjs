const fs = require('fs/promises');
const path = require('path');

const PORT = Number(process.env.CDP_PORT || 9223);
const START = process.env.START_DATE || process.env.START_DATE_ISO || new Date().toISOString().slice(0, 10);
const END = process.env.END_DATE || process.env.END_DATE_ISO || '2028-01-01';
const OUT_FILE = process.env.OUT_FILE || 'C:/Users/rafal/AppData/Local/Temp/zenfisio-catchup-future/calendar_events_raw.json';

function addMonths(date, months) {
  const d = new Date(`${date}T00:00:00-03:00`);
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}
function firstOfMonth(iso) { return `${iso.slice(0, 7)}-01`; }
function minDate(a, b) { return a < b ? a : b; }

async function json(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status} em ${url}`);
  return response.json();
}

function connect(target) {
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let nextId = 0;
  const pending = new Map();
  ws.addEventListener('message', (event) => {
    const value = JSON.parse(String(event.data));
    if (!value.id || !pending.has(value.id)) return;
    const { resolve, reject } = pending.get(value.id);
    pending.delete(value.id);
    if (value.error) reject(new Error(value.error.message));
    else resolve(value.result);
  });
  const ready = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout abrindo WebSocket CDP')), 15000);
    ws.addEventListener('open', () => { clearTimeout(timer); resolve(); }, { once: true });
    ws.addEventListener('error', (event) => { clearTimeout(timer); reject(event.error || new Error('erro abrindo WebSocket CDP')); }, { once: true });
  });
  return {
    async send(method, params = {}) {
      await ready;
      const id = ++nextId;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });
    },
    close() { ws.close(); },
  };
}

async function evaluate(client, expression) {
  const result = await client.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, timeout: 120000 });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text || 'erro JS no Chrome');
  return result.result?.value;
}

(async () => {
  const targets = await json(`http://127.0.0.1:${PORT}/json/list`);
  const target = targets.find((item) => item.type === 'page' && item.url.includes('app.zenfisio.com'))
    || targets.find((item) => item.type === 'page');
  if (!target) throw new Error('Nenhuma aba ZenFisio encontrada no CDP');
  const client = connect(target);
  const all = [];
  const seen = new Set();
  // Pega a partir da data exata (nao arredonda para o inicio do mes),
  // garantindo a janela [START, END] pedida pela cron.
  let cursor = START;
  while (cursor < END) {
    const next = minDate(addMonths(cursor, 1), END);
    const requestPath = `/calendar/events?users=undefined&status=&contact=&rooms=undefined&units=0&load_google_events=false&load_online_schedules=false&appointments_filters=null&view=timeGridMonth&start=${encodeURIComponent(`${cursor}T00:00:00-03:00`)}&end=${encodeURIComponent(`${next}T00:00:00-03:00`)}`;
    const result = await evaluate(client, `(async()=>{const r=await fetch(${JSON.stringify(requestPath)},{credentials:'include',headers:{Accept:'application/json'}});return {ok:r.ok,status:r.status,text:await r.text()};})()`);
    if (!result?.ok) throw new Error(`Falha ${result?.status ?? 'desconhecida'} em ${cursor}..${next}`);
    const events = JSON.parse(result.text);
    for (const event of events) {
      const key = String(event.id ?? `${event.contact_id}|${event.start}|${event.name}`);
      if (!seen.has(key)) { seen.add(key); all.push(event); }
    }
    console.log(`[${new Date().toISOString()}] ${cursor}..${next}: ${events.length} eventos (${all.length} únicos)`);
    cursor = next;
  }
  all.sort((a, b) => String(a.start ?? a.date).localeCompare(String(b.start ?? b.date)));
  await fs.mkdir(path.dirname(OUT_FILE), { recursive: true });
  await fs.writeFile(OUT_FILE, JSON.stringify(all, null, 2));
  console.log(JSON.stringify({ outFile: OUT_FILE, events: all.length, min: all[0]?.start, max: all.at(-1)?.start }));
  client.close();
})().catch((error) => { console.error(error.stack || error.message || String(error)); process.exit(1); });
