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

  const imgExercises = getImageBase64(path.join(screenshotsDir, 'final_exercises_library.png'));
  const imgWiki = getImageBase64(path.join(screenshotsDir, 'final_wiki_evidence.png'));
  const imgJournalClub = getImageBase64(path.join(screenshotsDir, 'final_wiki_journal_club.png'));
  const imgIACentral = getImageBase64(path.join(screenshotsDir, 'final_ia_central.png'));

  const htmlContent = `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>FisioFlow — Manual e Guia Visual do MCP Clínico</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 0;
    }
    * {
      box-sizing: border-box;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    }
    body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #0f172a;
      -webkit-print-color-adjust: exact;
    }
    .page {
      width: 210mm;
      height: 297mm;
      max-height: 297mm;
      padding: 12mm 15mm 10mm 15mm;
      box-sizing: border-box;
      page-break-after: always;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .page:last-child {
      page-break-after: avoid;
    }
    .header {
      border-bottom: 2.5px solid #0284c7;
      padding-bottom: 6px;
      margin-bottom: 10px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
    }
    .header h1 {
      margin: 0;
      color: #0369a1;
      font-size: 16pt;
      font-weight: 800;
      letter-spacing: -0.4px;
    }
    .header .subtitle {
      color: #475569;
      font-size: 8.5pt;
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
    h2 {
      color: #0f172a;
      font-size: 11pt;
      font-weight: 700;
      margin-top: 10px;
      margin-bottom: 6px;
      border-left: 3.5px solid #0284c7;
      padding-left: 8px;
    }
    p {
      margin-top: 0;
      margin-bottom: 6px;
      text-align: justify;
      font-size: 8.8pt;
      line-height: 1.4;
    }
    .card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 8px 12px;
      margin-bottom: 8px;
    }
    .card-highlight {
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      border-left: 3.5px solid #16a34a;
      border-radius: 6px;
      padding: 8px 12px;
      margin-bottom: 8px;
    }
    .tool-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
      margin-bottom: 8px;
    }
    .tool-box {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-left: 3px solid #0284c7;
      border-radius: 5px;
      padding: 6px 9px;
    }
    .tool-name {
      font-family: ui-monospace, Menlo, Monaco, Consolas, monospace;
      font-weight: 700;
      color: #0369a1;
      font-size: 8.5pt;
    }
    .tool-desc {
      font-size: 7.8pt;
      color: #334155;
      margin-top: 2px;
      margin-bottom: 0;
      line-height: 1.3;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 8px 0;
      font-size: 8.2pt;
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
      border: 1.5px solid #cbd5e1;
      border-radius: 6px;
      overflow: hidden;
      margin-top: 6px;
      margin-bottom: 8px;
      background: #f8fafc;
      box-shadow: 0 2px 4px rgba(0,0,0,0.06);
    }
    .annotated-img {
      width: 100%;
      height: auto;
      display: block;
    }
    .callout-list {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
      margin-top: 6px;
      margin-bottom: 6px;
    }
    .callout-item {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 5px;
      padding: 6px 8px;
      font-size: 8pt;
      line-height: 1.3;
    }
    .callout-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: #dc2626;
      color: white;
      font-weight: 800;
      font-size: 7.5pt;
      width: 17px;
      height: 17px;
      border-radius: 50%;
      margin-right: 5px;
    }
    .callout-badge.blue { background: #0284c7; }
    .callout-badge.green { background: #16a34a; }
    .callout-badge.purple { background: #7c3aed; }
    .callout-title {
      font-weight: 700;
      color: #0f172a;
    }
    .footer {
      font-size: 7.5pt;
      color: #64748b;
      border-top: 1px solid #e2e8f0;
      padding-top: 4px;
      display: flex;
      justify-content: space-between;
    }
    .arrow-pointer {
      color: #dc2626;
      font-weight: 800;
    }
    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }
  </style>
</head>
<body>

  <!-- ==================== PÁGINA 1 ==================== -->
  <div class="page">
    <div>
      <div class="header">
        <div>
          <h1>FisioFlow Intelligence</h1>
          <div class="subtitle">Manual Operacional: Servidor MCP Clínico & Prática Baseada em Evidências</div>
        </div>
        <div>
          <span class="badge-top">Produção • moocafisio.com.br</span>
        </div>
      </div>

      <h2>1. Arquitetura do Servidor MCP Clínico (/api/mcp)</h2>
      <p>
        O <strong>Servidor MCP Clínico do FisioFlow</strong> (<em>Model Context Protocol</em>) é uma infraestrutura determinística e padronizada que conecta os prontuários de fisioterapia da clínica às bases biomédicas mundiais (PubMed, CrossRef) e a modelos de IA clínica de última geração (Llama 3.3 70B Fast).
      </p>

      <div class="card-highlight">
        <strong>⚡ Infraestrutura 100% Serverless Cloudflare + Neon (São Paulo - GRU):</strong>
        <div style="font-size: 8.2pt; margin-top: 3px;">
          • <strong>Latência Ultrabaixa:</strong> Respostas em menos de 25ms direto na edge de São Paulo.<br/>
          • <strong>Segurança LGPD & RLS:</strong> Row Level Security no Neon Postgres garantindo isolamento total de dados.<br/>
          • <strong>Universalidade:</strong> Acionável no Web App, Mobile e automações de WhatsApp.
        </div>
      </div>

      <h2>2. Catálogo de Ferramentas MCP Clínicas</h2>

      <div class="tool-grid">
        <div class="tool-box">
          <div class="tool-name">🛠️ fisioflow_search_clinical_evidence</div>
          <div class="tool-desc">Busca diretrizes clínicas (CPGs), consensos institucionais e ensaios clínicos da literatura.</div>
        </div>
        <div class="tool-box">
          <div class="tool-name">🛠️ fisioflow_translate_evidence_to_protocol</div>
          <div class="tool-desc">Converte artigos científicos em protocolos de exercícios com 3 fases de reabilitação.</div>
        </div>
        <div class="tool-box">
          <div class="tool-name">🛠️ fisioflow_generate_patient_education</div>
          <div class="tool-desc">Gera cartilhas empáticas em linguagem simples (Neurociência da Dor) para WhatsApp.</div>
        </div>
        <div class="tool-box">
          <div class="tool-name">🛠️ fisioflow_calculate_prom_score</div>
          <div class="tool-desc">Calcula índices validados (DASH, LEFS, Oswestry, Roland-Morris) e avalia o MCID.</div>
        </div>
      </div>

      <h2>3. Central de Inteligência Clínica em Produção</h2>
      <div class="annotated-frame">
        ${imgIACentral ? `<img class="annotated-img" src="${imgIACentral}" alt="Central de Inteligência" />` : ''}
      </div>
      <p style="font-size: 7.8pt; color: #64748b; margin-top: 2px;">
        <strong>Figura 1:</strong> Painel da Central de Inteligência Clínica em produção (moocafisio.com.br/inteligencia).
      </p>
    </div>

    <div class="footer">
      <span>FisioFlow — Sistema de Gestão & Inteligência Clínica</span>
      <span>Página 1 de 5</span>
    </div>
  </div>

  <!-- ==================== PÁGINA 2 ==================== -->
  <div class="page">
    <div>
      <div class="header">
        <div>
          <h1>Guia Visual: Workspace de Evidências Clínicas</h1>
          <div class="subtitle">Busca Científica Integrada, Tradução de Protocolos e Educação do Paciente</div>
        </div>
        <div>
          <span class="badge-top">Rota /wiki</span>
        </div>
      </div>

      <h2>4. Tela de Evidências Científicas com Anotações</h2>
      <p>
        A tela de <strong>Evidências Clínicas</strong> conecta o fisioterapeuta a diretrizes mundiais diretamente durante o atendimento:
      </p>

      <div class="annotated-frame">
        ${imgWiki ? `<img class="annotated-img" src="${imgWiki}" alt="Wiki e Evidências" />` : ''}
      </div>

      <div class="callout-list">
        <div class="callout-item">
          <span class="callout-badge blue">①</span>
          <span class="callout-title">Busca Científica Integrada:</span>
          <p style="margin:2px 0 0 0;">Campo de busca com integração ao PubMed e CrossRef com filtros de CPGs e RCTs.</p>
        </div>
        <div class="callout-item">
          <span class="callout-badge green">②</span>
          <span class="callout-title">Traduzir em Protocolo:</span>
          <p style="margin:2px 0 0 0;">Converte os achados em protocolo estruturado de exercícios com séries e repetições.</p>
        </div>
        <div class="callout-item">
          <span class="callout-badge purple">③</span>
          <span class="callout-title">Cartilha Paciente / WhatsApp:</span>
          <p style="margin:2px 0 0 0;">Gera mensagem empática de Neurociência da Dor para envio no WhatsApp do paciente.</p>
        </div>
        <div class="callout-item">
          <span class="callout-badge">④</span>
          <span class="callout-title">Navegação Journal Club:</span>
          <p style="margin:2px 0 0 0;">Aba para discussão em equipe de artigos científicos e votação de relevância.</p>
        </div>
      </div>

      <div class="card" style="margin-top: 6px; font-size: 8.2pt;">
        <strong>💡 Fluxo Knowledge-to-Action:</strong><br/>
        Ao encontrar um estudo relevante, o profissional clica em <em>"Traduzir em Protocolo"</em>. O modelo de IA extrai as variáveis de dosagem (frequência, intensidade, tempo sob tensão) e cadastra diretamente na biblioteca de protocolos da clínica.
      </div>
    </div>

    <div class="footer">
      <span>FisioFlow — Sistema de Gestão & Inteligência Clínica</span>
      <span>Página 2 de 5</span>
    </div>
  </div>

  <!-- ==================== PÁGINA 3 ==================== -->
  <div class="page">
    <div>
      <div class="header">
        <div>
          <h1>Guia Visual: Journal Club & Consenso da Equipe</h1>
          <div class="subtitle">Discussão Científica em Reuniões Clínicas e Geração de Diretrizes Institucionais</div>
        </div>
        <div>
          <span class="badge-top">Journal Club</span>
        </div>
      </div>

      <h2>5. Tela do Journal Club com Votação e Síntese de IA</h2>
      <p>
        O <strong>Journal Club</strong> padroniza a conduta clínica da equipe através de votação e geração de consensos:
      </p>

      <div class="annotated-frame">
        ${imgJournalClub ? `<img class="annotated-img" src="${imgJournalClub}" alt="Journal Club" />` : ''}
      </div>

      <div class="callout-list">
        <div class="callout-item">
          <span class="callout-badge blue">①</span>
          <span class="callout-title">Artigo em Discussão:</span>
          <p style="margin:2px 0 0 0;">Título, autores, DOI e resumo completo do estudo em avaliação pela equipe.</p>
        </div>
        <div class="callout-item">
          <span class="callout-badge green">②</span>
          <span class="callout-title">Votação de Relevância Clínica:</span>
          <p style="margin:2px 0 0 0;">Botões táteis para cada fisio votar: <em>Relevante</em>, <em>Adaptar</em> ou <em>Não Aplicável</em>.</p>
        </div>
        <div class="callout-item">
          <span class="callout-badge purple">③</span>
          <span class="callout-title">Debate & Comentários Técnicos:</span>
          <p style="margin:2px 0 0 0;">Espaço onde os profissionais registram observações sobre a aplicabilidade prática.</p>
        </div>
        <div class="callout-item">
          <span class="callout-badge">④</span>
          <span class="callout-title">Gerar Consenso com IA:</span>
          <p style="margin:2px 0 0 0;">Consolida os votos e gera a <em>Diretriz Institucional</em> oficial da clínica no Neon DB.</p>
        </div>
      </div>

      <div class="card" style="margin-top: 6px; font-size: 8.2pt;">
        <strong>🛡️ Vantagem Clínica:</strong><br/>
        Garante que todos os fisioterapeutas da clínica sigam o mesmo padrão de excelência, com embasamento científico e critérios de progressão unificados.
      </div>
    </div>

    <div class="footer">
      <span>FisioFlow — Sistema de Gestão & Inteligência Clínica</span>
      <span>Página 3 de 5</span>
    </div>
  </div>

  <!-- ==================== PÁGINA 4 ==================== -->
  <div class="page">
    <div>
      <div class="header">
        <div>
          <h1>Guia Visual: Biblioteca de Exercícios & Dosagem 1RM</h1>
          <div class="subtitle">Seletor Anatômico Rápido, Calculadora Científica de Sobrecarga e Comparador</div>
        </div>
        <div>
          <span class="badge-top">Rota /exercises</span>
        </div>
      </div>

      <h2>6. Biblioteca de Exercícios com Filtro Anatômico</h2>
      <p>
        Interface tátil e ágil para encontrar, comparar e prescrever exercícios com precisão biomecânica:
      </p>

      <div class="annotated-frame">
        ${imgExercises ? `<img class="annotated-img" src="${imgExercises}" alt="Biblioteca de Exercícios" />` : ''}
      </div>

      <div class="callout-list">
        <div class="callout-item">
          <span class="callout-badge blue">①</span>
          <span class="callout-title">Seletor Anatômico Tátil:</span>
          <p style="margin:2px 0 0 0;">Filtragem em 1 clique por articulação (Ombro, Joelho, Coluna, Quadril, Tornozelo).</p>
        </div>
        <div class="callout-item">
          <span class="callout-badge green">②</span>
          <span class="callout-title">Calculadora 1RM:</span>
          <p style="margin:2px 0 0 0;">Cálculo de carga por Brzycki e Epley com definição de 4 zonas terapêuticas.</p>
        </div>
        <div class="callout-item">
          <span class="callout-badge purple">③</span>
          <span class="callout-title">Comparador Lado a Lado:</span>
          <p style="margin:2px 0 0 0;">Compara até 3 exercícios com foco muscular e acessibilidade domiciliar.</p>
        </div>
        <div class="callout-item">
          <span class="callout-badge">④</span>
          <span class="callout-title">Busca Semântica Bilíngue:</span>
          <p style="margin:2px 0 0 0;">Pesquisa inteligente por queixas clínicas, grupos musculares ou equipamentos.</p>
        </div>
      </div>

      <h2>7. Zonas Terapêuticas de Sobrecarga (1RM)</h2>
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
            <td>Estabilidade escapular, controle lombopélvico e reeducação.</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="footer">
      <span>FisioFlow — Sistema de Gestão & Inteligência Clínica</span>
      <span>Página 4 de 5</span>
    </div>
  </div>

  <!-- ==================== PÁGINA 5 ==================== -->
  <div class="page">
    <div>
      <div class="header">
        <div>
          <h1>Casos Clínicos Reais & Conformidade LGPD</h1>
          <div class="subtitle">Exemplos Práticos de Aplicação do MCP no Dia a Dia da Clínica</div>
        </div>
        <div>
          <span class="badge-top">Prática Clínica</span>
        </div>
      </div>

      <h2>8. Cenários Clínicos Passo a Passo</h2>

      <div class="card" style="margin-bottom: 10px;">
        <h3 style="color:#0369a1; margin-top:0; font-size:9.5pt;">Caso 1: Atleta de Vôlei com Tendinopatia Patelar Recalcitrante</h3>
        <p style="font-size: 8.4pt; margin-bottom: 0;">
          <strong>1. Consulta MCP:</strong> O fisioterapeuta aciona <code>fisioflow_search_clinical_evidence</code> e resgata o protocolo de analgesia isométrica antes do treino.<br/>
          <strong>2. Dosagem 1RM:</strong> Na <em>Calculadora de 1RM</em>, insere o Leg Press unilateral (80kg x 6 reps, RIR 1), gerando a carga exata de 78kg para HSR.<br/>
          <strong>3. Cartilha WhatsApp:</strong> A ferramenta <code>fisioflow_generate_patient_education</code> gera orientação para o atleta explicando que a dor leve é segura para o remodelamento tendíneo.
        </p>
      </div>

      <div class="card" style="margin-bottom: 10px;">
        <h3 style="color:#0369a1; margin-top:0; font-size:9.5pt;">Caso 2: Paciente com Lombalgia Crônica e Cinesiofobia</h3>
        <p style="font-size: 8.4pt; margin-bottom: 0;">
          <strong>1. Avaliação PROMs:</strong> A ferramenta <code>fisioflow_calculate_prom_score</code> calcula score Roland-Morris de 16/24 (incapacidade moderada a alta).<br/>
          <strong>2. Desmistificação:</strong> O paciente tem medo de dobrar a coluna. O MCP gera a cartilha educativa: <em>"A coluna humana é uma estrutura forte e segura. Desgastes no exame são como cabelos brancos da idade."</em><br/>
          <strong>3. Reavaliação:</strong> Após 8 semanas, novo escore cai para 5/24 (redução de 11 pontos, superando o MCID de 5 pontos com melhora significativa).
        </p>
      </div>

      <h2>9. Checklist de Conformidade & Boas Práticas da Clínica</h2>
      <div class="grid-2">
        <div class="card">
          <strong>🔒 Segurança e LGPD</strong>
          <ul style="font-size: 8pt; margin: 4px 0 0 0; padding-left: 14px;">
            <li>Multi-tenant estrito com RLS no Neon Postgres.</li>
            <li>Nenhum identificador do paciente é gravado em logs.</li>
            <li>Conexões criptografadas de ponta a ponta (TLS 1.3).</li>
          </ul>
        </div>
        <div class="card">
          <strong>📊 Excelência Clínica</strong>
          <ul style="font-size: 8pt; margin: 4px 0 0 0; padding-left: 14px;">
            <li>Padronização de condutas entre fisioterapeutas.</li>
            <li>Uso de instrumentos validados e cálculo de MCID.</li>
            <li>Comunicação empática centrada no paciente.</li>
          </ul>
        </div>
      </div>
    </div>

    <div class="footer">
      <span>FisioFlow — Sistema de Gestão & Inteligência Clínica</span>
      <span>Página 5 de 5</span>
    </div>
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

  const targetPath = path.resolve(__dirname, '../FisioFlow_Guia_MCP_Clinico.pdf');
  const tempPath = path.resolve(__dirname, '../FisioFlow_Guia_MCP_Clinico_v2.pdf');

  await page.pdf({
    path: tempPath,
    format: 'A4',
    printBackground: true,
    margin: {
      top: '0',
      bottom: '0',
      left: '0',
      right: '0'
    }
  });

  await browser.close();

  try {
    if (fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
    }
    fs.renameSync(tempPath, targetPath);
    console.log(`PDF gerado com sucesso em: ${targetPath}`);
  } catch (e) {
    console.log(`Arquivo principal ocupado por visualizador externo. Gerado como: ${tempPath}`);
    // Copia se possível
    try { fs.copyFileSync(tempPath, targetPath); } catch (_) {}
  }
}

generatePDF().catch(err => {
  console.error('Erro ao gerar PDF:', err);
  process.exit(1);
});
