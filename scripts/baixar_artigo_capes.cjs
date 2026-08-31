// Script para acessar portal CAPES/Periódicos USP e baixar artigo via DOI
// Uso: node scripts/baixar_artigo_capes.cjs

const fs = require('fs');
const https = require('https');
const http = require('http');
const { URL } = require('url');

const USER = '17569246';
const PASS = '@Fisioterapia2022';
const EMAIL = 'rafael.minatto@usp.br';

const DOI = '10.1016/j.knee.2026.104565';
const PMID = '42476040';

// Cookies jar simples
const cookies = {};

function parseCookies(header) {
  if (!header) return;
  const parts = header.split(',');
  for (const part of parts) {
    const [cookie] = part.split(';');
    const [name, value] = cookie.split('=');
    if (name && value) cookies[name.trim()] = value.trim();
  }
}

function getCookieHeader() {
  return Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join('; ');
}

function request(options, postData = null) {
  return new Promise((resolve, reject) => {
    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        if (res.headers['set-cookie']) parseCookies(res.headers['set-cookie'].join(','));
        resolve({ status: res.statusCode, headers: res.headers, data });
      });
    });
    req.on('error', reject);
    if (postData) req.write(postData);
    req.end();
  });
}

async function loginCapes() {
  console.log('1. Acessando portal CAPES...');
  const r1 = await request({ hostname: 'www.periodicos.capes.gov.br', path: '/', method: 'GET' });
  console.log(`   Status: ${r1.status}`);

  // O portal usa SAML/CAFe - redireciona para login USP
  // Vamos tentar a rota de autenticação via CAFe
  console.log('2. Tentando rota de login CAFe/USP...');
  
  // O login CAFe geralmente está em https://csp.capes.gov.br/idp/profile/SAML2/Redirect/SSO
  // Mas precisa do entityID do serviço
  // Tentar acessar o artigo direto via DOI redirecionado para CAPES
}

async function tentarViaProxy() {
  // Tentar via proxy da USP - geralmente https://periodicos.capes.gov.br/proxy/...
  // Ou via ezproxy
  console.log('Tentando acessar via ezproxy USP...');
  
  // URL do artigo via Elsevier
  const artigoUrl = `https://doi.org/${DOI}`;
  
  // Tentar com headers de instituição
  const opts = {
    hostname: 'doi.org',
    path: `/${DOI}`,
    method: 'GET',
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    }
  };
  
  const r = await request(opts);
  console.log(`DOI redirect status: ${r.status}`);
  console.log(`Location: ${r.headers.location}`);
  
  // Seguir redirects
  let location = r.headers.location;
  let current = r;
  let hops = 0;
  while (location && hops < 10) {
    hops++;
    const u = new URL(location);
    const isHttps = u.protocol === 'https:';
    const client = isHttps ? https : http;
    
    current = await new Promise((resolve, reject) => {
      const req = client.request({
        hostname: u.hostname,
        path: u.pathname + u.search,
        method: 'GET',
        headers: { 'User-Agent': opts.headers['User-Agent'], 'Cookie': getCookieHeader() }
      }, (res) => {
        let data = '';
        res.on('data', c => data += c);
        res.on('end', () => {
          if (res.headers['set-cookie']) parseCookies(res.headers['set-cookie'].join(','));
          resolve({ status: res.statusCode, headers: res.headers, data });
        });
      });
      req.on('error', reject);
      req.end();
    });
    
    console.log(`  Hop ${hops}: ${current.status} -> ${location}`);
    if (current.headers.location) location = current.headers.location;
    else break;
  }
  
  // Verificar se chegou no Elsevier
  if (current.data.includes('thekneejournal') || current.data.includes('elsevier') || current.data.includes('sciencedirect')) {
    console.log('\nChegou no site Elsevier. Tentando baixar PDF...');
    
    // Tentar URL direta do PDF
    const pdfUrl = `https://www.sciencedirect.com/science/article/pii/S0968016026002450/pdfft?md5=...`;
    // Na verdade precisa do token md5 que vem na página
  }
}

async function tentarBuscaDireta() {
  // Tentar buscar no Google Scholar / Sci-Hub não é ético
  // Tentar Europe PMC para full text
  console.log('\n3. Tentando Europe PMC para full text livre...');
  const r = await request({
    hostname: 'europepmc.org',
    path: `/article/MED/${PMID}`,
    method: 'GET',
    headers: { 'User-Agent': 'Mozilla/5.0' }
  });
  console.log(`Europe PMC status: ${r.status}`);
  
  if (r.data.includes('Free full text') || r.data.includes('PMCID')) {
    console.log('TEM TEXTO LIVRE no Europe PMC!');
    // Extrair link
    const match = r.data.match(/href="([^"]*fulltext[^"]*)"/);
    if (match) console.log('Link:', match[1]);
  } else {
    console.log('Sem texto livre no Europe PMC (artigo muito novo)');
  }
}

async function main() {
  await loginCapes();
  await tentarViaProxy();
  await tentarBuscaDireta();
}

main().catch(console.error);