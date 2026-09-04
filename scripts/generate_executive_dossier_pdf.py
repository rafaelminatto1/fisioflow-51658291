import os
import sys
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.units import cm, mm
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether, HRFlowable
)
from reportlab.pdfgen import canvas

class NumberedCanvas(canvas.Canvas):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self.draw_page_decorations(num_pages)
            super().showPage()
        super().save()

    def draw_page_decorations(self, page_count):
        self.saveState()
        if self._pageNumber > 1:
            self.setFont("Helvetica", 8)
            self.setFillColor(colors.HexColor("#64748B"))
            
            # Header
            self.drawString(2 * cm, 28.5 * cm, "ACTIVITY FISIOTERAPIA — DOSSIÊ EXECUTIVO & EVIDÊNCIAS CIENTÍFICAS")
            self.drawRightString(19 * cm, 28.5 * cm, "FISIOFLOW CRM & OPERAÇÕES")
            self.setStrokeColor(colors.HexColor("#CBD5E1"))
            self.setLineWidth(0.5)
            self.line(2 * cm, 28.3 * cm, 19 * cm, 28.3 * cm)

            # Footer
            self.line(2 * cm, 1.8 * cm, 19 * cm, 1.8 * cm)
            self.drawString(2 * cm, 1.4 * cm, "Confidencial — Para Apresentação à Diretoria Clínica")
            self.drawRightString(19 * cm, 1.4 * cm, f"Página {self._pageNumber} de {page_count}")
        self.restoreState()

