#!/usr/bin/env node
/**
 * Extração de evoluções clínicas do ZenFisio via CDP (Chrome já aberto e logado).
 *
 * PRE-REQUISITO:
 *   Chrome aberto com remote debugging na porta 9222 e ZenFisio logado:
 *   "C:\Program Files\Google\Chrome\Application\chrome.exe" --remote-debugging-port=9222 --user-data-dir="C:\temp\chrome-zenfisio"
 *
 * USO:
 *   node scripts/extract-zenfisio-evolutions.cjs --slug=<slug> --out=<arquivo.json>
 *
 * EXEMPLO:
 *   node scripts/extract-zenfisio-evolutions.cjs --slug=flavia-bastos-dos-santos --out=./data/flavia-clinical.json
 *
 * Saída: JSON com array "evaluations" contendo { evolution_id, date, start, appointment_id (Zen), evolution (HTML), professional }
 */
const fs = require('fs');
const PORT = Number(process.env.CDP_PORT || 9222);
const BASE = `http://127.0.0.1:${PORT}`;

function parseArgs(argv) {
  const out = {};
  for (const a of argv) {
    const m = a.match(/^--([^=]+)=(.*)$/);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

async function getWs() {
  const targets = await (await fetch(`${BASE}/json`)).json();
  const t = targets.find(x => x.type === 'page' && x.url.includes('zenfisio.com'));
  if (!t) throw new Error('Aba do ZenFisio não encontrada. Abra e logue no ZenFisio.');
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  const pending = new Map(); let msgId = 0;
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data.toString());
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  };
  await new Promise((res) => { ws.onopen = res; });
  await wsSend(ws, msgId, pending, 'Runtime.enable');
  ws._eval = (expr, timeout = 90000) => wsSend(ws, msgId, pending, 'Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, timeout });
  return ws;
}

function wsSend(ws, msgId, pending, method, params = {}) {
  const id = ++msgId;
  return new Promise((resolve) => { pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
}

function htmlToText(html) {
  return String(html || '')
    .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, '').replace(/&nbsp;/gi, ' ').replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
}

function extractProfessional(text) {
  let m = text.match(/([A-ZÀ-Ý][a-zà-ý]+(?:\s+[A-ZÀ-Ý][a-zà-ý]+){1,2})\s*[-–]?\s*\(?CREFITO[^)]*\)?/i);
  if (m) return (m[1] + ' ' + (text.match(/CREFITO[^)]*\)?/i)?.[0] || '')).replace(/\s+/g, ' ').trim();
  m = text.match(/\(?CREFITO[^)]*\)?\s*[-\s]*([A-ZÀ-Ý][a-zà-ý]+(?:\s+[A-ZÀ-Ý][a-zà-ý]+){1,2})/i);
  if (m) return ((text.match(/CREFITO[^)]*\)?/i)?.[0] || '') + ' ' + m[1]).replace(/\s+/g, ' ').trim();
  m = text.match(/CREFITO[^)]*\)?/i);
  if (m) return m[0].replace(/\s+/g, ' ').trim();
  return null;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const slug = args.slug;
  const out = args.out || `./data/${slug}-clinical.json`;
  if (!slug) { console.error('Uso: node extract-zenfisio-evolutions.cjs --slug=<slug> [--out=arquivo.json]'); process.exit(1); }

  console.log(`[${new Date().toISOString()}] Conectando CDP porta ${PORT}...`);
  const ws = await getWs();

  // 1) Links de evoluções
  const r = await ws._eval(`(async()=>{
    const resp = await fetch('/patients/history/${slug}', { credentials:'include' });
    const html = await resp.text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const all = Array.from(doc.querySelectorAll('a[href]')).map(a => a.getAttribute('href'));
    const evo = [...new Set(all.filter(h => /\\/evolutions\\/edit\\//.test(h)))];
    return JSON.stringify({ evo });
  })()`);
  const { evo } = JSON.parse(r.result.result.value);
  console.log(`[${new Date().toISOString()}] ${evo.length} evoluções encontradas.`);

  const evaluations = [];
  const failures = [];
  for (let i = 0; i < evo.length; i++) {
    const href = evo[i];
    const url = href.startsWith('http') ? href : 'https://app.zenfisio.com' + href;
    try {
      const res = await ws._eval(`(async()=>{
        const r = await fetch(${JSON.stringify(url)}, { credentials:'include' });
        const html = await r.text();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const text = el => (el?.textContent||'').replace(/\\u00a0/g,' ').replace(/\\s+/g,' ').trim();
        const labelFor = el => {
          const id = el.getAttribute('id');
          if (id) { const l = doc.querySelector('label[for="'+CSS.escape(id)+'"]'); if (l) return text(l); }
          const p = el.closest('.form-group,.checkbox,.radio,div');
          const l = p?.querySelector('label');
          if (l) return text(l);
          return el.getAttribute('name')||id||'';
        };
        const fields = [];
        for (const el of Array.from(doc.querySelectorAll('textarea,input,select'))) {
          const name = el.getAttribute('name')||el.getAttribute('id')||'';
          if (!name) continue;
          if (['_token','user_audio','google_event_id','more_procedures','more_procedures_clear','more_procedures_launch_financial'].includes(name)) continue;
          let value = '';
          const tag = el.tagName.toLowerCase();
          const type = (el.getAttribute('type')||'').toLowerCase();
          if (tag==='textarea') value = el.value||el.textContent||'';
          else if (tag==='select') value = Array.from(el.selectedOptions||[]).map(o=>text(o)).filter(Boolean).join('; ');
          else if (type==='checkbox'||type==='radio') { if(!el.checked) continue; value = text(el.closest('label'))||labelFor(el)||(el.value||'sim'); }
          else if (type==='file'||type==='hidden') { if (['appointment_id','contact','date','start','end'].includes(name)) value = el.value||''; else continue; }
          else value = el.value||'';
          value = value.replace(/\\u00a0/g,' ').trim();
          if (!value) continue;
          fields.push({ name, id: el.getAttribute('id')||'', label: labelFor(el), value });
        }
        return JSON.stringify({ status: r.status, url: r.url, fields });
      })()`);
      const ev = JSON.parse(res.result.result.value);
      const get = (n) => { const f = ev.fields.find(x => x.name === n); return f ? f.value : null; };
      const evolutionText = htmlToText(get('evolution') || '');
      evaluations.push({
        evolution_id: href.split('/').pop(),
        appointment_id_zen: get('appointment_id'),
        date: get('date'),
        start: get('start'),
        url,
        professional: extractProfessional(evolutionText),
        evolution_html: get('evolution') || '',
        evolution_text: evolutionText
      });
      console.log(`  [${i+1}/${evo.length}] evol ${evaluations[i].evolution_id}: ${ev.fields.length} campos | ${evaluations[i].professional || '(sem prof)'}`);
    } catch (e) {
      failures.push({ url, error: String(e) });
      console.error(`  [${i+1}/${evo.length}] FALHA ${href}`);
    }
  }

  const payload = { extractedAt: new Date().toISOString(), slug, evaluations, failures, total: evaluations.length, failed: failures.length };
  fs.mkdirSync(require('path').dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(payload, null, 2));
  console.log(`\n[${new Date().toISOString()}] Salvo: ${out}`);
  console.log(`Sucesso: ${evaluations.length} | Falhas: ${failures.length}`);
  ws.close();
}
main().catch(e => { console.error(e.stack || e.message); process.exit(1); });
