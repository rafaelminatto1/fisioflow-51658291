#!/usr/bin/env node
/**
 * Extração clínica ZenFisio → JSON para paciente específico (Flavia Bastos).
 * 
 * PRE-REQUISITO: Chrome aberto com remote debugging:
 *   chrome.exe --remote-debugging-port=9222 --user-data-dir="C:\temp\chrome-zenfisio"
 *   (logar no ZenFisio antes de rodar)
 * 
 * Uso:
 *   node extract-flavia-clinical.cjs --contact-id=4714535 --slug=flavia-bastos-dos-santos --out-dir=./data/flavia-clinical
 */

const fs = require('fs/promises');
const path = require('path');
const CDP = require('chrome-remote-interface');

const PORT = Number(process.env.CDP_PORT || 9222);

async function evalJs(client, expression, timeout = 120000) {
  const r = await client.Runtime.evaluate({ expression, awaitPromise: true, returnByValue: true, timeout });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text || 'erro JS');
  return r.result.value;
}

function cleanText(value) {
  return String(value ?? '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&/gi, '&')
    .replace(/&ccedil;/gi, 'ç')
    .replace(/&atilde;/gi, 'ã')
    .replace(/&eacute;/gi, 'é')
    .replace(/&oacute;/gi, 'ó')
    .replace(/&iacute;/gi, 'í')
    .replace(/&aacute;/gi, 'á')
    .replace(/&ecirc;/gi, 'ê')
    .replace(/&otilde;/gi, 'õ')
    .replace(/&uacute;/gi, 'ú')
    .replace(/<br\s*\/?\s*>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

async function main() {
  const args = process.argv.slice(2);
  const contactId = args.find(a => a.startsWith('--contact-id='))?.split('=')[1];
  const slug = args.find(a => a.startsWith('--slug='))?.split('=')[1];
  const outDir = args.find(a => a.startsWith('--out-dir='))?.split('=')[1] || 'scripts/zenfisio-scraper/data/flavia-clinical';

  if (!contactId || !slug) {
    console.error('Uso: node extract-flavia-clinical.cjs --contact-id=4714535 --slug=flavia-bastos-dos-santos --out-dir=./data/flavia-clinical');
    process.exit(1);
  }

  await fs.mkdir(outDir, { recursive: true });

  console.log(`[${new Date().toISOString()}] Conectando ao CDP na porta ${PORT}...`);
  const targets = await CDP.List({ port: PORT });
  const target = targets.find((t) => t.type === 'page' && t.url.includes('app.zenfisio.com')) ?? targets.find((t) => t.type === 'page');
  if (!target) throw new Error('Aba ZenFisio não encontrada. Abra o ZenFisio no Chrome antes de rodar.');
  const client = await CDP({ target, port: PORT });
  await client.Runtime.enable();

  // 1) Pega links de avaliação do histórico do paciente
  console.log(`[${new Date().toISOString()}] Buscando avaliações para ${slug} (contact_id=${contactId})...`);
  const historyResult = await evalJs(client, `(async()=>{
    const url='/patients/history/${slug}';
    const r=await fetch(url,{credentials:'include'});
    const html=await r.text();
    const linkRe=new RegExp('href=[\"\\\\']([^\"\\\\']*/evaluations/edit/(\\\\d+)[^\"\\\\']*)[\"\\\\']','gi');
    const links=[...html.matchAll(linkRe)].map(m=>({url:m[1], id:m[2]}));
    return {status:r.status, title:(html.match(/<title[^>]*>([^<]+)/i)||[])[1]||'', links};
  })()`);

  if (!historyResult.links?.length) {
    console.log('Nenhuma avaliação encontrada no histórico.');
    await client.close();
    return;
  }

  const evalLinks = historyResult.links.map(l => ({ ...l, contact_id: contactId, slug }));
  console.log(`[${new Date().toISOString()}] ${evalLinks.length} avaliações encontradas.`);

  // 2) Extrai cada avaliação
  const evaluations = [];
  const failures = [];

  for (let i = 0; i < evalLinks.length; i++) {
    const link = evalLinks[i];
    try {
      const result = await evalJs(client, `(async()=>{
        const url=${JSON.stringify(link.url)};
        const r=await fetch(url,{credentials:'include'});
        const html=await r.text();
        const doc=new DOMParser().parseFromString(html,'text/html');
        function text(el){return (el?.textContent||'').replace(/\u00a0/g,' ').replace(/\s+/g,' ').trim();}
        function labelFor(el){
          const id=el.getAttribute('id');
          if(id){ const lab=doc.querySelector('label[for=\"'+CSS.escape(id)+'\"]'); if(lab) return text(lab); }
          const parent=el.closest('.form-group,.checkbox,.radio,div');
          const lab=parent?.querySelector('label');
          if(lab) return text(lab);
          return el.getAttribute('name')||id||'';
        }
        const fields=[];
        for(const el of Array.from(doc.querySelectorAll('textarea,input,select'))){
          const name=el.getAttribute('name')||el.getAttribute('id')||'';
          if(!name || ['_token','user_audio','google_event_id','more_procedures','more_procedures_clear','more_procedures_launch_financial'].includes(name)) continue;
          let value='';
          const tag=el.tagName.toLowerCase();
          const type=(el.getAttribute('type')||'').toLowerCase();
          if(tag==='textarea') value=el.value||el.textContent||'';
          else if(tag==='select') value=Array.from(el.selectedOptions||[]).map(o=>text(o)).filter(Boolean).join('; ');
          else if(type==='checkbox'||type==='radio') { if(!el.checked) continue; value=el.value||'sim'; const lab=text(el.closest('label'))||labelFor(el); if(lab) value=lab; }
          else if(type==='file'||type==='hidden') { if(['appointment_id','contact','date','start','end'].includes(name)) value=el.value||''; else continue; }
          else value=el.value||'';
          value=value.replace(/\u00a0/g,' ').trim();
          if(!value) continue;
          fields.push({name,id:el.getAttribute('id')||'',label:labelFor(el),value});
        }
        const title=(doc.querySelector('title')?.textContent||'').trim();
        return {status:r.status, finalUrl:r.url, title, fields};
      })()`);
      evaluations.push({ ...link, ...result });
      console.log(`  [${i+1}/${evalLinks.length}] ${link.evaluation_id}: ${result.fields.length} campos`);
    } catch (error) {
      failures.push({ ...link, error: error.message });
      console.error(`  [${i+1}/${evalLinks.length}] FALHA ${link.evaluation_id}: ${error.message}`);
    }
  }

  // 3) Salva
  const payload = {
    extractedAt: new Date().toISOString(),
    contact_id: contactId,
    slug,
    evaluations,
    failures
  };

  await fs.writeFile(path.join(outDir, 'evaluations.json'), JSON.stringify(payload, null, 2));
  console.log(`[${new Date().toISOString()}] Salvo em ${path.join(outDir, 'evaluations.json')}`);
  console.log(`Sucesso: ${evaluations.length}, Falhas: ${failures.length}`);

  await client.close();
}

main().catch(async (error) => {
  console.error(error.stack || error.message || String(error));
  process.exit(1);
});