-- =============================================================================
-- CORPUS: carga inicial da biblioteca (grupos musculares e exercícios)
-- Rodar depois do schema.sql. Conteúdo técnico vindo do protótipo do TG.
--
-- url_video aceita um arquivo local (assets/videos/...) ou um link do
-- YouTube (watch?v=, youtu.be/, shorts/). Com link do YouTube, a tela usa
-- o player incorporado.
-- =============================================================================

SET NAMES utf8mb4;
USE corpus;

INSERT INTO grupo_muscular (id_grupo_muscular, nome) VALUES
    (1, 'Peito'),
    (2, 'Costas'),
    (3, 'Pernas'),
    (4, 'Ombros'),
    (5, 'Braços'),
    (6, 'Core');

INSERT INTO exercicio
    (id_exercicio, nome, url_video, url_thumb, instrucoes_tecnicas, alertas_seguranca, dicas,
     musculos_secundarios, equipamento, nivel_dificuldade, met, id_grupo_muscular)
VALUES
-- ── PEITO ────────────────────────────────────────────────────────────────────
(1, 'Supino Reto com Barra',
 'assets/videos/supino_reto_barra.mp4', 'assets/thumbs/supino_reto_barra.jpg',
 'Deite no banco com os pés firmes no chão, largura dos ombros.
Segure a barra levemente mais larga que os ombros, palmas para frente.
Desça a barra de forma controlada até tocar levemente o peitoral (altura do mamilo).
Empurre a barra para cima exalando o ar, contraindo o peitoral ao final.
Mantenha as escápulas retraídas e os glúteos no banco durante toda a execução.',
 'CRÍTICO: Nunca solte a barra ou faça a descida de forma explosiva sem controle.
Evite arquear excessivamente a lombar — o arco natural é permitido.
Não trave os cotovelos na extensão total para proteger as articulações.
Use sempre um "spotter" (ajudante que acompanha e auxilia em exercícios pesados, garantindo sua segurança durante a falha muscular) ao trabalhar próximo da carga máxima.',
 '"Espreme" o peitoral ao topo do movimento para maior ativação muscular.
Controle a descida em ~3 segundos para maximizar o trabalho excêntrico.
Varie a largura de pegada para recrutar diferentes partes do peitoral.',
 'Tríceps, Deltóide Ant.', 'Barra e banco reto', 'Iniciante', 5.0, 1),

(2, 'Crucifixo com Halteres',
 'assets/videos/crucifixo_com_halteres.mp4', 'assets/thumbs/crucifixo_com_halteres.jpg',
 'Deite no banco com um halter em cada mão, braços estendidos acima do peito.
Com cotovelos levemente flexionados, abra os braços lateralmente em arco amplo.
Desça até sentir o alongamento no peitoral (halteres na altura dos ombros).
Retorne subindo em arco, como se estivesse "abraçando uma árvore grande".',
 'CRÍTICO: Não abra os braços além do ombro — risco de lesão no manguito rotador.
Mantenha a leve flexão dos cotovelos durante todo o movimento.
Use pesos moderados — não é um exercício para cargas máximas.',
 'Amplitude é mais importante que carga neste exercício.
Segure 1 segundo no ponto de maior alongamento para intensificar.',
 'Deltóide Ant.', 'Halteres e banco reto', 'Iniciante', 5.0, 1),

(3, 'Flexão de Braço',
 'assets/videos/flexao_de_braco.mp4', 'assets/thumbs/flexao_de_braco.jpg',
 'Posicione as mãos levemente mais largas que os ombros, corpo em linha reta.
Mantenha o abdômen contraído e os glúteos alinhados — sem elevar o quadril.
Desça o tórax até próximo ao chão, cotovelos a 45° do tronco.
Empurre o chão e suba até a extensão dos cotovelos (sem travar completamente).',
 'Não deixe o quadril afundar ou subir — o corpo deve ficar rígido.
Se sentir dor no punho, tente o apoio com os punhos fechados.',
 'Para facilitar, apoie os joelhos; para dificultar, eleve os pés.
Faça pausas de 2 segundos no fundo para aumentar a intensidade.',
 'Tríceps, Deltóide, Core', 'Peso do corpo', 'Iniciante', 3.8, 1),

-- ── COSTAS ───────────────────────────────────────────────────────────────────
(4, 'Remada Curvada com Barra',
 'assets/videos/remada_curvada_invertida.mp4', 'assets/thumbs/remada_curvada_invertida.jpg',
 'Em pé, incline o tronco a 45° com a coluna neutra e os joelhos levemente flexionados.
Segure a barra com pegada invertida, na mesma largura dos ombros.
Puxe a barra em direção ao umbigo, retraindo as escápulas ao final.
Desça de forma controlada até a extensão completa dos braços.
Mantenha o olhar para baixo/frente para preservar a neutralidade cervical.',
 'CRÍTICO: Nunca arredonde a lombar — causa mais comum de hérnia de disco.
Não use impulso excessivo do quadril para levantar a carga.
Se sentir dor na lombar, reduza a carga e verifique a postura.
Mantenha o abdômen contraído durante toda a execução.',
 'Pense em "puxar os cotovelos para trás" em vez de puxar pelas mãos.
Varie entre pegada pronada e supinada para ativar o dorsal de formas diferentes.',
 'Bíceps, Trapézio', 'Barra', 'Intermediário', 5.0, 2),

