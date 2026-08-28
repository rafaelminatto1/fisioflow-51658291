#!/usr/bin/env node
/**
 * Extrai evoluções para pacientes listados em um arquivo JSON de retry.
 * USO: node scripts/extract-zenfisio-retry.mjs <arquivo.json>
 */
import fs from 'fs';
import path from 'path';

const PORT = Number(process.env.CDP_PORT || 9222);
const BASE = `http://127.0.0.1:${PORT}`;
const OUTDIR = 'C:/Users/rafal/Documents/PROJETOS PROGRAMACAO/FISIOFLOW/fisioflow-51658291/scripts/zenfisio-scraper/data/pending';
const RETRY_FILE = process.argv[2] || 'C:/Users/rafal/AppData/Local/Temp/pending-retry.json';

function wsSend(ws, msgId, pending, method, params = {}) {
  const id = ++msgId;
  return new Promise((resolve) => { pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
}
async function getWs() {
  const targets = await (await fetch(`${BASE}/json`)).json();
  const t = targets.find(x => x.type === 'page' && x.url.includes('zenfisio.com'));
  if (!t) throw new Error('Aba ZenFisio não encontrada');
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  const pending = new Map(); let msgId = 0;
  ws.onmessage = (ev) => { const m = JSON.parse(ev.data.toString()); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
  await new Promise((res) => { ws.onopen = res; });
  await wsSend(ws, msgId, pending, 'Runtime.enable');
  ws._eval = (expr, timeout = 90000) => wsSend(ws, msgId, pending, 'Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, timeout });
  return { ws, t };
}
function htmlToText(html) {
  return String(html || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n')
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
  const retryList = JSON.parse(fs.readFileSync(RETRY_FILE, 'utf-8'));
  console.log(`[${new Date().toISOString()}] ${retryList.length} pacientes para re-extrair.`);
  fs.mkdirSync(OUTDIR, { recursive: true });

  const { ws } = await getWs();
  let okTotal = 0, failTotal = 0;

  for (let i = 0; i < retryList.length; i++) {
    const { name, slug } = retryList[i];
    console.log(`[${i+1}/${retryList.length}] ${name} (slug: ${slug})`);

    try {
      const r = await ws._eval(`(async()=>{
        const resp = await fetch('/patients/history/${slug}', { credentials:'include' });
        if (resp.status === 404) return JSON.stringify({ status: 404 });
        const html = await resp.text();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const all = Array.from(doc.querySelectorAll('a[href]')).map(a => a.getAttribute('href'));
        const evo = [...new Set(all.filter(h => /\\/evolutions\\/edit\\//.test(h)))];
        return JSON.stringify({ status: resp.status, count: evo.length });
      })()`);
      const result = JSON.parse(r.result.result.value);

      if (result.status === 404 || !result.count) {
        console.log(`   → Nenhuma evolução (status ${result.status})`);
        failTotal++;
        continue;
      }

      console.log(`   → ${result.count} evoluções. Extraindo...`);
      const allLinks = await ws._eval(`(async()=>{
        const resp = await fetch('/patients/history/${slug}', { credentials:'include' });
        const html = await resp.text();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const all = Array.from(doc.querySelectorAll('a[href]')).map(a => a.getAttribute('href'));
        return JSON.stringify([...new Set(all.filter(h => /\\/evolutions\\/edit\\//.test(h)))]);
      })()`);
      const links = JSON.parse(allLinks.result.result.value);

      const evals = [];
      for (const href of links) {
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
          const evolutionHtml = get('evolution') || '';
          evals.push({
            evolution_id: href.split('/').pop(),
            contact_id: get('appointment_id'),
            date: get('date'),
            start: get('start'),
            url,
            professional: extractProfessional(htmlToText(evolutionHtml)),
            evolution_html: evolutionHtml,
            evolution_text: htmlToText(evolutionHtml)
          });
        } catch(e) { console.error(`     evol ${href.split('/').pop()}: FALHA ${e.message||e}`); }
      }
      okTotal += evals.length;
      fs.writeFileSync(path.join(OUTDIR, `${slug}.json`), JSON.stringify({ slug, name, count: evals.length, evaluations: evals }, null, 2));
      console.log(`   ✅ ${evals.length} evoluções salvas.`);
    } catch (e) {
      console.error(`   ✗ ERRO: ${e.message||e}`);
      failTotal++;
    }
  }
  console.log(`\n[${new Date().toISOString()}] FIM. Extraídas: ${okTotal} | Falhas: ${failTotal}`);
  ws.close();
}
main().catch(e => { console.error('ERRO FATAL:', e.stack||e.message); process.exit(1); });
