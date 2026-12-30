# O que mudou no Claves

Cada versão tem um número **MAIOR.MENOR.CORREÇÃO**:

- **CORREÇÃO** (1.0.**1**): conserto de algo que não funcionava, sem novidade.
- **MENOR** (1.**1**.0): novidade ou melhoria visível, sem quebrar nada.
- **MAIOR** (**2**.0.0): mudança grande, que muda o jeito de usar.

O número da versão aberta aparece no fim da tela **Configurações**. Cada versão
também é marcada no Git (etiqueta `v1.0.0` etc.), o que permite voltar exatamente a ela.

## Como lançar uma versão nova

1. Anote abaixo, em "Ainda não lançado", o que mudou.
2. Troque o número em `package.json` (`"version"`) e o título da seção abaixo.
3. Salve e publique, e marque a versão: `git tag v1.1.0` e `git push origin v1.1.0`.

## Ainda não lançado

(nada por enquanto)

## 1.30.0 — 30/12/2026

- **Outras formas do acorde:** depois de responder "que acorde é este?", as setas ‹ › ao lado do desenho passam pelas formas usuais do mesmo acorde. A pauta (ou a tablatura), o som e as notas acompanham a forma escolhida.

## 1.29.0 — 30/12/2026

- **Campo harmônico também no pentagrama:** a pergunta "que acorde é este?" agora vem ora em tablatura, ora em partitura, com a armadura do tom.
- **Dica 💡 com o desenho do acorde:** mostra casas, cordas soltas e a pestana. No pentagrama, o desenho aparece também na correção.
- Conserto: nas revisões de leitura e de obras, a sessão parava numa tela vazia só com "Começar". Agora a próxima começa sozinha.
- Conserto: em celular estreito, "subdominante" passava da caixinha e "✖ Errado" quebrava em duas linhas.

## 1.28.0 — 29/12/2026

- **PDFs do Violão para Todos no Repertório:** 65 PDFs gratuitos do prof. Carlinhos Moreira, separados em nível 1 e 2, em Músicas do app. Toque para abrir, ou "Guardar todos em Novo" para ter sem internet. O app busca cada um direto do site do professor.
- **Novo e Dominado** agora mostram o nível e filtram por ele.

## 1.27.0 — 29/12/2026

- **Barrinha de velocidade no Repertório:** fica embaixo da música, com Rolar/Pausar e a velocidade para deslizar, mesmo com a tela andando. Cada música lembra a sua.
- **PDFs também rolam sozinhos**, sem parar, na velocidade da barrinha.
- Pausar guarda o lugar: "Rolar" continua de onde parou, e ⏮ volta ao começo.

## 1.26.0 — 28/12/2026

- **Repertório é o lugar de só tocar**, sem responder nada. Suas músicas ficam em **Novo** ou **Dominado**, e o botão **Mover** passa de uma para a outra quantas vezes quiser.
- **Músicas do app no Repertório:** mais de 2 mil, por nível ou busca; "＋" guarda em Novo.
- **"Minhas partituras" saiu:** PDFs, criar no braço, colar tablatura, importar e transcrever entram pelo "＋ Adicionar" do Repertório. O que você já tinha salvo aparece em Novo.
- **Música aberta em tela limpa:** a partitura com tablatura escolhe o tamanho para caber o máximo sem rolar. "Rolar" anda sozinho, sem som, no andamento escolhido no ⓘ; "Ouvir" toca.
- Compassos com muitas notas ficam mais largos e não se embolam mais, também nos exercícios.

## 1.25.0 — 28/12/2026

- **PDFs em Minhas partituras:** guarde suas partituras e apostilas em PDF (várias de uma vez ou um .zip) e abra para tocar junto, em tela limpa, com zoom e sem a tela apagar. Ficam só no aparelho e não entram no backup.
- **Grave, médio e agudo agora trocam no Dó**, como na numeração das oitavas: do Mi da corda 6 ao Si da corda 5 é grave; do Dó da corda 5 ao Si da corda 2 é médio; daí para cima é agudo. Muda só Dó, Dó♯, Ré e Ré♯, que não têm grave no violão.

