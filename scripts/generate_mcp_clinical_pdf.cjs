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
  <title>FisioFlow — Guia Clínico Operacional para Fisioterapeutas</title>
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
      padding: 10mm 12mm 8mm 12mm;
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

    /* Executive Top Bar */
    .top-meta-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 7.2pt;
      color: #64748b;
      margin-bottom: 4px;
      padding-bottom: 3px;
      border-bottom: 1px solid #f1f5f9;
      font-weight: 600;
    }
    .meta-pill {
      background: #f1f5f9;
      color: #334155;
      padding: 1.5px 6px;
      border-radius: 3px;
      font-size: 6.8pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.3px;
    }

    /* Header */
    .header {
      border-bottom: 2.5px solid #0284c7;
      padding-bottom: 5px;
      margin-bottom: 8px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
    }
    .header h1 {
      margin: 0;
      color: #0369a1;
      font-size: 14.5pt;
      font-weight: 800;
      letter-spacing: -0.4px;
      line-height: 1.15;
    }
    .header .subtitle {
      color: #475569;
      font-size: 8.2pt;
      margin-top: 2px;
      font-weight: 600;
    }
    .badge-section {
      background: #0284c7;
      color: #ffffff;
      padding: 3px 8px;
      border-radius: 4px;
      font-size: 7.2pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      white-space: nowrap;
    }

    /* Section Headings */
    h2 {
      color: #0f172a;
      font-size: 10.2pt;
      font-weight: 700;
      margin-top: 6px;
      margin-bottom: 4px;
      border-left: 3.5px solid #0284c7;
      padding-left: 7px;
      display: flex;
      align-items: center;
      gap: 5px;
    }
    p {
      margin-top: 0;
      margin-bottom: 5px;
      text-align: justify;
      font-size: 8.5pt;
      line-height: 1.35;
      color: #334155;
    }

    /* Process Workflow Cards (Page 1) */
    .flow-steps {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr 1fr;
      gap: 6px;
      margin-bottom: 6px;
    }
    .flow-step-box {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-top: 3px solid #0284c7;
      border-radius: 5px;
      padding: 6px 7px;
      text-align: left;
      box-shadow: 0 1px 2px rgba(0,0,0,0.03);
    }
    .flow-step-num {
      font-weight: 800;
      color: #0284c7;
      font-size: 7.8pt;
      text-transform: uppercase;
      letter-spacing: 0.4px;
    }
    .flow-step-title {
      font-size: 8.2pt;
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

    /* Software Browser Mockup */
    .mockup-window {
      border: 1.5px solid #cbd5e1;
      border-radius: 6px;
      overflow: hidden;
      margin-top: 4px;
      margin-bottom: 6px;
      background: #ffffff;
      box-shadow: 0 3px 6px rgba(0,0,0,0.06);
    }
    .mockup-titlebar {
      background: #f1f5f9;
      border-bottom: 1px solid #e2e8f0;
      padding: 4px 8px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .mockup-dots {
      display: flex;
      gap: 4px;
    }
    .mockup-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
    }
    .dot-red { background: #ef4444; }
    .dot-yellow { background: #f59e0b; }
    .dot-green { background: #10b981; }
    .mockup-url {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 3px;
      padding: 1px 12px;
      font-size: 6.8pt;
      color: #64748b;
      font-family: monospace;
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .mockup-tag {
      font-size: 6.8pt;
      color: #0369a1;
      font-weight: 700;
    }
    .annotated-img {
      width: 100%;
      height: auto;
      display: block;
    }

    /* Callout Matrix */
    .callout-list {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 5px;
      margin-top: 4px;
      margin-bottom: 5px;
    }
    .callout-item {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-left: 3px solid #0284c7;
      border-radius: 4px;
      padding: 5px 8px;
      font-size: 7.8pt;
      line-height: 1.3;
    }
    .callout-header {
      display: flex;
      align-items: center;
      gap: 5px;
      margin-bottom: 2px;
    }
    .callout-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: #0284c7;
      color: white;
      font-weight: 800;
      font-size: 7pt;
      width: 16px;
      height: 16px;
      border-radius: 50%;
      flex-shrink: 0;
    }
    .callout-badge.green { background: #16a34a; }
    .callout-badge.amber { background: #d97706; }
    .callout-badge.slate { background: #475569; }
    .callout-title {
      font-weight: 700;
      color: #0f172a;
      font-size: 8pt;
    }

    /* Clinical Decision & Note Boxes */
    .clinical-box {
      background: #f0f9ff;
      border: 1px solid #bae6fd;
      border-left: 3.5px solid #0284c7;
      border-radius: 5px;
      padding: 6px 10px;
      margin-bottom: 4px;
      font-size: 7.9pt;
      line-height: 1.35;
    }
    .clinical-box-green {
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      border-left: 3.5px solid #16a34a;
      border-radius: 5px;
      padding: 6px 10px;
      margin-bottom: 4px;
      font-size: 7.9pt;
      line-height: 1.35;
    }

    /* WhatsApp Chat Simulation Bubble */
    .chat-bubble-box {
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      border-left: 3.5px solid #22c55e;
      border-radius: 6px;
      padding: 6px 10px;
      font-size: 7.8pt;
      margin-top: 4px;
      margin-bottom: 4px;
      color: #14532d;
    }
    .chat-bubble-title {
      font-weight: 700;
      color: #15803d;
      margin-bottom: 2px;
      display: flex;
      align-items: center;
      gap: 4px;
    }

    /* Tables */
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 4px 0;
      font-size: 7.8pt;
    }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 4.5px 7px;
      text-align: left;
    }
    th {
      background: #f1f5f9;
      color: #1e293b;
      font-weight: 700;
      font-size: 7.8pt;
    }
    .table-pill {
      display: inline-block;
      padding: 1.5px 5px;
      border-radius: 3px;
      font-size: 6.8pt;
      font-weight: 700;
    }
    .pill-blue { background: #e0f2fe; color: #0369a1; }
    .pill-green { background: #dcfce7; color: #15803d; }
    .pill-amber { background: #fef3c7; color: #b45309; }
    .pill-slate { background: #f1f5f9; color: #334155; }

    /* Footer */
    .footer {
      font-size: 7.2pt;
      color: #64748b;
      border-top: 1px solid #e2e8f0;
      padding-top: 4px;
      display: flex;
      justify-content: space-between;
      font-weight: 500;
    }
    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
    }
  </style>
</head>
<body>

  <!-- ==================== PÁGINA 1: VISÃO GERAL & FLUXO DO FISIOTERAPEUTA ==================== -->
  <div class="page">
    <div>
      <div class="top-meta-bar">
        <span>FisioFlow Clinical Intelligence Platform</span>
        <span class="meta-pill">Edição Clínica 2026 • Mooca / São Paulo</span>
      </div>

      <div class="header">
        <div>
          <h1>FisioFlow — Guia Clínico para Fisioterapeutas</h1>
          <div class="subtitle">Manual Operacional de Assistência Rápida, Evidências e Comunicação com o Paciente</div>
        </div>
        <div>
          <span class="badge-section">Guia Prático da Clínica</span>
        </div>
      </div>

      <h2>1. O que o FisioFlow faz por Você no Atendimento</h2>
      <p>
        O <strong>FisioFlow</strong> foi desenvolvido para otimizar o tempo clínico da equipe, integrando as melhores evidências científicas diretamente à rotina de avaliação, prescrição de carga e acompanhamento do paciente.
      </p>

      <div class="flow-steps">
        <div class="flow-step-box">
          <div class="flow-step-num">Passo 1</div>
          <div class="flow-step-title">Buscar Evidência</div>
          <div class="flow-step-desc">Consulte condutas de ensaios clínicos validados em segundos na tela de consulta.</div>
        </div>
        <div class="flow-step-box">
          <div class="flow-step-num">Passo 2</div>
          <div class="flow-step-title">Prescrever Carga</div>
          <div class="flow-step-desc">Use a Calculadora 1RM integrada para dosar intensidade, séries e tempo sob tensão.</div>
        </div>
        <div class="flow-step-box">
          <div class="flow-step-num">Passo 3</div>
          <div class="flow-step-title">Consenso em Equipe</div>
          <div class="flow-step-desc">Debata condutas no Journal Club e padronize os protocolos de atendimento da clínica.</div>
        </div>
        <div class="flow-step-box">
          <div class="flow-step-num">Passo 4</div>
          <div class="flow-step-title">Educar o Paciente</div>
          <div class="flow-step-desc">Gere cartilhas empáticas e envie os exercícios para casa direto no WhatsApp do paciente.</div>
        </div>
      </div>

      <h2>2. Central de Inteligência Clínica (Visão Executiva)</h2>
      <div class="mockup-window">
        <div class="mockup-titlebar">
          <div class="mockup-dots">
            <div class="mockup-dot dot-red"></div>
            <div class="mockup-dot dot-yellow"></div>
            <div class="mockup-dot dot-green"></div>
          </div>
          <div class="mockup-url">🔒 moocafisio.com.br/inteligencia</div>
          <div class="mockup-tag">Painel de Assistência Rápida</div>
        </div>
        <img class="annotated-img" src="${imgIACentral}" alt="Central de Inteligência" />
      </div>

      <div class="clinical-box-green">
        <strong>💡 Como Usar no Ponto de Cuidado:</strong>
        Clique em <strong>Inteligência</strong> na barra lateral esquerda para acessar o painel de briefing rápido. Nele você visualiza pacientes em risco de abandono, alertas financeiros e acessa o Copiloto Clínico com 1 clique.
      </div>
    </div>

    <div class="footer">
      <span>FisioFlow — Manual Operacional de Atendimento Clínico</span>
      <span>Página 1 de 5</span>
    </div>
  </div>

  <!-- ==================== PÁGINA 2: WORKSPACE DE EVIDÊNCIAS & PROTOCOLOS ==================== -->
  <div class="page">
    <div>
      <div class="top-meta-bar">
        <span>Módulo de Prática Baseada em Evidências (PBE)</span>
        <span class="meta-pill">PubMed • CrossRef • Ensaios Clínicos</span>
      </div>

      <div class="header">
        <div>
          <h1>Passo a Passo 1: Busca Científica & Criação de Protocolos</h1>
          <div class="subtitle">Como encontrar a conduta recomendada e transformá-la em plano de tratamento em 1 clique</div>
        </div>
        <div>
          <span class="badge-section">Menu Wiki & Evidências</span>
        </div>
      </div>

      <h2>3. Tela de Evidências Clínicas no Ponto de Atendimento</h2>
      <p>
        Durante a avaliação do paciente ou no planejamento da evolução, acesse o menu <strong>Wiki / Evidências</strong> para consultar estudos atualizados com dados de intervenção:
      </p>

      <div class="mockup-window">
        <div class="mockup-titlebar">
          <div class="mockup-dots">
            <div class="mockup-dot dot-red"></div>
            <div class="mockup-dot dot-yellow"></div>
            <div class="mockup-dot dot-green"></div>
          </div>
          <div class="mockup-url">🔒 moocafisio.com.br/wiki?view=papers</div>
          <div class="mockup-tag">Base Científica Validada</div>
        </div>
        <img class="annotated-img" src="${imgWiki}" alt="Wiki e Evidências" />
      </div>

      <div class="callout-list">
        <div class="callout-item">
          <div class="callout-header">
            <span class="callout-badge">①</span>
            <span class="callout-title">Buscar Diagnóstico ou Articulação</span>
          </div>
          Digite a queixa clínica (ex: <em>"Tendinopatia Patelar"</em>, <em>"LCA Fase 2"</em>, <em>"Lombalgia Crônica"</em>) para filtrar ensaios clínicos randomizados.
        </div>
        <div class="callout-item">
          <div class="callout-header">
            <span class="callout-badge green">②</span>
            <span class="callout-title">Botão "Traduzir em Protocolo"</span>
          </div>
          Converte o artigo em um programa de 3 fases de evolução (Aguda, Subaguda e Retorno ao Esporte/Funcionalidade) com séries e cargas predefinidas.
        </div>
        <div class="callout-item">
          <div class="callout-header">
            <span class="callout-badge amber">③</span>
            <span class="callout-title">Botão "Cartilha do Paciente"</span>
          </div>
          Gera automaticamente um texto educativo em linguagem empática e sem termos técnicos, pronto para desmistificar o medo do movimento no WhatsApp.
        </div>
        <div class="callout-item">
          <div class="callout-header">
            <span class="callout-badge slate">④</span>
            <span class="callout-title">Levar ao Journal Club da Clínica</span>
          </div>
          Submete o estudo para a pauta da reunião clínica semanal para que toda a equipe vote e defina se a conduta se torna o Padrão Oficial.
        </div>
      </div>

      <div class="clinical-box">
        <strong>📋 Regra de Ouro:</strong> Nunca comece um tratamento sem checar a dosagem ideal. Ao clicar em <em>Traduzir em Protocolo</em>, o sistema já calcula automaticamente a frequência recomendada e os critérios objetivos de alta.
      </div>
    </div>

    <div class="footer">
      <span>FisioFlow — Manual Operacional de Atendimento Clínico</span>
      <span>Página 2 de 5</span>
    </div>
  </div>

  <!-- ==================== PÁGINA 3: JOURNAL CLUB & CONSENSO DA EQUIPE ==================== -->
  <div class="page">
    <div>
      <div class="top-meta-bar">
        <span>Governança Clínica & Alinhamento de Equipe</span>
        <span class="meta-pill">Consenso Institucional • Educação Continuada</span>
      </div>

      <div class="header">
        <div>
          <h1>Passo a Passo 2: Reuniões Clínicas & Votação em Equipe</h1>
          <div class="subtitle">Como a equipe debate novos artigos e padroniza as condutas de atendimento da clínica</div>
        </div>
        <div>
          <span class="badge-section">Journal Club</span>
        </div>
      </div>

      <h2>4. Como Funciona a Discussão e Votação no Journal Club</h2>
      <p>
        Nas reuniões científicas da clínica, todos os fisioterapeutas avaliam juntos a aplicabilidade prática de novos estudos e votam democraticamente:
      </p>

      <div class="mockup-window">
        <div class="mockup-titlebar">
          <div class="mockup-dots">
            <div class="mockup-dot dot-red"></div>
            <div class="mockup-dot dot-yellow"></div>
            <div class="mockup-dot dot-green"></div>
          </div>
          <div class="mockup-url">🔒 moocafisio.com.br/wiki?view=journal-club</div>
          <div class="mockup-tag">Espaço Colaborativo de Estudo</div>
        </div>
        <img class="annotated-img" src="${imgJournalClub}" alt="Journal Club" />
      </div>

      <div class="callout-list">
        <div class="callout-item">
          <div class="callout-header">
            <span class="callout-badge">①</span>
            <span class="callout-title">Resumo do Artigo em Pauta</span>
          </div>
          Apresenta a síntese em português: objetivo, metodologia, intervenção realizada e desfecho clínico mensurado.
        </div>
        <div class="callout-item">
          <div class="callout-header">
            <span class="callout-badge green">②</span>
            <span class="callout-title">Votação de Conduta</span>
          </div>
          Cada fisioterapeuta registra seu voto: <em>Adotar na Clínica</em>, <em>Adotar com Ressalvas</em> ou <em>Não Adotar</em>.
        </div>
        <div class="callout-item">
          <div class="callout-header">
            <span class="callout-badge amber">③</span>
            <span class="callout-title">Comentários e Experiência Prática</span>
          </div>
          Campo para anotar observações do box: resposta dos pacientes à carga, facilidade de execução e adaptações necessárias.
        </div>
        <div class="callout-item">
          <div class="callout-header">
            <span class="callout-badge slate">④</span>
            <span class="callout-title">Consolidação em Diretriz da Clínica</span>
          </div>
          Ao fechar a sessão, o assistente consolida os votos e grava a conduta como <strong>Diretriz Oficial</strong>, disponível para todos nos atendimentos.
        </div>
      </div>

      <div class="clinical-box-green">
        <strong>🤝 Segurança para o Paciente:</strong> Mesmo que o paciente seja atendido por profissionais diferentes durante a semana, a conduta e os critérios de progressão permanecem rigorosamente alinhados.
      </div>
    </div>

    <div class="footer">
      <span>FisioFlow — Manual Operacional de Atendimento Clínico</span>
      <span>Página 3 de 5</span>
    </div>
  </div>

  <!-- ==================== PÁGINA 4: BIBLIOTECA & CALCULADORA 1RM ==================== -->
  <div class="page">
    <div>
      <div class="top-meta-bar">
        <span>Prescrição Terapêutica de Exercícios & Biomecânica</span>
        <span class="meta-pill">394 Exercícios • Calculadora 1RM Integrada</span>
      </div>

      <div class="header">
        <div>
          <h1>Passo a Passo 3: Biblioteca de Exercícios & Dosagem de Carga</h1>
          <div class="subtitle">Filtro rápido por articulação, seleção de exercícios domiciliares e cálculo de sobrecarga</div>
        </div>
        <div>
          <span class="badge-section">Menu Exercícios</span>
        </div>
      </div>

      <h2>5. Escolhendo e Dosando o Exercício Certo no Atendimento</h2>
      <p>
        Na tela de <strong>Exercícios</strong>, o fisioterapeuta encontra vídeos demonstrativos ilustrados e calcula a carga terapêutica ideal para cada fase:
      </p>

      <div class="mockup-window">
        <div class="mockup-titlebar">
          <div class="mockup-dots">
            <div class="mockup-dot dot-red"></div>
            <div class="mockup-dot dot-yellow"></div>
            <div class="mockup-dot dot-green"></div>
          </div>
          <div class="mockup-url">🔒 moocafisio.com.br/exercises</div>
          <div class="mockup-tag">Biblioteca Anatômica Completa</div>
        </div>
        <img class="annotated-img" src="${imgExercises}" alt="Biblioteca de Exercícios" />
      </div>

      <div class="callout-list">
        <div class="callout-item">
          <div class="callout-header">
            <span class="callout-badge">①</span>
            <span class="callout-title">Seletor Anatômico Rápido</span>
          </div>
          Filtro imediato por articulação (Ombro, Joelho, Coluna, Quadril, Tornozelo/Pé) com contagem em tempo real de variações disponíveis.
        </div>
        <div class="callout-item">
          <div class="callout-header">
            <span class="callout-badge green">②</span>
            <span class="callout-title">Calculadora de Carga 1RM</span>
          </div>
          Insira o peso realizado em repetições submáximas (ex: 8 reps com 15kg) para obter a estimativa de 1RM e as cargas de treino exatas.
        </div>
        <div class="callout-item">
          <div class="callout-header">
            <span class="callout-badge amber">③</span>
            <span class="callout-title">Filtro "Exercícios Domiciliares (Para Casa)"</span>
          </div>
          Isola exercícios que utilizam apenas o peso corporal, faixas elásticas ou móveis da casa, facilitando a prescrição do Home Exercise Program (HEP).
        </div>
        <div class="callout-item">
          <div class="callout-header">
            <span class="callout-badge slate">④</span>
            <span class="callout-title">Busca Inteligente por Objetivo</span>
          </div>
          Pesquise por objetivo clínico (ex: <em>"Ativação de Glúteo Médio"</em>, <em>"Mobilidade Torácica"</em>, <em>"Estabilidade Escapular"</em>).
        </div>
      </div>

      <h2>6. Guia Rápido de Dosagem e Intensidade Terapêutica</h2>
      <table>
        <thead>
          <tr>
            <th>Objetivo Clínico</th>
            <th>Intensidade (% 1RM)</th>
            <th>Volume / Séries</th>
            <th>Indicação Clínica Principal</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><span class="table-pill pill-blue">Isometria Analgésica</span></td>
            <td><strong>65% a 70% 1RM</strong></td>
            <td>4 a 5 séries de 45s</td>
            <td>Fase aguda de tendinopatias para alívio imediato da dor e inibição cortical.</td>
          </tr>
          <tr>
            <td><span class="table-pill pill-green">Heavy Slow Resistance (HSR)</span></td>
            <td><strong>75% a 85% 1RM</strong></td>
            <td>3 a 4 séries de 6 a 8 reps (3s/3s)</td>
            <td>Remodelamento de colágeno tendíneo e ganho de rigidez estrutural.</td>
          </tr>
          <tr>
            <td><span class="table-pill pill-amber">Fortalecimento & Hipertrofia</span></td>
            <td><strong>65% a 80% 1RM</strong></td>
            <td>3 séries de 10 a 12 reps</td>
            <td>Restauração de massa muscular, estabilização ativa e força propulsiva.</td>
          </tr>
          <tr>
            <td><span class="table-pill pill-slate">Controle Motor & Propriocepção</span></td>
            <td><strong>40% a 50% 1RM</strong></td>
            <td>2 a 3 séries de 15 a 20 reps</td>
            <td>Reeducação neuromuscular, equilíbrio e correção de valgo dinâmico.</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="footer">
      <span>FisioFlow — Manual Operacional de Atendimento Clínico</span>
      <span>Página 4 de 5</span>
    </div>
  </div>

  <!-- ==================== PÁGINA 5: CASOS PRÁTICOS & EDUCAÇÃO EM DOR ==================== -->
  <div class="page">
    <div>
      <div class="top-meta-bar">
        <span>Comunicação com o Paciente & Desfecho Clínico</span>
        <span class="meta-pill">Educação em Neurociência da Dor • PROMs</span>
      </div>

      <div class="header">
        <div>
          <h1>Casos Práticos & Educação do Paciente</h1>
          <div class="subtitle">Como aplicar a comunicação empática e acompanhar a melhora clínica real no dia a dia</div>
        </div>
        <div>
          <span class="badge-section">Prática de Consultório</span>
        </div>
      </div>

      <h2>7. Exemplos Práticos de Aplicação no Consultório</h2>

      <div class="clinical-box" style="margin-bottom: 5px;">
        <div style="font-weight: 700; color: #0369a1; font-size: 8.4pt; margin-bottom: 2px;">
          Caso 1: Paciente Atleta com Dor no Tendão Patelar (Tendinopatia)
        </div>
        <p style="margin-bottom: 3px; font-size: 7.8pt;">
          <strong>Na Avaliação:</strong> Teste de 1RM na extensão de joelho. O fisioterapeuta prescreve Isometria em 60° de flexão com 70% de 1RM por 45 segundos, resultando em redução imediata da dor de EVA 7 para EVA 2.
        </p>
        <div class="chat-bubble-box">
          <div class="chat-bubble-title">📱 Mensagem WhatsApp Enviada pelo FisioFlow:</div>
          <em>"Olá Carlos! A isometria no banco que fizemos hoje ajuda a 'adormecer' o tendão. Faça 4 repetições de 45 segundos antes de treinar. Sentir um desconforto leve (até nota 3 de 10) é totalmente normal e seguro."</em>
        </div>
      </div>

      <div class="clinical-box" style="margin-bottom: 5px;">
        <div style="font-weight: 700; color: #0369a1; font-size: 8.4pt; margin-bottom: 2px;">
          Caso 2: Paciente com Medo de Mover a Coluna (Lombalgia Inespecífica)
        </div>
        <p style="margin-bottom: 3px; font-size: 7.8pt;">
          <strong>Na Avaliação:</strong> Questionário Roland-Morris com pontuação 16/24 (alto impacto na qualidade de vida) e medo de flexionar o tronco.
        </p>
        <div class="chat-bubble-box">
          <div class="chat-bubble-title">📱 Mensagem WhatsApp Enviada pelo FisioFlow:</div>
          <em>"Olá Maria! A sua coluna é uma das estruturas mais fortes do seu corpo. Os exercícios suaves que praticamos hoje nutrem as articulações e diminuem a rigidez. Movimento é o melhor remédio para a coluna!"</em>
        </div>
      </div>

      <h2>8. Checklist de Excelência para o Fisioterapeuta</h2>
      <div class="grid-2">
        <div class="clinical-box" style="margin-bottom:0;">
          <div style="font-weight: 700; color: #0369a1; margin-bottom: 3px;">💬 Comunicação & Adesão</div>
          <ul style="font-size: 7.4pt; margin: 0; padding-left: 14px; line-height: 1.35;">
            <li>Sempre envie os vídeos dos exercícios prescritos para casa.</li>
            <li>Use analogias positivas (ex: <em>"sensibilidade do alarme"</em> em vez de <em>"desgaste"</em>).</li>
            <li>Monitore a adesão pelo painel de engajamento do paciente.</li>
          </ul>
        </div>
        <div class="clinical-box-green" style="margin-bottom:0;">
          <div style="font-weight: 700; color: #15803d; margin-bottom: 3px;">📊 Registro & Evolução</div>
          <ul style="font-size: 7.4pt; margin: 0; padding-left: 14px; line-height: 1.35;">
            <li>Registre sempre a carga em kg e a percepção de esforço (PSE).</li>
            <li>Reaplique os questionários funcionais (PROMs) a cada 4 semanas.</li>
            <li>Leve novos casos desafiadores para o Journal Club semanal.</li>
          </ul>
        </div>
      </div>
    </div>

    <div class="footer">
      <span>FisioFlow — Manual Operacional de Atendimento Clínico</span>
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