def build_pdf(filename="docs/Dossie_Executivo_FisioFlow_Diretoria.pdf"):
    os.makedirs(os.path.dirname(filename), exist_ok=True)
    doc = SimpleDocTemplate(
        filename,
        pagesize=A4,
        leftMargin=1.8 * cm,
        rightMargin=1.8 * cm,
        topMargin=2.2 * cm,
        bottomMargin=2.2 * cm
    )

    styles = getSampleStyleSheet()
    
    c_primary = colors.HexColor("#0F172A")    # Slate 900
    c_secondary = colors.HexColor("#0D9488")  # Teal 600
    c_accent = colors.HexColor("#059669")     # Emerald 600
    c_gold = colors.HexColor("#B45309")       # Amber 700
    c_text = colors.HexColor("#1E293B")       # Slate 800
    c_muted = colors.HexColor("#64748B")      # Slate 500

    title_cover = ParagraphStyle(
        'CoverTitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=22,
        leading=26,
        textColor=c_primary,
        alignment=0
    )

    subtitle_cover = ParagraphStyle(
        'CoverSubtitle',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=12,
        leading=17,
        textColor=c_secondary,
        alignment=0
    )

    h1 = ParagraphStyle(
        'Heading1_Custom',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=14,
        leading=18,
        textColor=c_primary,
        spaceBefore=10,
        spaceAfter=5,
        keepWithNext=True
    )

    body = ParagraphStyle(
        'Body_Custom',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9,
        leading=13,
        textColor=c_text
    )

    body_bold = ParagraphStyle(
        'Body_Bold_Custom',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=9,
        leading=13,
        textColor=c_primary
    )

    badge_gold = ParagraphStyle(
        'BadgeGold',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=8,
        leading=10,
        textColor=c_gold
    )

    table_cell = ParagraphStyle(
        'TableCell',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8,
        leading=11,
        textColor=c_text
    )

    table_cell_bold = ParagraphStyle(
        'TableCellBold',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=8,
        leading=11,
        textColor=c_primary
    )

    table_header = ParagraphStyle(
        'TableHeader',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=8.5,
        leading=11,
        textColor=colors.white
    )

    story = []

    # ==================== CAPA ====================
    story.append(Spacer(1, 1.2 * cm))
    
    tag_data = [[
        Paragraph("<b>ACTIVITY FISIOTERAPIA &middot; CNPJ 51.658.291/0001-00</b>", ParagraphStyle('TagP', fontName='Helvetica-Bold', fontSize=9, textColor=c_secondary)),
        Paragraph("<b>SETEMBRO / 2026</b>", ParagraphStyle('TagP2', fontName='Helvetica-Bold', fontSize=9, textColor=c_muted, alignment=2))
    ]]
    tag_table = Table(tag_data, colWidths=[12 * cm, 5.4 * cm])
    tag_table.setStyle(TableStyle([
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 0),
        ('TOPPADDING', (0,0), (-1,-1), 0),
        ('LEFTPADDING', (0,0), (-1,-1), 0),
        ('RIGHTPADDING', (0,0), (-1,-1), 0),
    ]))
    story.append(tag_table)
    story.append(Spacer(1, 0.3 * cm))
    story.append(HRFlowable(width="100%", thickness=2, color=c_secondary, spaceBefore=2, spaceAfter=16))

    story.append(Paragraph("DOSSIÊ EXECUTIVO & EMBASAMENTO CIENTÍFICO", title_cover))
    story.append(Spacer(1, 0.25 * cm))
    story.append(Paragraph("Otimização de Resultados Clínicos e Eficiência Financeira da Clínica:<br/>Evidências Nível Ouro (PubMed) para Redução de Faltas (No-Show), Prevenção de Churn, LTV e Arquitetura do Sistema FisioFlow", subtitle_cover))
    story.append(Spacer(1, 0.8 * cm))

    exec_summary_text = """
    <b>OBJETIVO DESTE DOCUMENTO:</b><br/>
    Apresentar à Diretoria Clínica o embasamento científico e os dados econômico-operacionais que norteiam a evolução da <b>Activity Fisioterapia</b> com o sistema <b>FisioFlow</b>.
    <br/><br/>
    Este relatório integra <b>13 estudos científicos de mais alto rigor metodológico (Nível 1A e 1B - Oxford / PubMed)</b>, divididos em dois pilares estratégicos:
    <br/>
    <b>1. Excelência Técnica Ortopédica e Recovery</b>: Protocolos modernos focados no público ativo de 24 a 45 anos (corredores, crossfit, beach tennis e reabilitação funcional).<br/>
    <b>2. Engenharia de Gestão & CRM em Fisioterapia</b>: Como estancar as perdas de <b>52,5% de No-Show</b> e <b>57% de Churn</b> documentadas em clínicas ambulatoriais, elevando a conclusão de pacotes de 10 sessões para mais de <b>70%</b> e atingindo <b>NPS de 100</b>.
    """
    box_data = [[Paragraph(exec_summary_text, ParagraphStyle('ExecSumP', fontName='Helvetica', fontSize=9, leading=13.5, textColor=c_text))]]
    box_table = Table(box_data, colWidths=[17.4 * cm])
    box_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor("#F1F5F9")),
        ('BOX', (0,0), (-1,-1), 1, colors.HexColor("#CBD5E1")),
        ('TOPPADDING', (0,0), (-1,-1), 10),
        ('BOTTOMPADDING', (0,0), (-1,-1), 10),
        ('LEFTPADDING', (0,0), (-1,-1), 12),
        ('RIGHTPADDING', (0,0), (-1,-1), 12),
    ]))
    story.append(box_table)

    story.append(Spacer(1, 1 * cm))

    meta_info = [
        [Paragraph("<b>Unidade:</b> Activity Fisioterapia (São Paulo - SP)", body), Paragraph("<b>Público-Alvo Prioritário:</b> 24 a 45 anos (Atletas e Ativos)", body)],
        [Paragraph("<b>Infraestrutura:</b> Cloudflare Workers + Neon Postgres (GRU)", body), Paragraph("<b>Autores / Pesquisa:</b> Equipe de Engenharia Clínica & CRM", body)],
    ]
    t_meta = Table(meta_info, colWidths=[8.7 * cm, 8.7 * cm])
    t_meta.setStyle(TableStyle([
        ('TOPPADDING', (0,0), (-1,-1), 3),
        ('BOTTOMPADDING', (0,0), (-1,-1), 3),
        ('LEFTPADDING', (0,0), (-1,-1), 0),
        ('RIGHTPADDING', (0,0), (-1,-1), 0),
    ]))
    story.append(t_meta)

    story.append(PageBreak())

    # ==================== PARTE 1: O PROBLEMA ECONÔMICO E OPERACIONAL ====================
    story.append(Paragraph("1. O Cenário Econômico e os Desafios em Clínicas de Fisioterapia", h1))
    story.append(HRFlowable(width="100%", thickness=1, color=c_secondary, spaceBefore=2, spaceAfter=6))
    
    p1_desc = """
    Estudos multicêntricos recentes publicados em periódicos de primeira linha (<i>American Journal of Physical Medicine & Rehabilitation</i>, <i>Archives of Physical Medicine & Rehabilitation</i> e <i>Annali di Igiene</i>) demonstraram que a operação de clínicas de fisioterapia sofre perdas severas de receita e eficiência quando opera sob processos analógicos ou desarticulados.
    """
    story.append(Paragraph(p1_desc, body))
    story.append(Spacer(1, 0.25 * cm))

    stat_data = [
        [
            Paragraph("<b>52,5%</b><br/><font size=7 color='#64748B'>NO-SHOW (FALTAS)</font>", ParagraphStyle('St1', fontName='Helvetica-Bold', fontSize=15, leading=17, textColor=colors.HexColor("#DC2626"), alignment=1)),
            Paragraph("<b>57,0%</b><br/><font size=7 color='#64748B'>CHURN / DESISTÊNCIA</font>", ParagraphStyle('St2', fontName='Helvetica-Bold', fontSize=15, leading=17, textColor=colors.HexColor("#EA580C"), alignment=1)),
            Paragraph("<b>-76,6%</b><br/><font size=7 color='#64748B'>QUEDA DE EFICIÊNCIA</font>", ParagraphStyle('St3', fontName='Helvetica-Bold', fontSize=15, leading=17, textColor=colors.HexColor("#DC2626"), alignment=1)),
            Paragraph("<b>81% a 95%</b><br/><font size=7 color='#64748B'>USO INEFICAZ DE PAPEL</font>", ParagraphStyle('St4', fontName='Helvetica-Bold', fontSize=15, leading=17, textColor=colors.HexColor("#475569"), alignment=1))
        ],
        [
            Paragraph("<b>Fatoye et al. (2024)</b>: Em 3.243 agendamentos ortopédicos, mais da metade das sessões foram perdidas por falta sem aviso prévio.", table_cell),
            Paragraph("<b>Gicalone et al. (2026 - Mayo Clinic)</b>: Apenas 43% dos pacientes completam o plano de cuidado recomendado; 57% evadem precocemente.", table_cell),
            Paragraph("<b>Fatoye et al. (2024)</b>: O absenteísmo reduz a eficiência clínica para índice 0,23, gerando ociosidade de profissionais e salas.", table_cell),
            Paragraph("<b>Wingood & Gell (2025)</b>: Papéis impressos têm apenas 8% de adesão do paciente, contra 64% de mensagens no celular.", table_cell)
        ]
    ]
    t_stat = Table(stat_data, colWidths=[4.35 * cm, 4.35 * cm, 4.35 * cm, 4.35 * cm])
    t_stat.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor("#FEF2F2")),
        ('BACKGROUND', (3,0), (3,0), colors.HexColor("#F8FAFC")),
        ('BOX', (0,0), (-1,-1), 1, colors.HexColor("#E2E8F0")),
        ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor("#E2E8F0")),
        ('TOPPADDING', (0,0), (-1,-1), 5),
        ('BOTTOMPADDING', (0,0), (-1,-1), 5),
        ('LEFTPADDING', (0,0), (-1,-1), 5),
        ('RIGHTPADDING', (0,0), (-1,-1), 5),
        ('ALIGN', (0,0), (-1,0), 'CENTER'),
    ]))
    story.append(t_stat)
    story.append(Spacer(1, 0.3 * cm))

    story.append(Paragraph("2. Os 5 Artigos Nível Ouro Específicos de CRM e Operação em Fisioterapia", h1))
    story.append(HRFlowable(width="100%", thickness=1, color=c_secondary, spaceBefore=2, spaceAfter=6))

    articles_crm = [
        ("Fatoye et al. (2024) — Annali di Igiene", "DOI: 10.7416/ai.2023.2586",
         "Amostra: 3.243 agendamentos ao longo de 10 anos em clínica ambulatorial.",
         "Descobriu que 52,5% das consultas foram perdidas por falta (no-show), e que pacientes ortopédicos foram responsáveis por 56,2% das ausências (OR=1.52, p<0.001). A evasão concentra-se no início: 26,3% na 2ª consulta e 21,8% na 3ª consulta. O absenteísmo causou queda de 76,6% na eficiência global da clínica. Conclui que um sistema inteligente de lembretes ativos é indispensável para viabilidade econômica."),
        
        ("Gicalone et al. (2026) — American Journal of Phys. Med. & Rehabilitation (Mayo Clinic)", "DOI: 10.1097/PHM.0000000000003095",
         "Amostra: Pacientes adultos com queixas ortopédicas/coluna acompanhados em modelo integrado.",
         "Documenta que o benchmark nacional de conclusão de plano de cuidado em fisioterapia tradicional é de apenas 43% (57% de churn). Com engajamento ativo (contato em 24h, 48h, 1 semana e canal direto), a taxa de conclusão saltou para 70,9% (p<0.001) e o Net Promoter Score atingiu NPS = 100. Mostra que pacientes com dor severa inicial têm o maior risco de abandono se não receberem suporte contínuo nos primeiros dias."),
        
        ("Marshall et al. (2025) — Archives of Rehab. Research & Clinical Translation", "DOI: 10.1016/j.arrct.2025.100466",
         "Amostra: 1.224 pacientes musculoesqueléticos acompanhados em 95 clínicas privadas de fisioterapia.",
         "Evidencia que 80% do que o fisioterapeuta fala no consultório é esquecido logo após a saída. Pacientes conectados a suporte contínuo frequentaram mais de 2 sessões por semana (36% vs. 24%, p<0.001). Pacientes que mantiveram >=90% de presença tiveram mais que o dobro de chances de atingir as metas funcionais de alta clínica (aOR: 2.29, IC 95%: 1.47-3.58)."),

        ("Åxman et al. (2026) — Archives of Physical Medicine and Rehabilitation", "DOI: 10.1016/j.apmr.2026.07.009",
         "Amostra: 84 adultos ativos (média 36 anos) em reabilitação de manguito rotador e dor crônica.",
         "Identifica o fenômeno da 'Falsa Cura': 25% dos pacientes abandonam o tratamento antes da 6ª sessão. Quando a dor diminui para menos de 1 na escala EVA (0,7 NPRS), o paciente assume que está recuperado e interrompe a assiduidade antes da consolidação tecidual, aumentando brutalmente o risco de recidiva."),

        ("Wingood & Gell (2025) — Archives of Physical Medicine and Rehabilitation", "DOI: 10.1016/j.apmr.2025.06.005",
         "Amostra: Pesquisa com fisioterapeutas licenciados e 13,5 milhões de prescrições no sistema Medbridge.",
         "Comprova que 81% a 95% dos pacientes recebem folhas de papel que são descartadas, resultando em apenas 8% de adesão. Quando o contato ocorre via mensagem de texto (celular/WhatsApp), 64% dos pacientes se engajam e cumprem as orientações (um aumento de 8x). Fisioterapeutas exigem ferramentas de 1 clique, rejeitando plataformas com múltiplas abas.")
    ]

    for title, doi, pop, finding in articles_crm:
        story.append(Paragraph(f"<b>&bull; {title}</b> — <font color='#0D9488'><u>{doi}</u></font>", body_bold))
        story.append(Paragraph(f"<b>Contexto Clínico:</b> {pop}", table_cell))
        story.append(Paragraph(f"<b>Impacto Operacional & Comercial:</b> {finding}", body))
        story.append(Spacer(1, 0.2 * cm))

    story.append(PageBreak())

    # ==================== PARTE 2: O PADRÃO OURO CLÍNICO (ORTOPEDIA & RECOVERY) ====================
    story.append(Paragraph("3. O Padrão Ouro Clínico: Ortopedia e Recovery Esportivo (24 a 45 Anos)", h1))
    story.append(HRFlowable(width="100%", thickness=1, color=c_secondary, spaceBefore=2, spaceAfter=6))
    
    p2_desc = """
    A Activity Fisioterapia atende predominantemente o público de 24 a 45 anos (corredores de rua, praticantes de beach tennis, crossfit e musculação). A literatura científica (2024-2026) define com precisão os protocolos de mais alto impacto (Nível 1A e 1B) que foram transpostos para as telas do FisioFlow:
    """
    story.append(Paragraph(p2_desc, body))
    story.append(Spacer(1, 0.2 * cm))

    articles_clinicos = [
        ("Petri AC et al. (2026) &middot; Sports Medicine - Open", "10.1186/s40798-026-01051-8", "Nível 1A",
         "Corredores de rua com dor patelofemoral / condropatia de joelho.",
         "Retreinamento de marcha com aumento de 5% a 10% na cadência e biofeedback auditivo reduz o estresse patelar e alivia a dor a curto e médio prazo."),
        
        ("Alshehri AF et al. (2026) &middot; Orthopedic Reviews", "10.52965/001c.165083", "Nível 1A",
         "Atletas de esportes com arremesso/raquete (beach tennis, natação, crossfit) com dor no ombro.",
         "Reabilitação com foco em controle escapular (serrátil anterior e trapézio inferior) reduz dor com SMD = -0.88 (p<0.05) e melhora a mecânica glenoumeral."),

        ("Hagner-Derengowska M et al. (2026) &middot; Frontiers in Physiology", "10.3389/fphys.2026.1908148", "Nível 1A",
         "Atletas adultos pós-treinos intensos, provas de corrida e torneios.",
         "Compressão pneumática intermitente reduz a dor muscular tardia (DOMS) e acelera a recuperação de potência muscular em 24h a 48h."),

        ("Alkishnawi HM et al. (2026) &middot; Frontiers in Sports and Active Living", "10.3389/fspor.2026.1853354", "Nível 1A",
         "Mais de 6.400 atletas com modalidades de giro e salto (corrida, futebol, basquete).",
         "Treinamento neuromuscular preventivo estruturado reduz lesões de LCA em mais de 38% e previne entorses de tornozelo."),

        ("Jin Y et al. (2026) &middot; Frontiers in Sports and Active Living", "10.3389/fspor.2026.1876924", "Nível 1A",
         "Atletas de endurance (corrida, ciclismo, triatlo).",
         "Combinação de botas de compressão, liberação miofascial e crioterapia proporciona efeito sinérgico na prontidão esportiva."),

        ("Whittaker JL et al. (2025) &middot; Trials (SOAR RCT)", "10.1186/s13063-025-08896-6", "Nível 1B",
         "Jovens adultos (16 a 35 anos) em retorno ao esporte pós-reconstrução de LCA.",
         "Acompanhamento digital estruturado com monitoramento contínuo de sintomas (KOOS) eleva a taxa de retorno esportivo seguro e evita osteoartrite precoce.")
    ]

    table_clin_data = [
        [Paragraph("Estudo / Periódico", table_header), Paragraph("Nível", table_header), Paragraph("População", table_header), Paragraph("Achado Clínico Ouro", table_header)]
    ]

    for est, doi, niv, pop, ach in articles_clinicos:
        table_clin_data.append([
            Paragraph(f"<b>{est}</b><br/><font size=6 color='#64748B'>{doi}</font>", table_cell),
            Paragraph(f"<b>{niv}</b>", badge_gold),
            Paragraph(pop, table_cell),
            Paragraph(ach, table_cell)
        ])

    t_clin = Table(table_clin_data, colWidths=[4.2 * cm, 1.8 * cm, 4.4 * cm, 7.0 * cm])
    t_clin.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), c_primary),
        ('BOX', (0,0), (-1,-1), 1, colors.HexColor("#CBD5E1")),
        ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor("#E2E8F0")),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ('LEFTPADDING', (0,0), (-1,-1), 5),
        ('RIGHTPADDING', (0,0), (-1,-1), 5),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
    ]))
    story.append(t_clin)

    story.append(Spacer(1, 0.35 * cm))

    story.append(PageBreak())

    # ==================== PARTE 3: A ARQUITETURA NO FISIOFLOW ====================
    story.append(Paragraph("4. Como as Evidências Foram Estruturadas no FisioFlow", h1))
    story.append(HRFlowable(width="100%", thickness=1, color=c_secondary, spaceBefore=2, spaceAfter=6))

    impl_data = [
        [Paragraph("Pilar Científico", table_header), Paragraph("Problema Identificado", table_header), Paragraph("Solução Implementada no FisioFlow", table_header)],
        
        [
            Paragraph("<b>Totem de Recepção com Stylus e EVA</b><br/>(Åxman 2026 & Fatoye 2024)", table_cell_bold),
            Paragraph("Atraso na recepção, perda de histórico de dor e abandono por falta de percepção de progresso.", table_cell),
            Paragraph("Tablet na recepção (<code>/totem</code>): paciente seleciona dor EVA (0-10) em tela tátil e assina com caneta stylus. Registra presença com badge visual de evolução por sessão.", table_cell)
        ],
        [
            Paragraph("<b>Card Canônico de 10 Sessões</b><br/>(Gicalone 2026 - Mayo Clinic)", table_cell_bold),
            Paragraph("57% de churn antes da conclusão do pacote por falta de metas claras e controle financeiro.", table_cell),
            Paragraph("Tabela numerada de 1 a 10 com status de pagamento (PG/NP), data, hora e assinatura gravada. Botão de impressão oficial com dados fiscais da Activity Fisioterapia.", table_cell)
        ],
        [
            Paragraph("<b>Ficha Online `/inscricao`</b><br/>(Rogers 2020 & Petrie 2026)", table_cell_bold),
            Paragraph("Triagem demorada na primeira sessão e falta de alinhamento com a rotina esportiva do paciente.", table_cell),
            Paragraph("Ficha web acessível no celular que mapeia o esporte (Crossfit, Corrida, Beach Tennis) e recursos de recovery (Compressão pneumática, Crioterapia, Liberação miofascial).", table_cell)
        ],
        [
            Paragraph("<b>WhatsApp Reminder Plus</b><br/>(Wingood 2025 & McLean 2016)", table_cell_bold),
            Paragraph("80% de esquecimento de horários e 52,5% de faltas em agendamentos ortopédicos.", table_cell),
            Paragraph("Disparo automático com horário configurável pelo gestor (ex: 09:00 ou 10:00, 24h ou 32h antes). Contém link Waze/Maps, chave PIX oficial e confirmação bidirecional (1=Confirma, 2=Remarca).", table_cell)
        ],
        [
            Paragraph("<b>Painel Anti-Churn com Alerta 7 Dias</b><br/>(Marshall 2025 & Åxman 2026)", table_cell_bold),
            Paragraph("O paciente melhora da dor na 5ª sessão e desiste das 5 restantes, sofrendo recidiva semanas depois.", table_cell),
            Paragraph("Gatilho inteligente: pacientes com pacote em andamento (<10) sem agendamento futuro há mais de 7 dias são destacados na Inbox com template de incentivo pós-alívio da dor.", table_cell)
        ],
        [
            Paragraph("<b>Chave PIX Direta sem Fricção</b><br/>(Wingood & Gell 2025)", table_cell_bold),
            Paragraph("Fricção em links de pagamento externos atrasa acertos financeiros de pacotes.", table_cell),
            Paragraph("Botão de cópia instantânea da chave PIX oficial CNPJ <code>51.658.291/0001-00</code> integrado no WhatsApp e no recibo de atendimento.", table_cell)
        ]
    ]

    t_impl = Table(impl_data, colWidths=[4.4 * cm, 5.8 * cm, 7.2 * cm])
    t_impl.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), c_primary),
        ('BOX', (0,0), (-1,-1), 1, colors.HexColor("#CBD5E1")),
        ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor("#E2E8F0")),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ('LEFTPADDING', (0,0), (-1,-1), 5),
        ('RIGHTPADDING', (0,0), (-1,-1), 5),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
    ]))
    story.append(t_impl)

    story.append(Spacer(1, 0.35 * cm))

    # ==================== PARTE 4: CONCLUSÃO E RETORNO SOBRE INVESTIMENTO ====================
    story.append(Paragraph("5. Retorno Esperado para a Clínica (ROI & Indicadores)", h1))
    story.append(HRFlowable(width="100%", thickness=1, color=c_secondary, spaceBefore=2, spaceAfter=6))

    roi_text = """
    A consolidação deste ecossistema gera três impactos diretos e mensuráveis para a direção da clínica:
    <br/><br/>
    <b>1. Recuperação Imediata de Capacidade Produtiva (No-Show):</b> Reduzir as faltas de 52,5% para menos de 15% (conforme benchmarks de <i>Guy et al.</i> e <i>AlSerkal et al.</i>) resgata cerca de 37% de horários que antes ficavam ociosos, permitindo novos atendimentos sem aumentar o custo fixo com espaço ou pessoal.
    <br/><br/>
    <b>2. Maximização do Lifetime Value (LTV):</b> O aumento documentado na taxa de conclusão de pacotes de 43% para mais de 70% (modelo <i>Mayo Clinic / Gicalone 2026</i>) significa que 28 em cada 100 pacientes a mais terminam todas as 10 sessões contratadas, evitando cancelamentos no meio do caminho.
    <br/><br/>
    <b>3. Reputação e Fidelização (NPS):</b> O acompanhamento digital por WhatsApp somado à recepção rápida no totem e feedback de dor cria uma experiência clínica moderna, alinhada às expectativas do público jovem e ativo de São Paulo.
    """
    story.append(Paragraph(roi_text, body))

    story.append(Spacer(1, 0.6 * cm))

    sign_data = [
        [
            Paragraph("<b>Elaborado por:</b><br/>Equipe de Engenharia Clínica & Tecnologia FisioFlow", table_cell),
            Paragraph("<b>Aprovado por:</b><br/>Diretoria Clínica & Administrativa &middot; Activity Fisioterapia", table_cell)
        ]
    ]
    t_sign = Table(sign_data, colWidths=[8.7 * cm, 8.7 * cm])
    t_sign.setStyle(TableStyle([
        ('LINEABOVE', (0,0), (0,0), 0.5, c_muted),
        ('LINEABOVE', (1,0), (1,0), 0.5, c_muted),
        ('TOPPADDING', (0,0), (-1,-1), 8),
        ('BOTTOMPADDING', (0,0), (-1,-1), 2),
        ('LEFTPADDING', (0,0), (-1,-1), 4),
        ('RIGHTPADDING', (0,0), (-1,-1), 4),
    ]))
    story.append(KeepTogether(t_sign))

    doc.build(story, canvasmaker=NumberedCanvas)
    print(f"PDF gerado com sucesso em: {filename}")

if __name__ == "__main__":
    build_pdf()