## 1.24.0 — 28/12/2026

- **"O que significa?" na correção do campo harmônico:** um botão que abre a explicação de cada grau (tônica, supertônica, mediante…), das funções (T, SD, D), dos símbolos e das cores no braço. Fica fechado até você tocar.
- Conserto: as Ferramentas escreviam algumas notas com o nome errado. Agora cada grau tem a sua letra: Cm é C E♭ G (antes C D♯ G), C7 tem B♭, Ré menor harmônica tem C♯, F♯ maior tem E♯. O som não muda.
- Conserto: cadência **perfeita** é V – I; com o IV ou o II antes é a **autêntica** (estavam trocadas).
- Conserto: na Substituição de acordes, a dominante suspensa agora é mesmo 7sus4.
- Conserto: o Minueto em Sol é de Petzold (antes atribuído a Bach), em todas as versões.
- Guia e Teoria: frases exageradas ajustadas e uma explicação sobre a oitava (exata) e os nomes grave, médio e agudo (do app).

## 1.23.0 — 28/12/2026

- **Cores no braço por região:** depois de responder, os acertos aparecem em azul (grave), verde (médio) ou amarelo (agudo), e o erro em vermelho, com uma legenda curta embaixo do braço. As regiões agora são três: o "agudíssimo" entrou no agudo.
- **Resumo sempre à vista:** saiu o "Ver explicação". O resultado já mostra o essencial em poucas linhas, sem repetir o que está na pauta ou no braço.
- **Campo harmônico:** cada grau mostra o nome (tônica, supertônica, mediante, subdominante, dominante, superdominante e sensível; no tom menor, o ♭VII é subtônica). O tom aparece só com a cifra: "C" é maior, "Cm" é menor.
- Conserto: ao terminar as revisões, a Sessão de hoje segue sozinha para a próxima etapa (antes caía em "prática livre").
- Conserto: no celular em pé, o braço desliza até a nota marcada quando ela está fora da tela (Intervalos e Identificar acordes). Identificar não sorteia mais acordes que misturam corda solta com casas altas.

## 1.22.0 — 28/12/2026

- **Exercícios em tela limpa.** Durante qualquer exercício ficam só o exercício, voltar, som, avançar e o resultado. Títulos, etapas, opções, contadores, dicas de teclado e microfone abrem no botão **ⓘ**, ao lado do som.
- O resultado virou uma faixa curta: ✔ Certo ou ✖ Errado, a resposta em uma linha e "Próxima". O resto fica em "Ver explicação".
- "‹ Voltar" volta para a escolha do exercício; na Sessão de hoje, volta para o início.
- Acordes, Intervalos, Treinamento auditivo e Ritmo livre abrem na escolha das opções, com um botão "Começar".
- Sessão de hoje: uma barrinha fina mostra em que etapa você está. "Pular etapa" fica no ⓘ.
- Leitura: no fim da frase, o resultado aparece no topo da tela.

## 1.21.0 — 28/12/2026

- Exercícios de achar as notas: depois de responder, a correção diz a região da nota, por exemplo "Sol médio". Com o celular deitado, aparece no canto da pauta ("Sol médio · 4 lugares"). As regiões são grave, médio, agudo e agudíssimo.
- A correção mostra também o total de cada nota no braço ("Sol aparece 10 vezes: 1 grave, 4 médios, 4 agudos, 1 agudíssimo") e, no erro de oitava, diz a região no lugar do número ("é um Sol agudo").

## 1.20.1 — 22/12/2026

