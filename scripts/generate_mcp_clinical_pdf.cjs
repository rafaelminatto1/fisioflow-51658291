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
  <title>FisioFlow — Guia Prático de Uso Clínico para Fisioterapeutas</title>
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
      padding: 12mm 14mm 10mm 14mm;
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
      font-size: 15.5pt;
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
      padding: 3px 9px;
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
      margin-top: 8px;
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
    .flow-steps {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr 1fr;
      gap: 6px;
      margin-bottom: 8px;
    }
    .flow-step-box {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-top: 3px solid #0284c7;
      border-radius: 5px;
      padding: 6px 8px;
      text-align: center;
    }
    .flow-step-num {
      font-weight: 800;
      color: #0284c7;
      font-size: 9pt;
    }
    .flow-step-title {
      font-size: 8pt;
      font-weight: 700;
      color: #0f172a;
      margin-top: 2px;
    }
    .flow-step-desc {
      font-size: 7.2pt;
      color: #475569;
      margin-top: 2px;
      line-height: 1.25;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 6px 0;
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
      margin-bottom: 6px;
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
    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }
  </style>
</head>
<body>

  <!-- ==================== PÁGINA 1: VISÃO GERAL & FLUXO DO FISIOTERAPEUTA ==================== -->
  <div class="page">
    <div>
      <div class="header">
        <div>
          <h1>FisioFlow — Guia Clínico para Fisioterapeutas</h1>
          <div class="subtitle">Como usar o Assistente de Evidências, Exercícios e Comunicação com Pacientes no Dia a Dia</div>
        </div>
        <div>
          <span class="badge-top">Guia Prático da Clínica</span>
        </div>
      </div>

      <h2>1. O que o FisioFlow faz por Você no Atendimento</h2>
      <p>
        Este manual foi feito para orientar a equipe de fisioterapeutas no uso diário do <strong>FisioFlow</strong>. Nosso objetivo é eliminar o tempo perdido procurando condutas na internet e facilitar a prescrição de exercícios com embasamento científico, garantindo que o paciente receba o melhor tratamento possível.
      </p>

      <div class="flow-steps">
        <div class="flow-step-box">
          <div class="flow-step-num">Etapa 1</div>
          <div class="flow-step-title">Buscar Evidência</div>
          <div class="flow-step-desc">Consulte condutas de artigos científicos na tela durante a avaliação.</div>
        </div>
        <div class="flow-step-box">
          <div class="flow-step-num">Etapa 2</div>
          <div class="flow-step-title">Prescrever Carga</div>
          <div class="flow-step-desc">Use a Calculadora 1RM para dosar séries, repetições e intensidade.</div>
        </div>
        <div class="flow-step-box">
          <div class="flow-step-num">Etapa 3</div>
          <div class="flow-step-title">Consenso em Equipe</div>
          <div class="flow-step-desc">Debata casos no Journal Club e padronize os protocolos da clínica.</div>
        </div>
        <div class="flow-step-box">
          <div class="flow-step-num">Etapa 4</div>
          <div class="flow-step-title">Educar Paciente</div>
          <div class="flow-step-desc">Envie orientações empáticas e cartilhas direto no WhatsApp do paciente.</div>
        </div>
      </div>

      <h2>2. Central de Inteligência Clínica (Acesso Rápido)</h2>
      <div class="annotated-frame">
        ${imgIACentral ? `<img class="annotated-img" src="${imgIACentral}" alt="Central de Inteligência" />` : ''}
      </div>

      <div class="card-highlight">
        <strong>🎯 Dica Prática para o Fisioterapeuta:</strong>
        <div style="font-size: 8.2pt; margin-top: 2px;">
          Na barra lateral esquerda, clique em <strong>Inteligência</strong> para acessar a Central de Assistência Rápida. A partir dela você pode pesquisar diretrizes de reabilitação para qualquer lesão em menos de 10 segundos.
        </div>
      </div>
    </div>

    <div class="footer">
      <span>FisioFlow — Manual de Atendimento Clínico</span>
      <span>Página 1 de 5</span>
    </div>
  </div>

  <!-- ==================== PÁGINA 2: WORKSPACE DE EVIDÊNCIAS & PROTOCOLOS ==================== -->
  <div class="page">
    <div>
      <div class="header">
        <div>
          <h1>Passo a Passo 1: Busca Científica & Criação de Protocolos</h1>
          <div class="subtitle">Como encontrar a conduta recomendada e transformá-la em plano de tratamento em 1 clique</div>
        </div>
        <div>
          <span class="badge-top">Menu Wiki & Evidências</span>
        </div>
      </div>

      <h2>3. Tela de Evidências Clínicas (Passo a Passo)</h2>
      <p>
        Durante a consulta ou planejamento do caso, acesse o menu <strong>Wiki / Evidências</strong> para consultar estudos validados:
      </p>

      <div class="annotated-frame">
        ${imgWiki ? `<img class="annotated-img" src="${imgWiki}" alt="Wiki e Evidências" />` : ''}
      </div>

      <div class="callout-list">
        <div class="callout-item">
          <span class="callout-badge blue">①</span>
          <span class="callout-title">Buscar Diagnóstico ou Lesão:</span>
          <p style="margin:2px 0 0 0;">Digite o termo (ex: "Tendinopatia de Aquiles", "LCA", "Impacto Femoroacetabular").</p>
        </div>
        <div class="callout-item">
          <span class="callout-badge green">②</span>
          <span class="callout-title">Botão "Traduzir em Protocolo":</span>
          <p style="margin:2px 0 0 0;">Clique para transformar o estudo em um plano de exercícios dividido em 3 fases de evolução.</p>
        </div>
        <div class="callout-item">
          <span class="callout-badge purple">③</span>
          <span class="callout-title">Botão "Cartilha do Paciente":</span>
          <p style="margin:2px 0 0 0;">Cria um texto educativo em linguagem simples e empática pronto para enviar no WhatsApp.</p>
        </div>
        <div class="callout-item">
          <span class="callout-badge">④</span>
          <span class="callout-title">Aba Journal Club da Clínica:</span>
          <p style="margin:2px 0 0 0;">Leve o artigo para discussão e votação na reunião clínica com os outros fisioterapeutas.</p>
        </div>
      </div>

      <div class="card" style="font-size: 8.2pt;">
        <strong>📋 Como aplicar na rotina:</strong><br/>
        Se chegou um paciente com uma queixa atípica, busque o termo na barra ①. Ao encontrar o ensaio clínico correspondente, clique em <strong>Traduzir em Protocolo</strong> ②. O sistema automaticamente preenche as séries, repetições, tempo de sustentação e critérios de alta.
      </div>
    </div>

    <div class="footer">
      <span>FisioFlow — Manual de Atendimento Clínico</span>
      <span>Página 2 de 5</span>
    </div>
  </div>

  <!-- ==================== PÁGINA 3: JOURNAL CLUB & CONSENSO DA EQUIPE ==================== -->
  <div class="page">
    <div>
      <div class="header">
        <div>
          <h1>Passo a Passo 2: Reuniões Clínicas & Votação em Equipe</h1>
          <div class="subtitle">Como a equipe debate novos artigos e define os padrões de tratamento da clínica</div>
        </div>
        <div>
          <span class="badge-top">Journal Club</span>
        </div>
      </div>

      <h2>4. Como Funciona a Discussão no Journal Club</h2>
      <p>
        Nas reuniões científicas da clínica, todos os fisioterapeutas avaliam juntos se uma nova técnica deve ser adotada:
      </p>

      <div class="annotated-frame">
        ${imgJournalClub ? `<img class="annotated-img" src="${imgJournalClub}" alt="Journal Club" />` : ''}
      </div>

      <div class="callout-list">
        <div class="callout-item">
          <span class="callout-badge blue">①</span>
          <span class="callout-title">Artigo em Pauta na Reunião:</span>
          <p style="margin:2px 0 0 0;">Resumo clínico em português com autores, revista científica e ano de publicação.</p>
        </div>
        <div class="callout-item">
          <span class="callout-badge green">②</span>
          <span class="callout-title">Votar na Conduta:</span>
          <p style="margin:2px 0 0 0;">Cada fisioterapeuta vota: <em>Adotar na Clínica</em>, <em>Com Ressalvas</em> ou <em>Não Adotar</em>.</p>
        </div>
        <div class="callout-item">
          <span class="callout-badge purple">③</span>
          <span class="callout-title">Registrar Comentários do Box:</span>
          <p style="margin:2px 0 0 0;">Escreva como foi sua experiência prática com seus pacientes naquele exercício.</p>
        </div>
        <div class="callout-item">
          <span class="callout-badge">④</span>
          <span class="callout-title">Gerar Diretriz Institucional:</span>
          <p style="margin:2px 0 0 0;">Ao finalizar a reunião, o assistente consolida os votos e grava o Padrão Oficial da Clínica.</p>
        </div>
      </div>

      <div class="card" style="font-size: 8.2pt;">
        <strong>🤝 Benefício para a Equipe:</strong><br/>
        Garante que quando um paciente for atendido por fisioterapeutas diferentes na mesma semana, a conduta e os critérios de progressão sejam exatamente os mesmos, transmitindo total segurança ao paciente.
      </div>
    </div>

    <div class="footer">
      <span>FisioFlow — Manual de Atendimento Clínico</span>
      <span>Página 3 de 5</span>
    </div>
  </div>

  <!-- ==================== PÁGINA 4: BIBLIOTECA & CALCULADORA 1RM ==================== -->
  <div class="page">
    <div>
      <div class="header">
        <div>
          <h1>Passo a Passo 3: Biblioteca de Exercícios & Dosagem de Carga</h1>
          <div class="subtitle">Filtro rápido por articulação, comparação lado a lado e cálculo de sobrecarga</div>
        </div>
        <div>
          <span class="badge-top">Menu Exercícios</span>
        </div>
      </div>

      <h2>5. Escolhendo e Dosando o Exercício Certo</h2>
      <p>
        Na tela de <strong>Exercícios</strong>, o fisioterapeuta encontra rapidamente vídeos demonstrativos e calcula a carga terapêutica ideal:
      </p>

      <div class="annotated-frame">
        ${imgExercises ? `<img class="annotated-img" src="${imgExercises}" alt="Biblioteca de Exercícios" />` : ''}
      </div>

      <div class="callout-list">
        <div class="callout-item">
          <span class="callout-badge blue">①</span>
          <span class="callout-title">Seletor Anatômico Rápido:</span>
          <p style="margin:2px 0 0 0;">Clique na articulação que deseja tratar (Ombro, Joelho, Coluna, Quadril, Tornozelo).</p>
        </div>
        <div class="callout-item">
          <span class="callout-badge green">②</span>
          <span class="callout-title">Calculadora de Carga 1RM:</span>
          <p style="margin:2px 0 0 0;">Insira quanto peso o paciente fez com facilidade e descubra a carga exata de treino.</p>
        </div>
        <div class="callout-item">
          <span class="callout-badge purple">③</span>
          <span class="callout-title">Filtro "Exercícios Domiciliares":</span>
          <p style="margin:2px 0 0 0;">Filtre apenas exercícios sem equipamento para prescrever na lição de casa do paciente.</p>
        </div>
        <div class="callout-item">
          <span class="callout-badge">④</span>
          <span class="callout-title">Busca por Queixa ou Músculo:</span>
          <p style="margin:2px 0 0 0;">Pesquise por nome ("Ponte Glútea"), músculo ("Manguito Rotador") ou objetivo ("Estabilidade").</p>
        </div>
      </div>

      <h2>6. Tabela Rápida de Dosagem Terapêutica</h2>
      <table>
        <thead>
          <tr>
            <th>Objetivo do Exercício</th>
            <th>Carga (% 1RM)</th>
            <th>Séries e Repetições</th>
            <th>Quando Utilizar no Tratamento</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>Isometria Analgésica</strong></td>
            <td>65% a 70%</td>
            <td>4 a 5 séries de 45 seg</td>
            <td>Fase inicial de tendinopatias para alívio imediato da dor.</td>
          </tr>
          <tr>
            <td><strong>Heavy Slow Resistance</strong></td>
            <td>75% a 85%</td>
            <td>3 a 4 séries de 6 a 8 reps (3s/3s)</td>
            <td>Remodelamento tecidual e aumento da tolerância de carga.</td>
          </tr>
          <tr>
            <td><strong>Fortalecimento Geral</strong></td>
            <td>65% a 80%</td>
            <td>3 séries de 10 a 12 reps</td>
            <td>Ganho de força muscular e estabilização articular.</td>
          </tr>
          <tr>
            <td><strong>Controle Motor & Estabilidade</strong></td>
            <td>40% a 50%</td>
            <td>2 a 3 séries de 15 a 20 reps</td>
            <td>Exercícios de equilíbrio, propriocepção e reeducação postural.</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="footer">
      <span>FisioFlow — Manual de Atendimento Clínico</span>
      <span>Página 4 de 5</span>
    </div>
  </div>

  <!-- ==================== PÁGINA 5: CASOS PRÁTICOS & EDUCAÇÃO EM DOR ==================== -->
  <div class="page">
    <div>
      <div class="header">
        <div>
          <h1>Casos Práticos & Educação do Paciente</h1>
          <div class="subtitle">Como aplicar a comunicação empática e acompanhar a melhora clínica real</div>
        </div>
        <div>
          <span class="badge-top">Rotina Clínica</span>
        </div>
      </div>

      <h2>7. Exemplos do Dia a Dia no Consultório</h2>

      <div class="card" style="margin-bottom: 8px;">
        <h3 style="color:#0369a1; margin-top:0; font-size:9.2pt;">Caso 1: Paciente com Dor no Joelho (Tendinopatia)</h3>
        <p style="font-size: 8.2pt; margin-bottom: 0;">
          <strong>Na Avaliação:</strong> O fisioterapeuta abre a <em>Calculadora 1RM</em> e descobre que o paciente tolera 30kg de extensão isométrica com alívio imediato.<br/>
          <strong>Orientação WhatsApp:</strong> Clica em <em>"Cartilha do Paciente"</em> e envia: <em>"Fazer a isometria antes da sua caminhada ajuda a desligar a dor no joelho. Uma dorzinha leve (até nota 3 de 10) é segura e esperada."</em>
        </p>
      </div>

      <div class="card" style="margin-bottom: 8px;">
        <h3 style="color:#0369a1; margin-top:0; font-size:9.2pt;">Caso 2: Paciente com Medo de Mover a Coluna (Lombalgia)</h3>
        <p style="font-size: 8.2pt; margin-bottom: 0;">
          <strong>Na Avaliação:</strong> Aplica o questionário Roland-Morris pelo FisioFlow (pontuação 15/24). O paciente tem medo de agachar.<br/>
          <strong>Desmistificação:</strong> O sistema gera a orientação educativa: <em>"A coluna humana é uma estrutura forte e flexível. O movimento suave nutre os discos e alivia a rigidez."</em><br/>
          <strong>Evolução:</strong> Em 6 semanas, a pontuação cai para 4/24, confirmando melhora clínica real e alta segura.
        </p>
      </div>

      <h2>8. Boas Práticas para o Atendimento de Excelência</h2>
      <div class="grid-2">
        <div class="card">
          <strong>📱 Comunicação com o Paciente</strong>
          <ul style="font-size: 7.8pt; margin: 3px 0 0 0; padding-left: 14px;">
            <li>Sempre envie os vídeos dos exercícios prescritos para casa.</li>
            <li>Use termos simples e acolhedores em vez de jargões técnicos.</li>
            <li>Reforce que a dor não significa necessariamente dano ao tecido.</li>
          </ul>
        </div>
        <div class="card">
          <strong>📊 Registro no Prontuário</strong>
          <ul style="font-size: 7.8pt; margin: 3px 0 0 0; padding-left: 14px;">
            <li>Anote a carga (kg) e repetições em cada evolução.</li>
            <li>Reaplique os questionários funcionais (PROMs) a cada 4 semanas.</li>
            <li>Compartilhe suas dúvidas e sucessos no Journal Club semanal.</li>
          </ul>
        </div>
      </div>
    </div>

    <div class="footer">
      <span>FisioFlow — Manual de Atendimento Clínico</span>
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

  const tempPath = path.resolve(__dirname, '../FisioFlow_Guia_Operacional_MCP_Clinico.pdf');
  const backupPath = path.resolve(__dirname, '../FisioFlow_Guia_MCP_Clinico_v2.pdf');

  await page.pdf({
    path: tempPath,
    format: 'A4',
    printBackground: true,
    margin: { top: '0', bottom: '0', left: '0', right: '0' }
  });

  await page.pdf({
    path: backupPath,
    format: 'A4',
    printBackground: true,
    margin: { top: '0', bottom: '0', left: '0', right: '0' }
  });

  await browser.close();
  console.log(`PDFs gerados com sucesso: ${tempPath}`);
}

generatePDF().catch(err => {
  console.error('Erro ao gerar PDF:', err);
  process.exit(1);
});
