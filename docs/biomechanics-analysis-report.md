# Relatório de Análise: Ferramentas e Repositórios de Biomecânica Open-Source

Para construirmos um sistema de biomecânica que **realmente funciona** e seja aplicável no contexto clínico diário sem equipamentos caros de laboratório, analisamos os principais projetos open-source e ferramentas de ponta disponíveis atualmente.

Abaixo está o detalhamento dos principais concorrentes/projetos de referência que servirão de base para a nossa nova plataforma.

## 1. Sports2D (David Pagnon)
**Conceito:** Ferramenta open-source projetada para calcular pose humana 2D e ângulos articulares automaticamente a partir de um vídeo de smartphone ou webcam.
- **Como Funciona:** Utiliza modelos de detecção de pose de última geração (como RTMPose ou MediaPipe) acoplados a um filtro cinemático para suavizar o movimento.
- **Prós Clínicos:** É extremamente prático. Com apenas uma câmera no plano sagital ou frontal, o sistema fornece diretamente os gráficos de flexão/extensão do joelho, quadril, tornozelo, etc.
- **O que podemos incorporar:** A facilidade de uso (apenas um celular), os relatórios com curvas angulares no tempo, e a extração automática de eventos (ex: contato inicial do calcanhar e saída do dedo do pé na marcha).

## 2. OpenCap / OpenCap Monocular (Stanford / Utah)
**Conceito:** Uma plataforma revolucionária que permite calcular cinemática 3D e forças articulares (dinâmica) utilizando apenas gravações de smartphones (geralmente dois cruzados, mas avançando para o monocular).
- **Como Funciona:** Mapeia a detecção de pose em 2D para modelos 3D usando calibração de câmera e redes neurais que preveem marcadores virtuais em um modelo musculoesquelético padrão (OpenSim).
- **Prós Clínicos:** Consegue precisão semelhante a laboratórios com sistemas Vicon ($100k+), sendo capaz de estimar torques articulares.
- **O que podemos incorporar:** A abordagem Monocular (1 câmera) aliada a redes de elevação de pose de 2D para 3D (ex: VideoPose3D). Isso permite analisar valgo dinâmico de joelho de forma fidedigna.

## 3. Pose2Sim (Perfanalytics)
**Conceito:** Converte pose estimation 2D simples de múltiplas câmeras em cinemática 3D compatível com o OpenSim.
- **Como Funciona:** Pipeline que triangula os pontos 2D de várias câmeras de ação ou celulares para gerar um modelo 3D validado musculoesqueleticamente.
- **Prós Clínicos:** Super preciso, elimina erros de oclusão e de distorção de perspectiva de uma câmera só.
- **O que podemos incorporar:** O conceito de calibração flexível. Se o fisioterapeuta quiser usar 2 celulares no consultório ao mesmo tempo (frente e lado), nosso sistema pode sincronizar os vídeos via áudio/timecode e gerar o 3D.

## 4. MoveNet / MediaPipe BlazePose (Google)
**Conceito:** Soluções de prateleira otimizadas para detecção de topologia humana (esqueleto) em tempo real, inclusive rodando no navegador ou no próprio celular.
- **Prós Clínicos:** Latência zero. Permite feedback em tempo real para o paciente.
- **O que podemos incorporar:** Fazer o processamento no edge (dentro do próprio app React Native/Expo). Não precisamos subir vídeos pesados para a nuvem se extrairmos as coordenadas (x,y,z e score de confiança) no próprio dispositivo. Subimos apenas o JSON leve (centenas de KB) para a nossa nuvem analisar e plotar os gráficos.

---

## Proposta para o "Novo Sistema de Biomecânica" FisioFlow

**Abordagem: O melhor dos dois mundos (Sports2D + Edge Processing)**
Como o usuário não quer complicação laboratorial e quer algo que *realmente funciona* clinicamente:

1. **Edge Tracking (Captura Leve):** Em vez de processar vídeos pesados na nuvem, o App Professional e o App do Paciente usarão MediaPipe Pose/Vision em tempo real na própria câmera. Ao gravar o vídeo, gravamos simultaneamente o JSON das coordenadas articulares a 60fps.
2. **Módulos Clínicos (Templates):** Em vez de ferramentas soltas, o sistema pedirá para escolher o que está sendo avaliado:
   - *Análise de Marcha / Corrida:* Identifica fases do passo, angulação do joelho, hiperextensão, inclinação do tronco, foot strike.
   - *Drop Jump (Salto):* Mede o tempo de voo (altura do salto), tempo de contato, e automaticamente calcula o RSI (Reactive Strength Index). Avalia o ângulo de valgo no momento da aterrissagem (Frontal).
   - *Agachamento Funcional:* Analisa a profundidade, a manutenção do tronco paralelo à tíbia e deslocamento lateral do quadril.
3. **Resultados Acionáveis:** Em vez de dezenas de gráficos complexos, o relatório mostra *apenas os desvios*. Ex: "Seu paciente apresentou 15 graus de valgo no joelho esquerdo durante o agachamento (esperado: < 5 graus)".

### O que faremos com a base atual:
Como solicitado, podemos descartar a interface complexa (cheia de painéis e sidebars pesadas) e focar numa experiência mobile/web super focada:
*Abre a câmera -> Pede pro paciente fazer o movimento -> Calcula em segundos -> Mostra o gráfico da articulação problemática.*