- Acordes aparecem só com a cifra (Em), sem repetir o nome por extenso ao lado (Mi menor): no Campo harmônico (perguntas, respostas e correção) e nos exercícios de acordes.
- Perguntas rápidas (e Teoria e ouvido da Sessão de hoje): clicar na opção já é a resposta, certa ou errada na hora. Saiu o botão "Verificar".
- Enter avança depois de responder também no Campo harmônico, nos acordes, na leitura e no treinamento auditivo.
- Passar o mouse sobre uma opção já respondida não a destaca mais como se fosse a escolhida.
- Ferramentas: as notas aparecem só em letras (C), sem "(Dó)" repetido.

## 1.20.0 — 22/12/2026

- Obras clássicas (e a obra da Sessão de hoje): cada música agora é tocada inteira numa posição só, e a posição muda de uma obra para a outra (aberta, II, V, VII, IX…).
  - A região fica colorida no braço, que já abre nela. Nota certa fora da região fica amarela.
  - Partitura que já traz corda e casa segue a digitação dela; obra que não cabe em nenhuma posição continua no braço inteiro.
- As frases de Leitura de partituras com posição fixa também mostram a região colorida no braço.
- Conserto: a mesma obra clássica se repetia várias vezes seguidas quando a leitura ia mal. Agora cada obra aparece no máximo uma vez por dia (a que foi mal volta no dia seguinte), e "Próxima obra" não traz de volta as que você pulou.
- Versões do mesmo coral ou da mesma canção não vêm mais uma perto da outra.
- A obra da Sessão de hoje agora sai do acervo inteiro (mais de 2 mil), não só das 22 escritas à mão.

## 1.19.2 — 21/12/2026

- Tom e acorde agora usam o mesmo jeito de escrever: o tom também vai em letras, como as cifras ("O acorde A♭7M é qual grau no campo harmônico de A♭ maior?"). Vale para as Perguntas rápidas e o Campo harmônico.
- Correção de teoria nas Perguntas rápidas: "Função do grau" virou **Nome do grau** (tônica, supertônica, mediante, subdominante, dominante, superdominante, sensível). Antes a pergunta falava em "função", mas função harmônica é outra coisa (o IIm tem função de subdominante, como o Campo harmônico ensina), e as duas telas se contradiziam. O mesmo na versão de ouvido.

## 1.19.1 — 20/12/2026

- O botão 🎤 que liga o microfone (embaixo do braço e nos outros exercícios) agora pede dois toques: o primeiro mostra "Toque de novo para ligar", que some sozinho em 3 s. Ficou também um pouco mais longe do braço, para um toque escapado não ligar o microfone sem querer.

## 1.19.0 — 19/12/2026

- Novo: **Perguntas rápidas** (Estudar → Teoria e ouvido), numa tela limpa: enunciado, opções, "Verificar"/"Continuar" embaixo e 🔊 para ouvir de novo.
  - Teoria: figuras e pausas, acorde pelas notas, grau no campo harmônico e função do grau.
  - Ouvido: ritmo, solfejo, tipo de acorde, grau e função do acorde depois da cadência, progressões e cadências.
  - Liga e desliga cada tipo; com o som desligado, as de ouvido são puladas (e uma pergunta de ouvido em andamento vira de teoria).
- A Sessão de hoje ganhou a etapa "Teoria e ouvido" com essas perguntas.

## 1.18.1 — 19/12/2026

- Notas no braço: sem o texto "Encontre a nota na … posição" em cima — a região
  colorida do braço já mostra onde responder (o "🔥 Desafio" continua aparecendo).
- O braço já abre na região da pergunta (7ª, 9ª, 12ª casa…), sem precisar arrastar.
- Bolinhas das casas 3, 5, 7, 9, 12… bem mais claras no tema escuro.

## 1.18.0 — 19/12/2026

- Telas de exercício mais limpas: o texto que explica cada exercício fica escondido
  em "ⓘ Como funciona" (toque para ver).
- Campo harmônico: linha do topo curta ("1/7 · Dó maior · tríades · 2/5 certas").
- Leitura de frases: avisos encurtados ("Leia a partitura inteira antes de começar.").

## 1.17.1 — 19/12/2026

- Botão de avançar virou só a setinha "›" (em pé e deitado), e o 🔊 foi para o canto da
  tela: menos aperto perto do título.

