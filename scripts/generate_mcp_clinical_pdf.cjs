const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

function getImageBase64(filePath) {
  if (fs.existsSync(filePath)) {
    const bitmap = fs.readFileSync(filePath);
    return `data:image/png;base64,${bitmap.toString('base64')}`;
  }
  return '';
}

async function generatePDF() {
  const screenshotsDir = path.resolve(__dirname, '../screenshots');
  const tabsDir = path.resolve(screenshotsDir, 'tabs');

  const imgExercises = getImageBase64(path.join(screenshotsDir, 'real_02_exercises_library.png'));
  const imgWiki = getImageBase64(path.join(screenshotsDir, 'real_04_wiki_evidence.png'));
  const imgJournalClub = getImageBase64(path.join(screenshotsDir, 'real_05_journal_club.png'));
  const imgIACentral = getImageBase64(path.join(screenshotsDir, 'real_06_ia_central.png'));
  const imgSearchAI = getImageBase64(path.join(tabsDir, 'tab-3-search-ai.png'));

  const htmlContent = `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>FisioFlow — Manual e Guia Visual do MCP Clínico</title>
  <style>
    @page {
      size: A4;
      margin: 12mm 14mm 12mm 14mm;
    }
    * {
      box-sizing: border-box;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    }
    body {
      color: #0f172a;
      line-height: 1.45;
      font-size: 10pt;
      margin: 0;
      padding: 0;
      background: #ffffff;
    }
    .header {
      border-bottom: 2.5px solid #0284c7;
      padding-bottom: 8px;
      margin-bottom: 14px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
    }
    .header h1 {
      margin: 0;
      color: #0369a1;
      font-size: 17pt;
      font-weight: 800;
      letter-spacing: -0.5px;
    }
    .header .subtitle {
      color: #475569;
      font-size: 9pt;
      margin-top: 2px;
      font-weight: 600;
    }
    .badge-top {
      background: #0284c7;
      color: #ffffff;
      padding: 3px 8px;
      border-radius: 4px;
      font-size: 7.5pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .badge-sub {
      background: #f1f5f9;
      color: #334155;
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 7.5pt;
      font-weight: 600;
      border: 1px solid #cbd5e1;
      display: inline-block;
      margin-right: 4px;
    }
    h2 {
      color: #0f172a;
      font-size: 12pt;
      font-weight: 700;
      margin-top: 14px;
      margin-bottom: 8px;
      border-left: 4px solid #0284c7;
      padding-left: 8px;
    }
    h3 {
      color: #1e293b;
      font-size: 10.5pt;
      font-weight: 700;
      margin-top: 10px;
      margin-bottom: 4px;
    }
    p {
      margin-top: 0;
      margin-bottom: 8px;
      text-align: justify;
    }
    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      margin-bottom: 10px;
    }
    .card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 8px 12px;
    }
    .card-highlight {
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      border-left: 4px solid #16a34a;
      border-radius: 6px;
      padding: 8px 12px;
      margin-bottom: 10px;
    }
    .tool-box {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-left: 3.5px solid #0284c7;
      border-radius: 5px;
      padding: 6px 10px;
      margin-bottom: 8px;
    }
    .tool-name {
      font-family: ui-monospace, Menlo, Monaco, Consolas, monospace;
      font-weight: 700;
      color: #0369a1;
      font-size: 9.5pt;
    }
    .tool-desc {
      font-size: 8.5pt;
      color: #334155;
      margin-top: 2px;
      margin-bottom: 0;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 8px 0;
      font-size: 8.5pt;
    }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 5px 8px;
      text-align: left;
    }
    th {
      background: #f1f5f9;
      color: #1e293b;
      font-weight: 700;
    }
    .annotated-frame {
      position: relative;
      border: 1.5px solid #cbd5e1;
      border-radius: 6px;
      overflow: hidden;
      margin-top: 6px;
      margin-bottom: 6px;
      background: #000;
    }
    .annotated-img {
      width: 100%;
      display: block;
    }
    .callout-list {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
      margin-top: 8px;
      margin-bottom: 10px;
    }
    .callout-item {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 5px;
      padding: 6px 8px;
      font-size: 8.5pt;
    }
    .callout-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: #dc2626;
      color: white;
      font-weight: 800;
      font-size: 8pt;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      margin-right: 5px;
    }
    .callout-badge.blue {
      background: #0284c7;
    }
    .callout-badge.green {
      background: #16a34a;
    }
    .callout-badge.purple {
      background: #7c3aed;
    }
    .callout-title {
      font-weight: 700;
      color: #0f172a;
    }
    .page-break {
      page-break-after: always;
    }
    .footer {
      font-size: 7.5pt;
      color: #64748b;
      border-top: 1px solid #e2e8f0;
      padding-top: 6px;
      margin-top: 14px;
      display: flex;
      justify-content: space-between;
    }
    .arrow-pointer {
      color: #dc2626;
      font-weight: 800;
    }
  </style>
</head>
<body>

  <!-- ==================== PÁGINA 1 ==================== -->
  <div class="header">
    <div>
      <h1>FisioFlow Intelligence</h1>
      <div class="subtitle">Manual Operacional do MCP Clínico & Prática Baseada em Evidências (EBP)</div>
    </div>
    <div>
      <span class="badge-top">Produção • moocafisio.com.br</span>
    </div>
  </div>

  <h2>1. O que é o Nosso Servidor MCP Clínico?</h2>
  <p>
    O <strong>Servidor MCP Clínico do FisioFlow</strong> (<em>Model Context Protocol</em>) é uma infraestrutura de inteligência padronizada que conecta de forma determinística os prontuários da clínica, as bases biomédicas mundiais (PubMed, CrossRef) e os modelos de IA clínica (Llama 3.3 70B Fast).
  </p>
  <p>
    Diferente de um simples "chat de inteligência artificial genérico", o servidor MCP funciona como uma extensão técnica do fisioterapeuta: ele executa funções auditáveis, calcula dosagens exatas de sobrecarga muscular, valida questionários padronizados e gera condutas com <strong>Row Level Security (RLS)</strong> no banco Neon Postgres.
  </p>

  <div class="card-highlight">
    <strong>⚡ Arquitetura 100% Serverless Cloudflare + Neon (São Paulo - GRU):</strong>
    <div style="font-size: 8.5pt; margin-top: 4px;">
      • <strong>Latência Ultrabaixa:</strong> Respostas em menos de 25ms direto na edge de São Paulo.<br/>
      • <strong>Segurança & LGPD:</strong> Nenhum dado sensível de paciente (PII) é enviado para servidores de terceiros.<br/>
      • <strong>Integração Universal:</strong> Acessível no web app, mobile, WhatsApp e em agentes externos de IA.
    </div>
  </div>

  <h2>2. Catálogo de Ferramentas MCP Clínicas (/api/mcp)</h2>

  <div class="tool-box">
    <div class="tool-name">🛠️ fisioflow_search_clinical_evidence</div>
    <div class="tool-desc">
      Busca diretrizes clínicas (CPGs), consensos institucionais e ensaios clínicos da literatura. Devolve dosagens de exercícios, níveis de evidência e contraindicações formais para apoio à decisão.
    </div>
  </div>

  <div class="tool-box">
    <div class="tool-name">🛠️ fisioflow_translate_evidence_to_protocol</div>
    <div class="tool-desc">
      Motor de <em>Knowledge-to-Action</em>: traduz artigos científicos em protocolos de exercícios com 3 fases evolutivas (Fase 1: Analgesia & Isometria; Fase 2: Força & HSR; Fase 3: Pliometria & Retorno ao Esporte).
    </div>
  </div>

  <div class="tool-box">
    <div class="tool-name">🛠️ fisioflow_generate_patient_education</div>
    <div class="tool-desc">
      Gera cartilhas empáticas em linguagem simples baseadas em <em>Neurociência da Dor</em>. Desmistifica crenças limitantes de exames de imagem e gera texto pronto com 1 clique para envio no WhatsApp.
    </div>
  </div>

  <div class="tool-box">
    <div class="tool-name">🛠️ fisioflow_calculate_prom_score</div>
    <div class="tool-desc">
      Calcula índices validados em fisioterapia (DASH, LEFS, Oswestry, Roland-Morris, SPADI, IKDC), compara com a avaliação inicial e afere se a melhora atingiu o MCID (Diferença Mínima Clinicamente Importante).
    </div>
  </div>

  <h2>3. Visão Geral da Central de Inteligência em Produção</h2>
  <div class="annotated-frame">
    ${imgIACentral ? `<img class="annotated-img" src="${imgIACentral}" alt="Central de Inteligência" />` : ''}
  </div>
  <p style="font-size: 8pt; color: #64748b; margin-top: 2px;">
    <strong>Figura 1:</strong> Central de Inteligência Clínica integrada no FisioFlow em produção (moocafisio.com.br/inteligencia).
  </p>

  <div class="footer">
    <span>FisioFlow — Sistema de Gestão & Inteligência Clínica</span>
    <span>Página 1 de 4</span>
  </div>

  <div class="page-break"></div>

  <!-- ==================== PÁGINA 2 ==================== -->
  <div class="header">
    <div>
      <h1>Guia Visual Anotado: Wiki & Journal Club</h1>
      <div class="subtitle">Estudo em Equipe, Votação de Relevância e Síntese de Consensos Clínicos</div>
    </div>
    <div>
      <span class="badge-top">Rota /wiki</span>
    </div>
  </div>

  <h2>4. Workspace de Evidências & Discussão em Equipe</h2>
  <p>
    A tela da <strong>Wiki Clínica</strong> unifica a busca científica na literatura mundial com o registro de consensos da equipe. Abaixo estão destacados os principais componentes e como operá-los no dia a dia:
  </p>

  <div class="annotated-frame">
    ${imgWiki ? `<img class="annotated-img" src="${imgWiki}" alt="Wiki e Evidências" />` : ''}
  </div>

  <div class="callout-list">
    <div class="callout-item">
      <span class="callout-badge blue">①</span>
      <span class="callout-title">Busca de Evidências Científicas:</span>
      <p style="margin:2px 0 0 0;">Campo de pesquisa direta conectada ao PubMed e CrossRef com filtros de CPGs, Revisões e RCTs.</p>
    </div>
    <div class="callout-item">
      <span class="callout-badge green">②</span>
      <span class="callout-title">Botão "Traduzir em Protocolo":</span>
      <p style="margin:2px 0 0 0;">Aciona a IA para transformar os dados do artigo em protocolo prescritível com séries e repetições.</p>
    </div>
    <div class="callout-item">
      <span class="callout-badge purple">③</span>
      <span class="callout-title">Cartilha Paciente / WhatsApp:</span>
      <p style="margin:2px 0 0 0;">Converte a evidência em texto educativo e empático pronto para envio no WhatsApp da clínica.</p>
    </div>
    <div class="callout-item">
      <span class="callout-badge">④</span>
      <span class="callout-title">Aba Journal Club da Clínica:</span>
      <p style="margin:2px 0 0 0;">Espaço onde os fisioterapeutas discutem artigos em reuniões clínicas e votam sua relevância.</p>
    </div>
  </div>

  <h2>5. Painel de Votação e Consenso da Equipe (Journal Club)</h2>
  <div class="annotated-frame">
    ${imgJournalClub ? `<img class="annotated-img" src="${imgJournalClub}" alt="Journal Club" />` : ''}
  </div>

  <div class="card" style="margin-top: 6px; font-size: 8.5pt;">
    <strong>Como funciona a votação em equipe:</strong><br/>
    • <span class="arrow-pointer">➤</span> <strong>Votação Tátil:</strong> Cada profissional vota se o artigo deve ser adotado na clínica (<em>Relevante</em>, <em>Adaptar</em> ou <em>Não Aplicável</em>).<br/>
    • <span class="arrow-pointer">➤</span> <strong>Síntese de Consenso:</strong> O modelo Llama 3.3 70B consolida os comentários e gera a <em>Diretriz Institucional</em> oficial, que fica salva no banco Neon sob RLS para consulta rápida por qualquer fisioterapeuta durante o atendimento.
  </div>

  <div class="footer">
    <span>FisioFlow — Sistema de Gestão & Inteligência Clínica</span>
    <span>Página 2 de 4</span>
  </div>

  <div class="page-break"></div>

  <!-- ==================== PÁGINA 3 ==================== -->
  <div class="header">
    <div>
      <h1>Guia Visual Anotado: Biblioteca de Exercícios & 1RM</h1>
      <div class="subtitle">Seletor Anatômico Rápido, Calculadora Científica de Sobrecarga e Comparador</div>
    </div>
    <div>
      <span class="badge-top">Rota /exercises</span>
    </div>
  </div>

  <h2>6. Biblioteca de Exercícios com Filtro Anatômico Rápido</h2>
  <p>
    A tela da **Biblioteca de Exercícios** foi modernizada para permitir que o fisioterapeuta encontre, compare e prescreva exercícios em segundos, com precisão biomecânica.
  </p>

  <div class="annotated-frame">
    ${imgExercises ? `<img class="annotated-img" src="${imgExercises}" alt="Biblioteca de Exercícios" />` : ''}
  </div>

  <div class="callout-list">
    <div class="callout-item">
      <span class="callout-badge blue">①</span>
      <span class="callout-title">Seletor Anatômico Tátil:</span>
      <p style="margin:2px 0 0 0;">Botões táteis por articulação (Ombro, Joelho, Coluna, Quadril, Tornozelo, Cervical) com contadores dinâmicos.</p>
    </div>
    <div class="callout-item">
      <span class="callout-badge green">②</span>
      <span class="callout-title">Calculadora Clínica de 1RM:</span>
      <p style="margin:2px 0 0 0;">Cálculo de sobrecarga por Brzycki e Epley com definição automática de zonas terapêuticas.</p>
    </div>
    <div class="callout-item">
      <span class="callout-badge purple">③</span>
      <span class="callout-title">Comparador Lado a Lado:</span>
      <p style="margin:2px 0 0 0;">Selecione até 3 exercícios para comparar ativação muscular e facilidade domiciliar (<em>Home-Friendly</em>).</p>
    </div>
    <div class="callout-item">
      <span class="callout-badge">④</span>
      <span class="callout-title">Busca Semântica Multilíngue:</span>
      <p style="margin:2px 0 0 0;">Pesquisa inteligente que compreende termos em Português e Inglês e sinônimos clínicos.</p>
    </div>
  </div>

  <h2>7. Tabela de Zonas Terapêuticas da Calculadora de Carga</h2>
  <table>
    <thead>
      <tr>
        <th>Zona Terapêutica</th>
        <th>Faixa de Carga (% 1RM)</th>
        <th>Volume Sugerido</th>
        <th>Objetivo Clínico Primário</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Isometria Analgésica</strong></td>
        <td>65% – 75% MVC</td>
        <td>4 a 5 séries de 45s sustentado</td>
        <td>Inibição cortical da dor e alívio imediato em tendinopatias.</td>
      </tr>
      <tr>
        <td><strong>Heavy Slow Resistance (HSR)</strong></td>
        <td>75% – 85% 1RM</td>
        <td>3 a 4 séries de 6 a 8 reps (3s/3s)</td>
        <td>Remodelamento de colágeno e rigidez tendínea.</td>
      </tr>
      <tr>
        <td><strong>Hipertrofia & Força Geral</strong></td>
        <td>65% – 80% 1RM</td>
        <td>3 a 4 séries de 8 a 12 reps</td>
        <td>Ganho de trofismo e torque articular pós-imobilização.</td>
      </tr>
      <tr>
        <td><strong>Resistência & Controle Motor</strong></td>
        <td>40% – 55% 1RM</td>
        <td>2 a 3 séries de 15 a 20 reps</td>
        <td>Estabilidade escapular, controle lombopélvico e reeducação motora.</td>
      </tr>
    </tbody>
  </table>

  <div class="footer">
    <span>FisioFlow — Sistema de Gestão & Inteligência Clínica</span>
    <span>Página 3 de 4</span>
  </div>

  <div class="page-break"></div>

  <!-- ==================== PÁGINA 4 ==================== -->
  <div class="header">
    <div>
      <h1>Casos Clínicos Reais & Fluxo no Atendimento</h1>
      <div class="subtitle">Exemplos Práticos de Aplicação do MCP no Dia a Dia da Clínica</div>
    </div>
    <div>
      <span class="badge-top">Prática Clínica</span>
    </div>
  </div>

  <h2>8. Cenários Clínicos Passo a Passo</h2>

  <div class="card" style="margin-bottom: 10px;">
    <h3 style="color:#0369a1; margin-top:0;">Caso 1: Atleta de Vôlei com Tendinopatia Patelar Recalcitrante</h3>
    <p style="font-size: 8.5pt;">
      <strong>1. Consulta MCP:</strong> Durante a avaliação, o fisioterapeuta abre o chat e pergunta: <em>"Qual o protocolo de HSR recomendado para tendão patelar?"</em>.<br/>
      <strong>2. Resposta Rápida:</strong> A ferramenta <code>fisioflow_search_clinical_evidence</code> traz o protocolo de Rio et al. com isometria a 70% MVC para analgesia antes do treino.<br/>
      <strong>3. Dosagem 1RM:</strong> Na <em>Calculadora de 1RM</em>, insere o Leg Press unilateral (80kg x 6 reps, RIR 1). O sistema calcula a carga exata de 78kg para a sessão de HSR.<br/>
      <strong>4. Cartilha WhatsApp:</strong> A ferramenta <code>fisioflow_generate_patient_education</code> gera uma mensagem para o atleta explicando que a dor leve durante o exercício é segura e necessária para o remodelamento tendíneo.
    </p>
  </div>

  <div class="card" style="margin-bottom: 10px;">
    <h3 style="color:#0369a1; margin-top:0;">Caso 2: Paciente com Lombalgia Crônica e Cinesiofobia</h3>
    <p style="font-size: 8.5pt;">
      <strong>1. Avaliação de PROMs:</strong> O paciente preenche o questionário Roland-Morris. A ferramenta <code>fisioflow_calculate_prom_score</code> calcula score de 16/24 (incapacidade moderada a alta).<br/>
      <strong>2. Desmistificação:</strong> O paciente tem medo de dobrar a coluna por ter laudo de "discopatia degenerativa". O MCP gera a cartilha educativa: <em>"A coluna humana é uma das estruturas mais fortes do corpo. Desgastes naturais no exame são semelhantes a cabelos brancos na pele e não significam fragilidade."</em><br/>
      <strong>3. Reavaliação:</strong> Após 8 semanas, novo escore Roland-Morris cai para 5/24 (redução de 11 pontos, superando o MCID de 5 pontos com melhora clinicamente significativa).
    </p>
  </div>

  <h2>9. Checklist de Conformidade & Boas Práticas da Clínica</h2>
  <div class="grid-2">
    <div class="card">
      <strong>🔒 Segurança e LGPD</strong>
      <ul style="font-size: 8pt; margin: 4px 0 0 0; padding-left: 14px;">
        <li>Multi-tenant estrito com RLS no Neon Postgres.</li>
        <li>Nenhum identificador do paciente (CPF, nome) é logado em texto puro.</li>
        <li>Conexões criptografadas de ponta a ponta (TLS 1.3).</li>
      </ul>
    </div>
    <div class="card">
      <strong>📊 Excelência Clínica</strong>
      <ul style="font-size: 8pt; margin: 4px 0 0 0; padding-left: 14px;">
        <li>Padronização de condutas entre todos os fisioterapeutas.</li>
        <li>Uso de instrumentos validados e cálculo de MCID.</li>
        <li>Comunicação empática centrada no paciente.</li>
      </ul>
    </div>
  </div>

  <div class="footer">
    <span>FisioFlow — Sistema de Gestão & Inteligência Clínica</span>
    <span>Página 4 de 4</span>
  </div>

</body>
</html>
  `;

  const browser = await chromium.launch({
    channel: 'msedge',
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setContent(htmlContent, { waitUntil: 'load' });

  const outputPath = path.resolve(__dirname, '../FisioFlow_Guia_MCP_Clinico.pdf');
  await page.pdf({
    path: outputPath,
    format: 'A4',
    printBackground: true,
    margin: {
      top: '10mm',
      bottom: '10mm',
      left: '10mm',
      right: '10mm'
    }
  });

  await browser.close();
  console.log(`PDF aprimorado e detalhado gerado com sucesso em: ${outputPath}`);
}

generatePDF().catch(err => {
  console.error('Erro ao gerar PDF:', err);
  process.exit(1);
});