(5, 'Puxada no Pulley',
 'assets/videos/puxada_pulley.mp4', 'assets/thumbs/puxada_pulley.jpg',
 'Sente-se com as coxas presas sob o suporte, coluna ereta.
Segure a barra com pegada pronada mais larga que os ombros.
Puxe a barra até a parte superior do peitoral, cotovelos para baixo e para trás.
Retorne de forma lenta e controlada, alongando o dorsal na posição inicial.',
 'CRÍTICO: Nunca puxe a barra atrás da nuca — risco real de lesão cervical.
Evite balançar o tronco para usar impulso em vez de força muscular.
Mantenha o peito levemente projetado para frente durante a puxada.',
 'Foque em sentir o dorsal trabalhando, não apenas os braços.
Uma pausa de 1 segundo na posição contraída aumenta a eficácia.',
 'Bíceps, Rombóides', 'Polia alta', 'Iniciante', 5.0, 2),

(6, 'Levantamento Terra',
 'assets/videos/levantamento_terra.mp4', 'assets/thumbs/levantamento_terra.jpg',
 'Pés na largura do quadril, barra sobre o meio do pé.
Flexione quadris e joelhos e segure a barra com pegada pronada ou mista.
Peito para cima, coluna neutra e braços retos antes de iniciar.
Empurre o chão com os pés e suba a barra rente ao corpo até a extensão total.
Desça revertendo o movimento com controle, coluna sempre neutra.',
 'CRÍTICO: Nunca arredonde a lombar — esta é a principal causa de lesões graves.
CRÍTICO: Não realize com fadiga extrema — erros com carga alta são perigosos.
Domine a técnica sem carga antes de progredir no peso.
Use cinto e straps apenas após dominar completamente a técnica.',
 '"Quebre o chão" com os pés para ativar toda a cadeia posterior.
O terra recruta mais músculos que praticamente qualquer outro exercício.',
 'Pernas, Glúteos, Core', 'Barra', 'Avançado', 6.0, 2),

-- ── PERNAS ───────────────────────────────────────────────────────────────────
(7, 'Agachamento Livre',
 'assets/videos/agachamento_livre.mp4', 'assets/thumbs/agachamento_livre.jpg',
 'Pés na largura dos ombros (ou um pouco mais), dedos levemente para fora.
Peito erguido, lombar neutra, olhar para frente ou levemente para cima.
Flexione joelhos e quadril ao mesmo tempo, como se fosse sentar numa cadeira.
Desça até as coxas ficarem paralelas ao chão (ou mais, conforme a mobilidade).
Suba empurrando o chão com os pés e contraindo os glúteos no topo.',
 'CRÍTICO: Nunca deixe os joelhos "fecharem" (valgo) — eles devem seguir a linha dos pés.
Não projete o tronco excessivamente para frente nem arredonde a lombar.
Comece sem carga para dominar o padrão antes de adicionar peso.
Dor nos joelhos pode indicar pouca mobilidade no tornozelo.',
 'Imagine "espalhar o chão" com os pés para ativar os glúteos.
Uma leve elevação sob os calcanhares pode ajudar iniciantes com mobilidade limitada.',
 'Glúteos, Lombar, Core', 'Barra e suporte', 'Iniciante', 6.0, 3),

(8, 'Leg Press 45°',
 'assets/videos/leg_press_45_graus.mp4', 'assets/thumbs/leg_press_45_graus.jpg',
 'Pés na plataforma na largura dos ombros; mais acima para trabalhar mais o glúteo.
Segure os pegadores laterais e destrave a trava de segurança.
Flexione os joelhos até 90° ou conforme a mobilidade permitir.
Empurre a plataforma de volta sem travar completamente os joelhos.',
 'CRÍTICO: Nunca deixe as costas saírem do encosto durante a descida.
CRÍTICO: Nunca trave os joelhos na extensão máxima — alto risco de lesão articular.
Não desça além do ponto em que a lombar começa a sair do encosto.
Sempre recoloque a trava de segurança ao terminar a série.',
 'Pés mais altos recrutam mais os glúteos; mais baixos, mais o quadríceps.
Descer em ~3 segundos maximiza o trabalho muscular (fase excêntrica).',
 'Glúteos, Isquiotibiais', 'Leg press 45°', 'Iniciante', 5.0, 3),