## 1.17.0 — 19/12/2026

- Botão "Próxima ›" fixo ao lado do 🔊, na linha do "‹ Estudar": aparece do início ao
  fim de cada exercício (notas, frases, campo harmônico, acordes, ritmo, obras) e acende
  assim que dá para avançar — não precisa mais rolar até o fim da tela. Deitado, vira só
  "›" para não cobrir o enunciado.

## 1.16.0 — 19/12/2026

- Som de violão de verdade: as notas e os acordes agora tocam gravações de um violão
  nylon (pacote "ClassicalGuitar-multisampled" de quartertone, Freesound, licença CC BY
  4.0, via tonejs-instruments). Vêm junto com o app (cerca de 1,2 MB) e funcionam sem
  internet; o crédito está em Configurações e em `public/sons/violao/CREDITOS.txt`.
- Botão 🔊/🔇 para ligar e desligar o som: no cartão da Sessão de hoje e no canto da
  linha do "‹ Estudar" em todo exercício. Vale na hora (inclusive o metrônomo) e o app
  lembra a escolha.

## 1.15.0 — 18/12/2026

- Notas no braço (Meu treinamento e Sessão de hoje): cada pergunta "Encontre a nota" diz
  a posição ("na V posição (casas 5 a 8)") e o braço destaca essa região, deslizando
  até ela quando não cabe na tela.
- Desafios: de vez em quando entra uma nota de uma posição que ainda não chegou na fila
  (🔥 Desafio médio / difícil / muito difícil). Começa com 1 a cada 8 perguntas, na
  próxima posição. Acertando 5 de 6, sobe de nível (posições mais longe, até 1 a cada 4);
  errando 3, volta. Desafio acertado já conta como nota aprendida e não gasta vaga das
  novidades do dia; errado, vira nota nova para revisar. As posições de antes continuam
  no treino normal.

## 1.14.2 — 18/12/2026

- Celular em pé: o braço ficou mais alto e as cordas mais afastadas (quase o dobro do
  espaço), para o dedo acertar a corda certa. Usa o espaço que sobrava embaixo; deitado,
  nada muda.

## 1.14.1 — 16/12/2026

- Cifras sempre com letras (Bm, Am, Em), como no Brasil. Com os nomes latinos colados
  apareciam coisas como "Sim" (Si menor), "Mim" e "Lám". No campo harmônico cada opção
  mostra também o nome por extenso ("Si menor").

## 1.14.0 — 16/12/2026

- **Campo harmônico**, exercício novo (Acordes e harmonia → Campo harmônico, e na
  Sessão de hoje): que acorde é cada grau, que grau é cada acorde, que acorde do campo
  está na **tablatura** e onde está a **fundamental no braço**. Começa em Dó maior com
  tríades e vai tom a tom (Sol, Fá, Ré…), depois os tons menores e as tétrades; passa
  para o próximo tom com 8 acertos em 10. Depois de responder, mostra o campo inteiro
  com as funções (tônica, subdominante, dominante), as notas do acorde e toca o acorde.
- **Sessão de hoje com mais exercícios:** em "Editar" dá para ligar também Intervalos,
  Acordes no braço e Treino de ouvido (prática livre pelo tempo da etapa, com
  "Concluir etapa"), e guardar a escolha como padrão.
- Abrir uma **página da internet salva** (.mht, .html — por exemplo do Songsterr) agora
  explica que ela não é um arquivo de tablatura e como conseguir o Guitar Pro.

## 1.13.0 — 15/12/2026

- **Abrir Guitar Pro ou MIDI** (Minhas partituras → 🎼): arquivos .gp, .gp5, .gpx, .gp4,
  .gp3 (os dos sites de tablatura) e .mid. Escolha a faixa (violão base, solo…) e a
  tablatura sai nas mesmas cordas e casas do arquivo. Tudo no aparelho, sem internet.
