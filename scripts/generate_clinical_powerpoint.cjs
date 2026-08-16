const PptxGenJS = require('pptxgenjs');
const path = require('path');
const fs = require('fs');

async function generatePowerPoint() {
  const pptx = new PptxGenJS();

  // Define Layout 16:9 Widescreen Padrão do PowerPoint (13.333 x 7.5 polegadas)
  pptx.defineLayout({ name: 'WIDE_16_9', width: 13.333, height: 7.5 });
  pptx.layout = 'WIDE_16_9';

  pptx.author = 'FisioFlow Clinical Intelligence';
  pptx.company = 'Clínica Mooca Fisio';
  pptx.title = 'FisioFlow — Guia Clínico e Operacional para Fisioterapeutas';

  const screenshotsDir = path.resolve(__dirname, '../screenshots');
  const imgIACentral = path.join(screenshotsDir, 'rich_screen_1_ia.png');
  const imgWiki = path.join(screenshotsDir, 'rich_screen_2_protocol_modal.png');
  const imgJournalClub = path.join(screenshotsDir, 'rich_screen_3_journal_club.png');
  const imgExercises = path.join(screenshotsDir, 'rich_screen_4_calc_1rm.png');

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
  // SLIDE 1: CAPA EXECUTIVA (13.33 x 7.5)
  // -------------------------------------------------------------
  {
    const slide = pptx.addSlide();
    slide.background = { color: C_NAVY };

    // Badge Top
    slide.addText('FISIOFLOW CLINICAL INTELLIGENCE PLATFORM • EDIÇÃO CLÍNICA 2026', {
      x: 0.8, y: 0.5, w: 11.7, h: 0.35,
      fontSize: 11, fontFace: 'Segoe UI', color: '38BDF8', bold: true
    });

    // Título Principal
    slide.addText('Guia Prático e Operacional para a Equipe de Fisioterapia', {
      x: 0.8, y: 0.9, w: 11.7, h: 1.1,
      fontSize: 24, fontFace: 'Segoe UI', color: C_WHITE, bold: true
    });

    // Subtítulo
    slide.addText('Como utilizar a busca científica, calculadoras de carga 1RM, consensos do Journal Club e a comunicação empática com o paciente no dia a dia do consultório.', {
      x: 0.8, y: 2.1, w: 11.7, h: 0.7,
      fontSize: 13, fontFace: 'Segoe UI', color: '94A3B8'
    });

    // 4 Pilares perfeitamente contidos na largura 13.33
    // Usable width: 11.73 (x=0.8 to x=12.53)
    // 4 cards de 2.70 + 3 gaps de 0.31 = 11.73
    const pillars = [
      { num: '01', title: 'Busca Científica', desc: 'Evidências no ponto de atendimento em segundos.' },
      { num: '02', title: 'Dosagem 1RM', desc: 'Cálculo de sobrecarga e intensidade segura.' },
      { num: '03', title: 'Journal Club', desc: 'Consenso e padronização das condutas da clínica.' },
      { num: '04', title: 'Educar Paciente', desc: 'Cartilhas e vídeos empáticos direto no WhatsApp.' }
    ];

    pillars.forEach((p, idx) => {
      const cardX = 0.8 + idx * 3.01;
      slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
        x: cardX, y: 3.1, w: 2.70, h: 3.3,
        fill: { color: '1E293B' }, line: { color: '334155', width: 1 }, rectRadius: 0.1
      });
      slide.addText(p.num, {
        x: cardX + 0.2, y: 3.3, w: 2.3, h: 0.5,
        fontSize: 22, fontFace: 'Segoe UI', color: '38BDF8', bold: true
      });
      slide.addText(p.title, {
        x: cardX + 0.2, y: 3.9, w: 2.3, h: 0.5,
        fontSize: 13, fontFace: 'Segoe UI', color: C_WHITE, bold: true
      });
      slide.addText(p.desc, {
        x: cardX + 0.2, y: 4.5, w: 2.3, h: 1.6,
        fontSize: 10.5, fontFace: 'Segoe UI', color: '94A3B8'
      });
    });

    // Rodapé
    slide.addText('Clínica Mooca Fisio • São Paulo - SP | Uso Exclusivo da Equipe', {
      x: 0.8, y: 6.7, w: 11.7, h: 0.35,
      fontSize: 9.5, fontFace: 'Segoe UI', color: '64748B'
    });
  }

  // -------------------------------------------------------------
  // SLIDE 2: CENTRAL DE INTELIGÊNCIA CLÍNICA
  // -------------------------------------------------------------
  {
    const slide = pptx.addSlide();
    slide.background = { color: 'F1F5F9' };

    slide.addText('01. VISÃO GERAL', { x: 0.8, y: 0.35, w: 5.0, h: 0.3, fontSize: 10, color: C_BLUE, bold: true });
    slide.addText('Central de Inteligência Clínica (Acesso Rápido)', { x: 0.8, y: 0.65, w: 11.7, h: 0.45, fontSize: 19, color: C_NAVY, bold: true });

    if (fs.existsSync(imgIACentral)) {
      slide.addImage({
        path: imgIACentral,
        x: 0.8, y: 1.25, w: 7.7, h: 4.8
      });
    }

    const items = [
      { num: '1', title: 'Briefing da Agenda', desc: 'Visualização imediata dos atendimentos do dia, ocupação de box e faltas.', color: C_BLUE },
      { num: '2', title: 'Risco de Abandono', desc: 'IA identifica pacientes sem retorno há mais de 12 dias para envio de mensagem no WhatsApp.', color: C_AMBER },
      { num: '3', title: 'Copiloto Clínico', desc: 'Assistente para tirar dúvidas de diagnóstico e prescrição em segundos.', color: C_GREEN }
    ];

    items.forEach((item, idx) => {
      const itemY = 1.25 + idx * 1.65;
      slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
        x: 8.8, y: itemY, w: 3.7, h: 1.5,
        fill: { color: C_WHITE }, line: { color: C_BORDER, width: 1 }, rectRadius: 0.08
      });
      slide.addShape(pptx.shapes.OVAL, {
        x: 9.0, y: itemY + 0.15, w: 0.35, h: 0.35,
        fill: { color: item.color }, line: { color: item.color }
      });
      slide.addText(item.num, {
        x: 9.0, y: itemY + 0.15, w: 0.35, h: 0.35,
        fontSize: 10, color: C_WHITE, bold: true, align: 'center', valign: 'middle'
      });
      slide.addText(item.title, {
        x: 9.45, y: itemY + 0.15, w: 2.9, h: 0.35,
        fontSize: 12, color: C_NAVY, bold: true
      });
      slide.addText(item.desc, {
        x: 9.0, y: itemY + 0.55, w: 3.35, h: 0.85,
        fontSize: 10, color: C_MUTED
      });
    });

    slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x: 0.8, y: 6.25, w: 11.7, h: 0.75,
      fill: { color: 'E0F2FE' }, line: { color: 'BAE6FD', width: 1 }, rectRadius: 0.05
    });
    slide.addText('💡 Dica do Fisioterapeuta: Inicie seu turno abrindo a Central de Inteligência para verificar os pacientes com metas de alta na semana.', {
      x: 1.0, y: 6.35, w: 11.3, h: 0.55,
      fontSize: 10.5, color: C_BLUE_DARK, bold: true
    });
  }

  // -------------------------------------------------------------
  // SLIDE 3: BUSCA DE EVIDÊNCIAS & CRIAÇÃO DE PROTOCOLOS
  // -------------------------------------------------------------
  {
    const slide = pptx.addSlide();
    slide.background = { color: 'F1F5F9' };

    slide.addText('02. BUSCA CIENTÍFICA & CONDUTAS', { x: 0.8, y: 0.35, w: 5.0, h: 0.3, fontSize: 10, color: C_BLUE, bold: true });
    slide.addText('Transformando Evidências em Protocolos Clínicos', { x: 0.8, y: 0.65, w: 11.7, h: 0.45, fontSize: 19, color: C_NAVY, bold: true });

    if (fs.existsSync(imgWiki)) {
      slide.addImage({
        path: imgWiki,
        x: 0.8, y: 1.25, w: 7.7, h: 4.8
      });
    }

    const steps = [
      { num: '1', title: 'Buscar Patologia ou Região', desc: 'Digite o diagnóstico clínico (ex: "Lombalgia Crônica") para acessar ensaios clínicos.' },
      { num: '2', title: 'Botão "Traduzir em Protocolo"', desc: 'Abre o assistente inteligente para definir público-alvo e foco terapêutico.' },
      { num: '3', title: 'Gerar Protocolo Estruturado', desc: 'Cria o plano de 3 fases (Analgesia, HSR e Funcional) com 1 clique.' }
    ];

    steps.forEach((s, idx) => {
      const stepY = 1.25 + idx * 1.65;
      slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
        x: 8.8, y: stepY, w: 3.7, h: 1.5,
        fill: { color: C_WHITE }, line: { color: C_BORDER, width: 1 }, rectRadius: 0.08
      });
      slide.addShape(pptx.shapes.OVAL, {
        x: 9.0, y: stepY + 0.15, w: 0.35, h: 0.35,
        fill: { color: C_BLUE }, line: { color: C_BLUE }
      });
      slide.addText(s.num, {
        x: 9.0, y: stepY + 0.15, w: 0.35, h: 0.35,
        fontSize: 10, color: C_WHITE, bold: true, align: 'center', valign: 'middle'
      });
      slide.addText(s.title, {
        x: 9.45, y: stepY + 0.15, w: 2.9, h: 0.35,
        fontSize: 12, color: C_NAVY, bold: true
      });
      slide.addText(s.desc, {
        x: 9.0, y: stepY + 0.55, w: 3.35, h: 0.85,
        fontSize: 10, color: C_MUTED
      });
    });

    slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x: 0.8, y: 6.25, w: 11.7, h: 0.75,
      fill: { color: 'DCFCE7' }, line: { color: 'BBF7D0', width: 1 }, rectRadius: 0.05
    });
    slide.addText('✅ Impacto no Atendimento: Redução do tempo de planejamento de 25 minutos para menos de 30 segundos por paciente.', {
      x: 1.0, y: 6.35, w: 11.3, h: 0.55,
      fontSize: 10.5, color: '15803D', bold: true
    });
  }

  // -------------------------------------------------------------
  // SLIDE 4: JOURNAL CLUB & CONSENSO DE EQUIPE
  // -------------------------------------------------------------
  {
    const slide = pptx.addSlide();
    slide.background = { color: 'F1F5F9' };

    slide.addText('03. GOVERNANÇA CLÍNICA', { x: 0.8, y: 0.35, w: 5.0, h: 0.3, fontSize: 10, color: C_BLUE, bold: true });
    slide.addText('Journal Club & Votação de Diretrizes da Clínica', { x: 0.8, y: 0.65, w: 11.7, h: 0.45, fontSize: 19, color: C_NAVY, bold: true });

    if (fs.existsSync(imgJournalClub)) {
      slide.addImage({
        path: imgJournalClub,
        x: 0.8, y: 1.25, w: 7.7, h: 4.8
      });
    }

    const jcSteps = [
      { num: '1', title: 'Sessões em Pauta', desc: 'Artigos selecionados para discussão semanal em equipe multidisciplinar.' },
      { num: '2', title: 'Votação Democrática', desc: 'Cada fisioterapeuta vota: Adotar, Com Ressalvas ou Não Adotar.' },
      { num: '3', title: 'Diretriz Institucional', desc: 'Gera o Padrão Oficial da Clínica garantindo coerência no atendimento.' }
    ];

    jcSteps.forEach((s, idx) => {
      const stepY = 1.25 + idx * 1.65;
      slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
        x: 8.8, y: stepY, w: 3.7, h: 1.5,
        fill: { color: C_WHITE }, line: { color: C_BORDER, width: 1 }, rectRadius: 0.08
      });
      slide.addShape(pptx.shapes.OVAL, {
        x: 9.0, y: stepY + 0.15, w: 0.35, h: 0.35,
        fill: { color: C_GREEN }, line: { color: C_GREEN }
      });
      slide.addText(s.num, {
        x: 9.0, y: stepY + 0.15, w: 0.35, h: 0.35,
        fontSize: 10, color: C_WHITE, bold: true, align: 'center', valign: 'middle'
      });
      slide.addText(s.title, {
        x: 9.45, y: stepY + 0.15, w: 2.9, h: 0.35,
        fontSize: 12, color: C_NAVY, bold: true
      });
      slide.addText(s.desc, {
        x: 9.0, y: stepY + 0.55, w: 3.35, h: 0.85,
        fontSize: 10, color: C_MUTED
      });
    });

    slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x: 0.8, y: 6.25, w: 11.7, h: 0.75,
      fill: { color: 'F0FDF4' }, line: { color: 'BBF7D0', width: 1 }, rectRadius: 0.05
    });
    slide.addText('🤝 Coerência de Equipe: Se um paciente for atendido por outro fisioterapeuta na sexta-feira, os critérios de progressão continuam idênticos.', {
      x: 1.0, y: 6.35, w: 11.3, h: 0.55,
      fontSize: 10.5, color: '15803D', bold: true
    });
  }

  // -------------------------------------------------------------
  // SLIDE 5: BIBLIOTECA DE EXERCÍCIOS & TABELA 1RM
  // -------------------------------------------------------------
  {
    const slide = pptx.addSlide();
    slide.background = { color: 'F1F5F9' };

    slide.addText('04. PRESCRIÇÃO E DOSAGEM', { x: 0.8, y: 0.35, w: 5.0, h: 0.3, fontSize: 10, color: C_BLUE, bold: true });
    slide.addText('Biblioteca de Exercícios & Dosagem de Carga 1RM', { x: 0.8, y: 0.65, w: 11.7, h: 0.45, fontSize: 19, color: C_NAVY, bold: true });

    if (fs.existsSync(imgExercises)) {
      slide.addImage({
        path: imgExercises,
        x: 0.8, y: 1.25, w: 7.7, h: 4.8
      });
    }

    const calcPoints = [
      { num: '1', title: 'Estimativa de 1RM', desc: 'Calculada a partir de repetições submáximas (ex: 8 reps com 30kg → 1RM = 37.6kg).' },
      { num: '2', title: 'Zonas Terapêuticas', desc: 'Isometria (24-28kg), HSR (28-32kg) e Força Geral (24-30kg) calculadas na hora.' },
      { num: '3', title: 'Copiar Parâmetros', desc: 'Transfere séries, reps e tempos de sustentação diretamente para a evolução clínica.' }
    ];

    calcPoints.forEach((s, idx) => {
      const stepY = 1.25 + idx * 1.65;
      slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
        x: 8.8, y: stepY, w: 3.7, h: 1.5,
        fill: { color: C_WHITE }, line: { color: C_BORDER, width: 1 }, rectRadius: 0.08
      });
      slide.addShape(pptx.shapes.OVAL, {
        x: 9.0, y: stepY + 0.15, w: 0.35, h: 0.35,
        fill: { color: C_BLUE }, line: { color: C_BLUE }
      });
      slide.addText(s.num, {
        x: 9.0, y: stepY + 0.15, w: 0.35, h: 0.35,
        fontSize: 10, color: C_WHITE, bold: true, align: 'center', valign: 'middle'
      });
      slide.addText(s.title, {
        x: 9.45, y: stepY + 0.15, w: 2.9, h: 0.35,
        fontSize: 12, color: C_NAVY, bold: true
      });
      slide.addText(s.desc, {
        x: 9.0, y: stepY + 0.55, w: 3.35, h: 0.85,
        fontSize: 10, color: C_MUTED
      });
    });

    slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x: 0.8, y: 6.25, w: 11.7, h: 0.75,
      fill: { color: 'E0F2FE' }, line: { color: 'BAE6FD', width: 1 }, rectRadius: 0.05
    });
    slide.addText('🏋️ Precisão Clínica: Elimina o "achismo" na dosagem de exercícios com base no teste de carga submáxima e zonas fisiológicas.', {
      x: 1.0, y: 6.35, w: 11.3, h: 0.55,
      fontSize: 10.5, color: C_BLUE_DARK, bold: true
    });
  }

  // -------------------------------------------------------------
  // SLIDE 6: COMUNICAÇÃO EMPÁTICA & CHECKLIST DA EQUIPE
  // -------------------------------------------------------------
  {
    const slide = pptx.addSlide();
    slide.background = { color: 'F1F5F9' };

    slide.addText('05. ADESÃO E EXPERIÊNCIA DO PACIENTE', { x: 0.8, y: 0.35, w: 5.0, h: 0.3, fontSize: 10, color: C_BLUE, bold: true });
    slide.addText('Comunicação Empática no WhatsApp & Boas Práticas', { x: 0.8, y: 0.65, w: 11.7, h: 0.45, fontSize: 19, color: C_NAVY, bold: true });

    slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x: 0.8, y: 1.25, w: 5.6, h: 2.3,
      fill: { color: 'F0FDF4' }, line: { color: '22C55E', width: 1.5 }, rectRadius: 0.08
    });
    slide.addText('📱 Mensagem de Educação em Dor (WhatsApp)', {
      x: 1.0, y: 1.4, w: 5.2, h: 0.35, fontSize: 11, color: '15803D', bold: true
    });
    slide.addText('"Olá Carlos! Os exercícios de isometria que praticamos hoje ajudam a desligar a dor no joelho. Faça 4 séries de 45 segundos antes da caminhada. Uma dor leve (até nota 3 de 10) é segura e esperada."', {
      x: 1.0, y: 1.8, w: 5.2, h: 1.6, fontSize: 10, color: '14532D', italic: true
    });

    slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x: 0.8, y: 3.75, w: 5.6, h: 2.3,
      fill: { color: 'F0FDF4' }, line: { color: '22C55E', width: 1.5 }, rectRadius: 0.08
    });
    slide.addText('📱 Mensagem de Acolhimento na Lombalgia (WhatsApp)', {
      x: 1.0, y: 3.9, w: 5.2, h: 0.35, fontSize: 11, color: '15803D', bold: true
    });
    slide.addText('"Olá Maria! A sua coluna é uma estrutura forte e feita para o movimento. Os exercícios suaves de hoje nutrem as articulações e diminuem a rigidez. Movimentar-se com segurança é o melhor caminho para sua recuperação!"', {
      x: 1.0, y: 4.3, w: 5.2, h: 1.6, fontSize: 10, color: '14532D', italic: true
    });

    slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x: 6.8, y: 1.25, w: 5.7, h: 4.8,
      fill: { color: C_WHITE }, line: { color: C_BORDER, width: 1 }, rectRadius: 0.08
    });
    slide.addText('📋 Checklist Diário do Fisioterapeuta', {
      x: 7.1, y: 1.45, w: 5.1, h: 0.4, fontSize: 13, color: C_NAVY, bold: true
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
        x: 7.1, y: 2.0 + idx * 0.8, w: 5.1, h: 0.7,
        fontSize: 10.5, color: C_NAVY, bold: idx === 0 || idx === 2
      });
    });

    slide.addShape(pptx.shapes.ROUNDED_RECTANGLE, {
      x: 0.8, y: 6.25, w: 11.7, h: 0.75,
      fill: { color: 'EFF6FF' }, line: { color: 'BAE6FD', width: 1 }, rectRadius: 0.05
    });
    slide.addText('🌟 Excelência no Atendimento: A combinação de técnica apurada + comunicação acolhedora é a chave para a adesão do paciente.', {
      x: 1.0, y: 6.35, w: 11.3, h: 0.55,
      fontSize: 10.5, color: C_BLUE_DARK, bold: true
    });
  }

  // Gera em múltiplos caminhos para garantir que se o usuário estiver com um arquivo aberto no PowerPoint, o novo arquivo seja gerado imediatamente
  const fileNames = [
    'FisioFlow_Apresentacao_Clinica_Equipe_Ajustada.pptx',
    'FisioFlow_Apresentacao_Clinica_Equipe_Nova.pptx',
    'FisioFlow_Apresentacao_Clinica_Equipe.pptx'
  ];

  for (const fn of fileNames) {
    const out = path.resolve(__dirname, `../${fn}`);
    try {
      await pptx.writeFile({ fileName: out });
      console.log(`Apresentação gerada com sucesso: ${fn}`);
    } catch (e) {
      console.log(`Não foi possível sobrescrever ${fn} (arquivo em uso). Continuando para os próximos...`);
    }
  }
}

generatePowerPoint().catch(err => {
  console.error('Erro ao gerar apresentação PowerPoint:', err);
  process.exit(1);
});
