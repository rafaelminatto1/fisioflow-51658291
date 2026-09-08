# Plano: Refatoração Completa do Módulo de Biomecânica

## Passo a Passo

1.  **Limpeza do Legado:**
    *   Excluir a interface pesada em `src/features/biomechanics/BiomechanicsWorkbench.tsx`, que possui dezenas de painéis (evidências, templates, comparações) e consome muita memória.
    *   Excluir/Mover a pasta `src/components/analysis/` atual para lixeira ou arquivo.
2.  **Novo Core de Captura (Edge):**
    *   Criar um hook robusto `useMediaPipePose` ou adaptar o atual para rodar 100% no cliente (Web/Mobile) para que, quando o usuário abrir a câmera, os landmarks já sejam calculados frame a frame e salvos em memória.
    *   Focar em protocolos rápidos (Templates):
        *   Marcha/Corrida (Sagital)
        *   Agachamento (Frontal - Valgo)
        *   Salto (Drop Jump)
3.  **Interface Simplificada:**
    *   Criar `src/features/biomechanics/SimpleBiomechanicsLab.tsx` (uma única tela focada).
    *   A tela terá apenas 3 passos:
        1. Escolher Protocolo.
        2. Capturar Vídeo (já desenhando o esqueleto).
        3. Ver Resultado (Apenas os ângulos relevantes ao protocolo).
4.  **Cálculo Clínico (Matemática):**
    *   Implementar funções em `src/utils/biomechanics/kinematics.ts` para calcular ângulos de Valgo de Joelho (quadril-joelho-tornozelo em 2D frontal) e flexão de joelho (quadril-joelho-tornozelo em 2D sagital).
5.  **Relatório (Feedback):**
    *   Gerar o Markdown `docs/biomechanics-analysis-report.md` já criado no passo anterior contendo o levantamento de mercado e repositórios.