-- ── OMBROS ───────────────────────────────────────────────────────────────────
(9, 'Desenvolvimento com Halteres',
 'assets/videos/desenvolvimento_halteres.mp4', 'assets/thumbs/desenvolvimento_halteres.jpg',
 'Sente-se num banco com encosto reto, um halter em cada mão na altura dos ombros.
Palmas voltadas para frente, cotovelos a 90°.
Empurre os halteres para cima e levemente para o centro, sem encostá-los.
Desça de forma controlada até a posição inicial (altura dos ombros).',
 'Não empurre os halteres para trás da linha da cabeça — gera pressão na cervical.
Evite arquear excessivamente a lombar ao empurrar o peso.
Mantenha os cotovelos levemente à frente do plano do corpo.',
 'Sentado oferece mais estabilidade e foco no deltóide.
Girar o punho para a posição neutra na descida reduz a pressão no ombro.',
 'Tríceps', 'Halteres e banco com encosto', 'Iniciante', 5.0, 4),

(10, 'Elevação Lateral',
 'assets/videos/elevacao_lateral_halteres.mp4', 'assets/thumbs/elevacao_lateral_halteres.jpg',
 'Em pé com os halteres ao lado do corpo, cotovelos levemente flexionados.
Eleve os braços lateralmente até a altura dos ombros.
O cotovelo deve ser o ponto mais alto — como "derramar água de um balde".
Desça os halteres de forma lenta e controlada.',
 'Não use impulso do tronco — o movimento deve ficar isolado no ombro.
Eleve só até a altura dos ombros para proteger o manguito rotador.
O deltóide medial é pequeno — use cargas leves e foque na técnica.',
 'Inclinar o tronco ~10° para frente ativa mais o deltóide medial.
Descer em 3 a 4 segundos maximiza o estímulo muscular.',
 'Trapézio', 'Halteres', 'Iniciante', 3.5, 4),

-- ── BRAÇOS ───────────────────────────────────────────────────────────────────
(11, 'Rosca Direta',
 'assets/videos/rosca_direta.mp4', 'assets/thumbs/rosca_direta.jpg',
 'Em pé, segure a barra ou os halteres com pegada supinada (palmas para cima).
Mantenha os cotovelos fixos ao lado do tronco — ponto crítico do exercício.
Flexione os cotovelos subindo a carga até perto do peitoral.
Desça de forma controlada até a extensão completa para alongar o bíceps.',
 'CRÍTICO: Cotovelos soltos ativam menos o bíceps e aumentam o risco de lesão no cotovelo.
Não "jogue" a carga com impulso do quadril — reduz o trabalho muscular.
Cuidado com a hiperextensão dos cotovelos na descida.',
 'A descida lenta (fase excêntrica) maximiza a ativação.
Girar o punho para fora ao subir ativa mais o bíceps.',
 'Braquial, Braquiorradial', 'Barra ou halteres', 'Iniciante', 3.5, 5),

(12, 'Tríceps na Corda (Pulley)',
 'assets/videos/triceps_corda_polia.mp4', 'assets/thumbs/triceps_corda_polia.jpg',
 'Fique de frente para o pulley alto com a corda, palmas voltadas uma para a outra.
Cotovelos fixos ao lado do tronco, com leve inclinação do tronco para frente.
Estenda os cotovelos puxando a corda para baixo e separe as pontas no final.
Volte de forma controlada à posição inicial, sentindo o alongamento do tríceps.',
 'Não deixe os cotovelos abrirem para os lados durante a extensão.
Evite balançar o tronco — o movimento deve ficar isolado no cotovelo.
Não "quebre" os punhos na posição final.',
 'Separar as pontas da corda no final ativa a cabeça lateral do tríceps.
Drop-sets (redução progressiva da carga) intensificam o treino.',
 'Antebraço', 'Polia alta com corda', 'Iniciante', 3.5, 5),

-- ── CORE ─────────────────────────────────────────────────────────────────────
(13, 'Prancha Isométrica',
 'assets/videos/prancha_isometrica.mp4', 'assets/thumbs/prancha_isometrica.jpg',
 'Apoie antebraços e pontas dos pés, formando uma linha reta do tornozelo à cabeça.
Abdômen contraído e glúteos levemente ativados.
Respire normalmente e mantenha a posição pelo tempo definido.
Olhar para o chão, pescoço em posição neutra.',
 'Não deixe o quadril subir ou cair — a linha do corpo deve ser reta.
Não prenda a respiração durante o exercício.
Reduza o tempo se sentir dor lombar — provável postura incorreta.',
 'Contraia o abdômen como se fosse levar um soco para maximizar a ativação.
Progrida aos poucos: 30s → 45s → 60s → 90s.',
 'Glúteos, Ombros', 'Peso do corpo', 'Iniciante', 3.0, 6);
