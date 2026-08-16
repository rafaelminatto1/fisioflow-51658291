const PptxGenJS = require('pptxgenjs');
const path = require('path');
const fs = require('fs');

async function generatePowerPoint() {
  const pptx = new PptxGenJS();

  pptx.layout = 'LAYOUT_16x9'; // 16:9 Widescreen
  pptx.author = 'FisioFlow Clinical Intelligence';
  pptx.company = 'Clínica Mooca Fisio';
  pptx.title = 'FisioFlow — Guia Clínico e Operacional para Fisioterapeutas';

  const screenshotsDir = path.resolve(__dirname, '../screenshots');
  const imgIACentral = path.join(screenshotsDir, 'final_ia_central.png');
  const imgWiki = path.join(screenshotsDir, 'final_wiki_evidence.png');
  const imgJournalClub = path.join(screenshotsDir, 'final_wiki_journal_club.png');
  const imgExercises = path.join(screenshotsDir, 'final_exercises_library.png');

  // Cores
  const C_NAVY = '0F172A';
  const C_BLUE = '0284C7';
  const C_BLUE_DARK = '0369A1';
  const C_GREEN = '16A34A';
  const C_AMBER = 'D97706';
  const C_MUTED = '475569';
  const C_WHITE = 'FFFFFF';
  const C_BORDER = 'CBD5E1';

  // -------------------------------------------------------------
  // SLIDE 1: CAPA EXECUTIVA
  // -------------------------------------------------------------
  {
    const slide = pptx.addSlide();
    slide.background = { color: C_NAVY };

    // Badge Top
    slide.addText('FISIOFLOW CLINICAL INTELLIGENCE PLATFORM • EDIÇÃO CLÍNICA 2026', {
      x: 0.8, y: 0.8, w: 11.5, h: 0.4,
      fontSize: 11, fontFace: 'Segoe UI', color: '38BDF8', bold: true
    });

    // Título Principal
    slide.addText('Guia Prático e Operacional para a Equipe de Fisioterapia', {
      x: 0.8, y: 1.3, w: 11.5, h: 1.3,
      fontSize: 28, fontFace: 'Segoe UI', color: C_WHITE, bold: true
    });

    // Subtítulo
    slide.addText('Como utilizar a busca científica, calculadoras de carga, consensos do Journal Club e a comunicação empática com o paciente no dia a dia do consultório.', {
      x: 0.8, y: 2.7, w: 10.5, h: 0.8,
      fontSize: 14, fontFace: 'Segoe UI', color: '94A3B8'
    });

    // 4 Pilares (Cards)
    const pillars = [
      { num: '01', title: 'Busca Científica', desc: 'Evidências no ponto de atendimento em segundos.' },
      { num: '02', title: 'Dosagem 1RM', desc: 'Cálculo de sobrecarga e intensidade segura.' },
      { num: '03', title: 'Journal Club', desc: 'Consenso e padronização das condutas da clínica.' },
      { num: '04', title: 'Educar Paciente', desc: 'Cartilhas e vídeos empáticos direto no WhatsApp.' }
    ];

    pillars.forEach((p, idx) => {
      const cardX = 0.8 + idx * 2.95;
      slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
        x: cardX, y: 4.0, w: 2.75, h: 2.2,
        fill: { color: '1E293B' }, line: { color: '334155', width: 1 }, rectRadius: 0.1
      });
      slide.addText(p.num, {
        x: cardX + 0.2, y: 4.2, w: 2.35, h: 0.4,
        fontSize: 20, fontFace: 'Segoe UI', color: '38BDF8', bold: true
      });
      slide.addText(p.title, {
        x: cardX + 0.2, y: 4.7, w: 2.35, h: 0.4,
        fontSize: 13, fontFace: 'Segoe UI', color: C_WHITE, bold: true
      });
      slide.addText(p.desc, {
        x: cardX + 0.2, y: 5.2, w: 2.35, h: 0.8,
        fontSize: 10, fontFace: 'Segoe UI', color: '94A3B8'
      });
    });

    // Rodapé
    slide.addText('Clínica Mooca Fisio • São Paulo - SP | Uso Exclusivo da Equipe', {
      x: 0.8, y: 6.7, w: 11.5, h: 0.3,
      fontSize: 9, fontFace: 'Segoe UI', color: '64748B'
    });
  }

  // -------------------------------------------------------------
  // SLIDE 2: CENTRAL DE INTELIGÊNCIA CLÍNICA
  // -------------------------------------------------------------
  {
    const slide = pptx.addSlide();
    slide.background = { color: 'F1F5F9' };

    slide.addText('01. VISÃO GERAL', { x: 0.8, y: 0.4, w: 5.0, h: 0.3, fontSize: 10, color: C_BLUE, bold: true });
    slide.addText('Central de Inteligência Clínica (Acesso Rápido)', { x: 0.8, y: 0.7, w: 10.0, h: 0.5, fontSize: 20, color: C_NAVY, bold: true });

    if (fs.existsSync(imgIACentral)) {
      slide.addImage({
        path: imgIACentral,
        x: 0.8, y: 1.4, w: 7.2, h: 4.5
      });
    }

    const items = [
      { num: '1', title: 'Briefing da Agenda', desc: 'Visualização imediata dos atendimentos do dia e alertas de faltas.', color: C_BLUE },
      { num: '2', title: 'Risco de Abandono', desc: 'IA identifica pacientes sem retorno há mais de 12 dias para reengajamento.', color: C_AMBER },
      { num: '3', title: 'Copiloto Clínico', desc: 'Assistente para tirar dúvidas de diagnóstico e prescrição em segundos.', color: C_GREEN }
    ];

    items.forEach((item, idx) => {
      const itemY = 1.4 + idx * 1.5;
      slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
        x: 8.3, y: itemY, w: 4.2, h: 1.35,
        fill: { color: C_WHITE }, line: { color: C_BORDER, width: 1 }, rectRadius: 0.08
      });
      slide.addShape(pptx.shapes.OVAL, {
        x: 8.5, y: itemY + 0.15, w: 0.35, h: 0.35,
        fill: { color: item.color }, line: { color: item.color }
      });
      slide.addText(item.num, {
        x: 8.5, y: itemY + 0.15, w: 0.35, h: 0.35,
        fontSize: 10, color: C_WHITE, bold: true, align: 'center', valign: 'middle'
      });
      slide.addText(item.title, {
        x: 8.95, y: itemY + 0.15, w: 3.4, h: 0.35,
        fontSize: 12, color: C_NAVY, bold: true
      });
      slide.addText(item.desc, {
        x: 8.5, y: itemY + 0.55, w: 3.85, h: 0.7,
        fontSize: 10, color: C_MUTED
      });
    });

    slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x: 0.8, y: 6.1, w: 11.7, h: 0.7,
      fill: { color: 'E0F2FE' }, line: { color: 'BAE6FD', width: 1 }, rectRadius: 0.05
    });
    slide.addText('💡 Dica do Fisioterapeuta: Inicie seu turno abrindo a Central de Inteligência para verificar os pacientes com metas de alta na semana.', {
      x: 1.0, y: 6.2, w: 11.3, h: 0.5,
      fontSize: 10, color: C_BLUE_DARK, bold: true
    });
  }

  // -------------------------------------------------------------
  // SLIDE 3: BUSCA DE EVIDÊNCIAS & CRIAÇÃO DE PROTOCOLOS
  // -------------------------------------------------------------
  {
    const slide = pptx.addSlide();
    slide.background = { color: 'F1F5F9' };

    slide.addText('02. BUSCA CIENTÍFICA & CONDUTAS', { x: 0.8, y: 0.4, w: 5.0, h: 0.3, fontSize: 10, color: C_BLUE, bold: true });
    slide.addText('Transformando Evidências em Protocolos Clínicos', { x: 0.8, y: 0.7, w: 10.0, h: 0.5, fontSize: 20, color: C_NAVY, bold: true });

    if (fs.existsSync(imgWiki)) {
      slide.addImage({
        path: imgWiki,
        x: 0.8, y: 1.4, w: 7.2, h: 4.5
      });
    }

    const steps = [
      { num: '1', title: 'Buscar Patologia ou Região', desc: 'Digite o diagnóstico clínico (ex: "Tendinopatia Patelar") para acessar ensaios clínicos.' },
      { num: '2', title: 'Botão "Traduzir em Protocolo"', desc: 'Cria automaticamente um plano em 3 fases (Aguda, Subaguda, Retorno ao Esporte).' },
      { num: '3', title: 'Botão "Cartilha do Paciente"', desc: 'Gera texto educativo acolhedor desmistificando a dor para envio no WhatsApp.' }
    ];

    steps.forEach((s, idx) => {
      const stepY = 1.4 + idx * 1.5;
      slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
        x: 8.3, y: stepY, w: 4.2, h: 1.35,
        fill: { color: C_WHITE }, line: { color: C_BORDER, width: 1 }, rectRadius: 0.08
      });
      slide.addShape(pptx.shapes.OVAL, {
        x: 8.5, y: stepY + 0.15, w: 0.35, h: 0.35,
        fill: { color: C_BLUE }, line: { color: C_BLUE }
      });
      slide.addText(s.num, {
        x: 8.5, y: stepY + 0.15, w: 0.35, h: 0.35,
        fontSize: 10, color: C_WHITE, bold: true, align: 'center', valign: 'middle'
      });
      slide.addText(s.title, {
        x: 8.95, y: stepY + 0.15, w: 3.4, h: 0.35,
        fontSize: 12, color: C_NAVY, bold: true
      });
      slide.addText(s.desc, {
        x: 8.5, y: stepY + 0.55, w: 3.85, h: 0.7,
        fontSize: 10, color: C_MUTED
      });
    });

    slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x: 0.8, y: 6.1, w: 11.7, h: 0.7,
      fill: { color: 'DCFCE7' }, line: { color: 'BBF7D0', width: 1 }, rectRadius: 0.05
    });
    slide.addText('✅ Impacto no Atendimento: Redução do tempo de planejamento de 25 minutos para menos de 30 segundos por paciente.', {
      x: 1.0, y: 6.2, w: 11.3, h: 0.5,
      fontSize: 10, color: '15803D', bold: true
    });
  }

  // -------------------------------------------------------------
  // SLIDE 4: JOURNAL CLUB & CONSENSO DE EQUIPE
  // -------------------------------------------------------------
  {
    const slide = pptx.addSlide();
    slide.background = { color: 'F1F5F9' };

    slide.addText('03. GOVERNANÇA CLÍNICA', { x: 0.8, y: 0.4, w: 5.0, h: 0.3, fontSize: 10, color: C_BLUE, bold: true });
    slide.addText('Journal Club & Votação de Diretrizes da Clínica', { x: 0.8, y: 0.7, w: 10.0, h: 0.5, fontSize: 20, color: C_NAVY, bold: true });

    if (fs.existsSync(imgJournalClub)) {
      slide.addImage({
        path: imgJournalClub,
        x: 0.8, y: 1.4, w: 7.2, h: 4.5
      });
    }

    const jcSteps = [
      { num: '1', title: 'Sessões em Pauta', desc: 'Artigos selecionados para discussão semanal em equipe multidisciplinar.' },
      { num: '2', title: 'Votação Democrática', desc: 'Cada fisioterapeuta vota: Adotar, Com Ressalvas ou Não Adotar.' },
      { num: '3', title: 'Diretriz Institucional', desc: 'Gera o Padrão Oficial da Clínica garantindo coerência no atendimento.' }
    ];

    jcSteps.forEach((s, idx) => {
      const stepY = 1.4 + idx * 1.5;
      slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
        x: 8.3, y: stepY, w: 4.2, h: 1.35,
        fill: { color: C_WHITE }, line: { color: C_BORDER, width: 1 }, rectRadius: 0.08
      });
      slide.addShape(pptx.shapes.OVAL, {
        x: 8.5, y: stepY + 0.15, w: 0.35, h: 0.35,
        fill: { color: C_GREEN }, line: { color: C_GREEN }
      });
      slide.addText(s.num, {
        x: 8.5, y: stepY + 0.15, w: 0.35, h: 0.35,
        fontSize: 10, color: C_WHITE, bold: true, align: 'center', valign: 'middle'
      });
      slide.addText(s.title, {
        x: 8.95, y: stepY + 0.15, w: 3.4, h: 0.35,
        fontSize: 12, color: C_NAVY, bold: true
      });
      slide.addText(s.desc, {
        x: 8.5, y: stepY + 0.55, w: 3.85, h: 0.7,
        fontSize: 10, color: C_MUTED
      });
    });

    slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x: 0.8, y: 6.1, w: 11.7, h: 0.7,
      fill: { color: 'F0FDF4' }, line: { color: 'BBF7D0', width: 1 }, rectRadius: 0.05
    });
    slide.addText('🤝 Coerência de Equipe: Se um paciente for atendido por outro fisioterapeuta na sexta-feira, os critérios de progressão continuam idênticos.', {
      x: 1.0, y: 6.2, w: 11.3, h: 0.5,
      fontSize: 10, color: '15803D', bold: true
    });
  }

  // -------------------------------------------------------------
  // SLIDE 5: BIBLIOTECA DE EXERCÍCIOS & TABELA 1RM
  // -------------------------------------------------------------
  {
    const slide = pptx.addSlide();
    slide.background = { color: 'F1F5F9' };

    slide.addText('04. PRESCRIÇÃO E DOSAGEM', { x: 0.8, y: 0.4, w: 5.0, h: 0.3, fontSize: 10, color: C_BLUE, bold: true });
    slide.addText('Biblioteca de Exercícios & Dosagem de Carga 1RM', { x: 0.8, y: 0.7, w: 10.0, h: 0.5, fontSize: 20, color: C_NAVY, bold: true });

    if (fs.existsSync(imgExercises)) {
      slide.addImage({
        path: imgExercises,
        x: 0.8, y: 1.4, w: 5.8, h: 4.5
      });
    }

    const tableData = [
      [
        { text: 'Objetivo Clínico', options: { bold: true, fill: { color: '1E293B' }, color: C_WHITE } },
        { text: '% 1RM', options: { bold: true, fill: { color: '1E293B' }, color: C_WHITE } },
        { text: 'Séries / Reps', options: { bold: true, fill: { color: '1E293B' }, color: C_WHITE } },
        { text: 'Indicação', options: { bold: true, fill: { color: '1E293B' }, color: C_WHITE } }
      ],
      [
        { text: 'Isometria Analgésica', options: { bold: true, fill: { color: 'E0F2FE' }, color: C_BLUE_DARK } },
        { text: '65-70%', options: { bold: true } },
        { text: '4-5x 45s' },
        { text: 'Fase aguda / alívio da dor' }
      ],
      [
        { text: 'Heavy Slow Resistance', options: { bold: true, fill: { color: 'DCFCE7' }, color: '15803D' } },
        { text: '75-85%', options: { bold: true } },
        { text: '3-4x 6-8r (3s/3s)' },
        { text: 'Remodelamento de colágeno' }
      ],
      [
        { text: 'Fortalecimento Geral', options: { bold: true, fill: { color: 'FEF3C7' }, color: 'B45309' } },
        { text: '65-80%', options: { bold: true } },
        { text: '3x 10-12 reps' },
        { text: 'Ganho de força muscular' }
      ],
      [
        { text: 'Controle Motor', options: { bold: true, fill: { color: 'F1F5F9' }, color: '334155' } },
        { text: '40-50%', options: { bold: true } },
        { text: '2-3x 15-20 reps' },
        { text: 'Equilíbrio e propriocepção' }
      ]
    ];

    slide.addTable(tableData, {
      x: 6.9, y: 1.4, w: 5.6, h: 3.5,
      fontSize: 9.5, fontFace: 'Segoe UI',
      border: { pt: 1, color: C_BORDER }
    });

    slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x: 6.9, y: 5.1, w: 5.6, h: 1.7,
      fill: { color: C_WHITE }, line: { color: C_BORDER, width: 1 }, rectRadius: 0.08
    });
    slide.addText('🏋️ Calculadora 1RM Integrada', {
      x: 7.1, y: 5.25, w: 5.2, h: 0.3, fontSize: 11, color: C_NAVY, bold: true
    });
    slide.addText('Insira a carga utilizada em repetições submáximas (ex: 8 reps com 15kg). O FisioFlow calcula automaticamente a carga exata para cada objetivo terapêutico.', {
      x: 7.1, y: 5.6, w: 5.2, h: 1.1, fontSize: 9.5, color: C_MUTED
    });
  }

  // -------------------------------------------------------------
  // SLIDE 6: COMUNICAÇÃO EMPÁTICA & CHECKLIST DA EQUIPE
  // -------------------------------------------------------------
  {
    const slide = pptx.addSlide();
    slide.background = { color: 'F1F5F9' };

    slide.addText('05. ADESÃO E EXPERIÊNCIA DO PACIENTE', { x: 0.8, y: 0.4, w: 5.0, h: 0.3, fontSize: 10, color: C_BLUE, bold: true });
    slide.addText('Comunicação Empática no WhatsApp & Boas Práticas', { x: 0.8, y: 0.7, w: 10.0, h: 0.5, fontSize: 20, color: C_NAVY, bold: true });

    // Card 1 WhatsApp
    slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x: 0.8, y: 1.4, w: 5.6, h: 2.5,
      fill: { color: 'F0FDF4' }, line: { color: '22C55E', width: 1.5 }, rectRadius: 0.08
    });
    slide.addText('📱 Mensagem de Educação em Dor (WhatsApp)', {
      x: 1.0, y: 1.55, w: 5.2, h: 0.35, fontSize: 11, color: '15803D', bold: true
    });
    slide.addText('"Olá Carlos! Os exercícios de isometria que praticamos hoje ajudam a desligar a dor no joelho. Faça 4 séries de 45 segundos antes da caminhada. Uma dor leve (até nota 3 de 10) é segura e esperada."', {
      x: 1.0, y: 1.95, w: 5.2, h: 1.8, fontSize: 10, color: '14532D', italic: true
    });

    // Card 2 WhatsApp
    slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x: 0.8, y: 4.1, w: 5.6, h: 2.7,
      fill: { color: 'F0FDF4' }, line: { color: '22C55E', width: 1.5 }, rectRadius: 0.08
    });
    slide.addText('📱 Mensagem de Acolhimento na Lombalgia (WhatsApp)', {
      x: 1.0, y: 4.25, w: 5.2, h: 0.35, fontSize: 11, color: '15803D', bold: true
    });
    slide.addText('"Olá Maria! A sua coluna é uma estrutura forte e feita para o movimento. Os exercícios suaves de hoje nutrem as articulações e diminuem a rigidez. Movimentar-se com segurança é o melhor caminho para sua recuperação!"', {
      x: 1.0, y: 4.65, w: 5.2, h: 2.0, fontSize: 10, color: '14532D', italic: true
    });

    // Checklist à Direita
    slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x: 6.8, y: 1.4, w: 5.7, h: 5.4,
      fill: { color: C_WHITE }, line: { color: C_BORDER, width: 1 }, rectRadius: 0.08
    });
    slide.addText('📋 Checklist Diário do Fisioterapeuta', {
      x: 7.1, y: 1.65, w: 5.1, h: 0.4, fontSize: 13, color: C_NAVY, bold: true
    });

    const checkItems = [
      '✅ Enviar os vídeos dos exercícios prescritos para casa no WhatsApp.',
      '✅ Utilizar termos simples e acolhedores, sem reforçar medo do movimento.',
      '✅ Registrar a carga em kg e as repetições em cada evolução clínica.',
      '✅ Reaplicar os questionários funcionais (PROMs) a cada 4 semanas.',
      '✅ Trazer dúvidas e estudos novos para a sessão semanal do Journal Club.'
    ];

    checkItems.forEach((chk, idx) => {
      slide.addText(chk, {
        x: 7.1, y: 2.2 + idx * 0.9, w: 5.1, h: 0.8,
        fontSize: 10.5, color: C_NAVY, bold: idx === 0 || idx === 2
      });
    });
  }

  const outputPath = path.resolve(__dirname, '../FisioFlow_Apresentacao_Clinica_Equipe.pptx');
  await pptx.writeFile({ fileName: outputPath });
  console.log(`Apresentação PowerPoint gerada com sucesso: ${outputPath}`);
}

generatePowerPoint().catch(err => {
  console.error('Erro ao gerar apresentação PowerPoint:', err);
  process.exit(1);
});