- **Acordes inteiros em Meu repertório:** a pauta e a tablatura da tela de tocar mostram
  todas as notas do acorde, e "Ouvir" toca o acorde. Nos exercícios continua valendo a
  nota mais aguda (a melodia). Vale também para a transcrição de áudio.
- **"Ao salvar, já guardar em ♫ Meu repertório"**: caixinha em todas as formas de criar
  ou importar (lembra a última escolha).
- A leitura dos arquivos Guitar Pro usa o alphaTab (código aberto, licença MPL-2.0).
- Tablatura colada: as notas ficam exatamente nas cordas e casas escritas.

## 1.12.0 — 15/12/2026

- Aba nova **♫ Repertório** (Meu repertório), na barra de baixo: as músicas guardadas
  para **tocar**, separadas dos exercícios. Abre direto a partitura com a tablatura,
  grande, sem nota nem microfone; a tela fica acesa; "Ouvir" toca a melodia (andamento
  ajustável) e marca a nota da vez. Tudo no aparelho, sem internet.
- Em Minhas partituras, "＋ Repertório" põe ou tira uma música do repertório (ou use
  "＋ Adicionar" na própria aba). Editar a música não a tira do repertório.

## 1.11.1 — 15/12/2026

- A 1.11.0 chega pelo **"Atualizar agora"**, sem baixar o .apk: a transcrição funciona
  escolhendo o arquivo de áudio no Claves. O **Compartilhar → Claves** (Telegram/WhatsApp)
  só aparece em quem instalar o .apk novo; sem ele, o app segue normal, sem erro.

## 1.11.0 — 15/12/2026

- **Transcrever áudio** (Minhas partituras → 🎙 Transcrever áudio): mande uma gravação
  (mp3, m4a, ogg do Telegram…) e volta a partitura com **tablatura** de cada instrumento.
  Escolha o violão/guitarra, ouça e salve; depois pratique como qualquer partitura.
  Usa o MuScriptor num serviço seu no Modal (grátis até US$ 30/mês de uso; passo a passo
  em transcricao/LEIA-ME.md). Acordes viram a nota mais aguda (a melodia).
- **Compartilhar → Claves** no Android: um áudio do Telegram/WhatsApp abre direto na
  transcrição. Precisa do .apk novo (opcional; ver 1.11.1).
- Tablatura também na pré-visualização de tabs e MusicXML importados e na tela Praticar
  de Minhas partituras.

## 1.10.1 — 15/12/2026

- **Microfone não pula mais perguntas sozinho:** depois de acertar uma nota, a corda que
  continua vibrando não conta mais como resposta para a pergunta seguinte. Só vale a nota
  tocada depois que a pergunta aparece (ataque novo, ou uma nota sem parentesco com a
  anterior). Vale na Leitura imediata de notas e na leitura nota a nota (frases e obras).
- Se a corda anterior ainda soa forte e a nota nova é uma 4ª, 5ª ou oitava dela, toque com
  firmeza (ou abafe a anterior) para o microfone perceber o ataque.

## 1.10.0 — 12/12/2026

- **Escalas na Leitura imediata de notas:** novo campo "Escala". Escolha uma das 16
  escalas (maior, menores, pentatônicas, blues, modos gregos, hexafônica, diminutas,
  bebop) e a tônica: as questões passam a ser só as notas dessa escala, na região e nas
  cordas escolhidas. Funciona nos dois sentidos (pauta → braço e braço → pauta).
- Ordem: subindo e descendo, só subindo, só descendo, ou notas da escala sorteadas.
  "Uma volta" faz a escala inteira uma vez; no braço → pauta, a casa seguinte fica perto
  da anterior, como na mão.
- Ferramentas → Escalas continua igual.

## 1.9.2 — 07/12/2026

- **Conserto do "Atualizar agora":** o botão aparecia, mas a atualização sempre falhava
  (dizia "sem internet?"). Faltava o código de conferência do pacote que o atualizador exige.
- Por isso, **uma última vez**, é preciso instalar o .apk novo (o aviso já mostra o link
  "Baixar e instalar"). Daí em diante o "Atualizar agora" funciona sem baixar .apk.
- Se a atualização falhar, o aviso agora mostra o motivo e o link do .apk.

## 1.9.1 — 07/12/2026

- **Escrever na pauta pelo celular com precisão:** encoste o dedo na pauta e deslize para
  cima ou para baixo; a nota anda uma linha/espaço a cada pedacinho de arrasto. Enquanto o
  dedo está na pauta a tela não rola (para rolar, arraste por fora dela). A pauta também
  ficou maior em pé.
- O nome da nota escolhida não aparece mais antes de confirmar (não entrega a resposta).
- Botões não deixam mais o texto vazar para fora quando a tela é estreita (ex.: "Confirmar").

## 1.9.0 — 28/11/2026

- **Atualizar sem baixar outro app:** no celular, quando sai versão nova aparece
  **"Atualizar agora"** (no topo e em Configurações → "Procurar atualização"). O app baixa
  só as telas novas (~3 MB), recarrega e o progresso continua. Um .apk novo só será
  preciso quando mudar a parte do Android (o próprio aviso diz quando).
- Esta é a última vez que é preciso instalar o .apk à mão para receber as novidades.

## 1.8.0 — 27/11/2026

Telas do celular redesenhadas para dar foco total à pauta e ao braço.

- **Exercício primeiro:** em pé e deitado, a pauta e o braço ficam no topo; títulos, etapas,
  "Encerrar", microfone, "Nota inicial", "Mostrar nome", "Ver partitura inteira" e "Cores"
  vão para baixo do braço (nada foi tirado).
- **Pauta maior:** o desenho se amplia conforme as notas de cada questão, sem branco
  sobrando; o quadro tem altura fixa, então o braço não muda de lugar.
- **Celular deitado:** a pauta ocupa toda a largura; enunciado, ♭ ♮ ♯ e Confirmar ficam
  na linha do "‹ Estudar"; depois de responder, uma caixinha verde ✔ / vermelha ✖ e o
  "Próxima ›" aparecem no canto da pauta; na leitura de frases, partitura e braço cabem
  juntos na tela.
- **Em pé:** um só botão de avançar, o "Próxima (Enter)", no meio do cabeçalho do quadro de
  resposta (resultado à esquerda, tempo à direita).
- **Braço sem barra de rolagem:** desliza com o dedo (e, no computador, com o mouse quando
  não cabe na tela).
- Títulos centralizados na tela.
- Para quem desenvolve: `celular.html` mostra o app em dois celulares (em pé e deitado) ao
  vivo, e `CLAUDE.md` reúne as regras do projeto.

## 1.7.2 — 27/11/2026

- **App do celular avisa mais rápido quando sai versão nova:** confere a cada 3 horas
  (antes, uma vez por dia) e também ao voltar para o app, que no celular fica dias
  aberto em segundo plano.
- **Botão "Procurar atualização"** em Configurações (só no app Android): confere na hora
  e, se houver versão nova, mostra o link para baixar e instalar por cima.

## 1.7.1 — 27/11/2026

- **Celular — deslizar o braço não marca mais nota**: com o dedo, a nota só vale ao soltar sem ter arrastado.
- **Celular — Próxima à mão**: depois de responder, o resultado e o botão **Próxima ›** aparecem logo abaixo do braço,
  sem precisar rolar a tela.
- **Celular deitado**: pauta e braço cabem juntos na tela; acidentes e Confirmar ficam ao lado da pauta, e a tela se
  posiciona sozinha no exercício a cada questão.
- **Solfejo**: o microfone entra num modo voz — uma nota cantada vira uma só resposta (o deslize até a nota, a consoante
  da sílaba e saltos de oitava do detector não contam mais como notas novas).
- **Instalar no Windows**: `Instalar-Claves-no-Windows.cmd` cria o atalho do Claves no menu Iniciar e na Área de Trabalho.

## 1.7.0 — 26/11/2026

- **Partitura que acompanha a leitura**: antes de começar, a partitura aparece inteira (botão **▶ Começar a ler**).
  Depois, se ela for mais alta que a tela, vira uma janela de até 2 linhas que desce sozinha com a nota da vez,
  com o braço logo abaixo — sem precisar rolar a página. **Ver partitura inteira** mostra tudo de novo no meio do exercício.
- **Ritmo pelo Espaço**: o Espaço bate o ritmo mesmo depois de mexer no andamento ou na caixa de subdivisão,
  e o botão lembra a tecla durante o exercício.
- **Correção**: na pergunta Braço → pauta, a pauta aparecia cheia de linhas a mais até você confirmar.

## 1.6.0 — 19/11/2026

- **App Android de verdade (Claves.apk)**: instala como qualquer app, abre em tela cheia (não como aba do navegador),
  funciona sem internet desde a instalação e usa o microfone. Baixe no celular em
  https://github.com/alexmmoura/leitura-violao/releases/latest/download/Claves.apk e abra o arquivo.
- O .apk é montado de graça pelo GitHub a cada versão marcada, com ícone e tela de abertura do Claves, e sempre
  assinado com a mesma chave — cada versão nova instala por cima da anterior sem perder o progresso.
- No app, um aviso mostra quando sai versão nova (consulta anônima ao GitHub, no máximo uma vez por dia).
- No app, **Exportar backup** abre o Compartilhar do Android (Drive, WhatsApp, e-mail…).
- Configurações (no navegador) ganhou o link para baixar o app Android.
- Margem para a barra de status do celular no topo das telas.

## 1.5.0 — 19/11/2026

- **302 obras originais de violão** na tela Obras clássicas: Giuliani (85), Sor (56), Horetzky (48), Carcassi (33),
  Kníže, Aguado, Bach (Suíte BWV 1006a, Prelúdio BWV 997), Mertz, Carulli, Coste, Matiegka, Tárrega ("Lágrima",
  "Adelita", "Capricho Árabe") e outros — todos mortos há mais de 70 anos (domínio público no Brasil), nas
  edições livres do Mutopia Project. Ficam na tonalidade e na oitava originais (clave de Sol com 8).
- Delas fica a **melodia** (a voz de cima; nos duos de violão, a parte do 1º violão), sem baixo nem acompanhamento.
  Obras com quiálteras ou fusas param antes do primeiro compasso que as tem; as que as têm logo no começo ficaram
  de fora (66), assim como os compositores vivos ou mortos há menos de 70 anos.
- Opção **"Só obras originais de violão"**: vale para a lista e para a escolha da próxima obra (automático tipo Anki).
- Cada obra do Mutopia mostra o crédito da edição e a licença (domínio público, CC BY ou CC BY-SA).
- Nomes de compositor das melodias irlandesas sem aspas soltas ("Tradicional (Irlanda; recolhida por F. O'Neill)").
- Baden Powell, Villa-Lobos, Pixinguinha, Dilermando Reis e outros autores do século XX **não** entram: as obras
  deles ainda têm direitos autorais.

## 1.4.0 — 18/11/2026

- **1.932 obras em domínio público** na tela Obras clássicas: aos 22 trechos escritos à mão somam-se 1.910 melodias
  baixadas do corpus aberto do music21 — 391 corais de Bach (voz do soprano), O'Neill's Music of Ireland e
  Ryan's Mammoth Collection (1883). Tonalidades difíceis transpostas para Fá, Dó, Sol, Ré, Lá ou Mi e oitava
  ajustada ao braço. Ficaram de fora: melodias com quiálteras (ainda não suportadas) e títulos ofensivos da época.
- Níveis recalibrados (59 / 247 / 1.025 / 308 / 271 obras do nível 1 ao 5); no automático o nível seguinte abre
  com 10 obras aprovadas (ou 80% do nível, o que for menor).
- Lista por **abas de nível**, **busca** por obra ou compositor e "mostrar mais"; o acervo carrega à parte
  (não pesa na abertura do app) e funciona sem internet.
- **Partitura em "papel"**: tinta preta em fundo creme, como partitura impressa; linhas alinhadas aos pixels
  (sem borrão); pauta de tamanho fixo e grande; barras de colcheia param nas pausas e agrupam por tempo;
  anacruse mais estreita. Pode ser desligada em Configurações → Aparência.
- Importação de MusicXML junta "fim de repetição + anacruse" num compasso só (sem pausas inventadas).

## 1.3.0 — 18/11/2026

- **Sessão de hoje** na tela inicial: o treino do dia já montado (notas, revisões dos outros módulos,
  leitura de frases, leitura rítmica e uma obra clássica), com um botão para começar.
- **Editar** a sessão: quanto tempo você tem hoje (5 a 45 min), quais atividades entram e, se quiser,
  um nível fixo. Dá para pular uma etapa ou parar e continuar mais tarde no mesmo dia.
- **Dificuldade automática** quando você começa sem editar: a leitura de frases sobe um degrau com
  3 frases aprovadas seguidas e desce com 2 reprovadas (13 degraus); as obras sobem de nível como no Anki;
  as lições rítmicas seguem a ordem.
- **Sua semana**: dias seguidos de estudo, exercícios e acerto dos últimos 7 dias.

## 1.2.0 — 18/11/2026

- **Obras clássicas (níveis 1–5)**: nova tela com 22 trechos de obras e canções em domínio público
  (Beethoven, Mozart, Bach/Petzold, Dvořák, Pachelbel, Haydn, Satie, tradicionais), só a melodia, escrita para violão.
- **Nível escolhido ou automático (tipo Anki)**: cada obra tem agendamento próprio (FSRS): as que você lê bem
  voltam cada vez mais tarde, as que erra voltam logo; o nível sobe sozinho com 80% do nível aprovado.
- As revisões de obras vencidas aparecem em **Meu treinamento**.
- Os mesmos modos da leitura de partituras: nota a nota, contínuo, no violão e solfejo.

## 1.1.0 — 17/11/2026

- **Frases (leitura de partituras e solfejo)**: a nota inteira fica colorida ao responder
  (antes só a haste mudava de cor) e a pauta ficou ~25% maior.
- **Revisão de notas**: no modo nota a nota, clique numa nota já respondida para ver o que era
  pedido, o que você marcou e onde ficava no braço.
- **Legenda das cores** discreta no canto (ⓘ Cores): azul = nota da vez, verde = certa,
  amarelo = nota certa fora da região (ou fora do tempo, nos modos com metrônomo), vermelho = errada.
- **Mais nitidez**: linhas da pauta mais grossas; cordas e trastes do braço mais grossos e claros.

## 1.0.0 — 17/11/2026

Primeira versão numerada. Reúne tudo feito até aqui:

- **Leitura de partituras**: frases geradas por região do braço (posição aberta, II, V…),
  com modo foco (as opções somem durante a prática e o menu lateral se recolhe) e
  pauta que se ajusta à largura da tela.
- **Leitura imediata de notas (flashcards)**: quadro de resposta com rótulos
  ("Pedida", "Você marcou", "Como achar", "Dica") e nome da nota nas bolinhas do braço.
- **Frases e solfejo**: a bolinha que você marcou mostra o nome da nota, ao lado da
  nota certa; botão 👀 para mostrar/esconder o nome da nota da vez.
- **Pauta**: linhas suplementares mais grossas e fáceis de contar.
- **Guia "Como estudar"**: seção visual sobre posições no braço (o que é “V posição”).
- Solfejo, leitura rítmica, ritmo livre, treinamento por posição, intervalos, acordes,
  treinamento auditivo, minhas partituras, estatísticas e backup dos dados.
- Funciona sem internet (app instalável) e é publicado no GitHub Pages.
- Testes automáticos da lógica (169) e das telas principais (6).
