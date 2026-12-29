# Claves — notas para o Claude

App de leitura de partitura no violão (PWA + app Android). Tudo em português do Brasil:
textos do app, mensagens de commit (sem acentos) e conversa com o usuário.

## Comandos

- `npm install` — primeira vez num PC novo (precisa do Node.js 20 ou mais novo).
- `npm run dev` — servidor de desenvolvimento (Vite).
- `npm test` — testes (vitest). `npm run build` — checa tipos e monta `dist/`.
- `dist/` é versionado de propósito (o `Iniciar.cmd` abre o app sem internet): rode
  `npm run build` antes de cada commit para ele acompanhar o código.

## Prévia de celular (para ajustar a tela junto com o usuário)

Com `npm run dev` ligado, abra **`/celular.html`** (ex.: `http://localhost:5173/celular.html`):
mostra o app em dois celulares lado a lado, em pé (412 × 915) e deitado (915 × 412), ao
vivo. Só existe no desenvolvimento; não vai para o site.

## Versões e publicação

- `CHANGELOG.md` explica o número MAIOR.MENOR.CORREÇÃO. Para lançar: anotar a seção,
  `npm version X.Y.Z --no-git-tag-version`, `npm run build`, testes, commit.
- Enviar para `main` publica o site (GitHub Pages: https://alexmmoura.github.io/leitura-violao/).
- A etiqueta `vX.Y.Z` monta o `Claves.apk` no GitHub.
- **Atualização no celular sem baixar .apk:** cada envio para `main` publica no site
  `app-update/update.json` + um .zip da `dist`; o app Android mostra "Atualizar agora",
  baixa só as telas e recarrega (plugin `@capgo/capacitor-updater`, sem nada automático e
  sem estatísticas). Basta subir a versão no `package.json` e enviar.
- **Mudou algo nativo** (plugin novo, permissão, `android/`, `capacitor.config.ts`)?
  Suba `clavesMinApk` no `package.json` para essa versão e lance a etiqueta: aí o app
  oferece baixar o .apk novo em vez de atualizar só as telas.
- **Transcrição de áudio** (Repertório → ＋ Adicionar → Criar ou importar): o app manda o áudio
  para `transcricao/servico.py` (MuScriptor, no Modal do usuário, placa T4) e recebe um MIDI
  por instrumento; `src/core/score/midi.ts` vira partitura de uma voz + tablatura. Publicado
  pelo workflow `transcricao.yml` (secrets `MODAL_TOKEN_ID`/`MODAL_TOKEN_SECRET`). Endereço e
  chave do serviço ficam só no aparelho (localStorage, fora do backup). Contas: `transcricao/LEIA-ME.md`.
  **PDFs do aluno** (`src/data/pdfs.ts`, leitor `PdfView.tsx` com pdf.js): banco à parte, só no
  aparelho, fora do backup. Os PDFs do professor nunca entram no repositório (é público): `src/data/teacherPdfs.ts` só lista os
  endereços e o aparelho busca direto do site dele.
  Sem link do YouTube (regras do YouTube e bloqueios): só arquivo ou "Compartilhar → Claves".
- Só enviar (`git push`) ou criar etiqueta com o OK do usuário.
- `claves-v2.ico` nunca entra em commit (está no `.gitignore`).
- A chave que assina o APK NÃO fica no repositório (secrets do GitHub); nunca pedir nem
  mostrar a senha dela.

## Exercício em tela limpa (pedido do usuário, dez/2026)

- Durante o exercício só aparecem: o exercício, voltar, som, avançar e o resultado. **Nada de
  texto novo na tela do exercício**: apoio (título, opções, dica, contador, microfone) leva a
  classe `extra` e só abre com o botão ⓘ (`src/ui/focus.ts`, classes `is-exercise`/`is-focus`).
- Resultado sempre com `src/ui/Result.tsx`: ✔ Certo / ✖ Errado, resposta em uma linha,
  "Próxima" e um resumo sempre à vista: linhas curtas, **sem repetir** o que a pauta ou o
  braço já mostram e sem dizer "maior" (a cifra sem "m" já diz).
- Cores do acerto no braço (`byRegister` em `Fretboard.tsx`): azul grave, verde médio, amarelo
  agudo; vermelho é sempre erro. A região troca no Dó (mapa do professor do usuário).
- **Repertório** (`RepertoireShelfPage.tsx`) é só para tocar com o violão na mão: nada para responder nem
  clicar. Prateleiras **Novo** e **Dominado** (botão "Mover") juntam músicas do app, PDFs e partituras do
  aluno; "＋ Adicionar" abre PDF, música do app ou Criar ou importar (`ScoresPage`). Exercício fica em Estudar.
- Módulo avulso abre na escolha das opções + "Começar" (`useStart`).

## Como o usuário quer as telas no celular (decidido junto, nov/2026)

- **Foco total na pauta e no braço.** Em pé e deitado, o exercício vem primeiro; títulos,
  etapas, "Encerrar", microfone, "Nota inicial", "Mostrar nome", "Ver partitura inteira",
  "Cores" e textos de informação só aparecem com o ⓘ, e aí ficam **embaixo** do braço
  (CSS `order`, `styles.css`).
- **Simetria.** Títulos centralizados na tela (não no espaço que sobra); grupos de botões
  centralizados.
- **Deitado:** enunciado, ♭ ♮ ♯ e Confirmar sobem para a linha do "‹ Estudar"; a pauta
  ocupa toda a largura; pauta e braço cabem juntos sem rolar; depois de responder, uma
  caixinha verde ✔ / vermelha ✖ e o "Próxima ›" aparecem no canto da pauta.
- **Em pé:** um só botão de avançar — o "Próxima" no meio do cabeçalho do quadro
  de retorno (resultado à esquerda, tempo à direita, só com o ⓘ).
- **Pauta sem branco sobrando:** `Staff.tsx` amplia o desenho conforme as notas da
  questão, num quadro de altura fixa (o braço não muda de lugar). A pauta clicável
  ("Escreva na pauta") mostra a faixa toda, Mi3 a Si6.
- **Braço sem barra de rolagem:** desliza com o dedo; com o mouse também arrasta quando não
  cabe na tela. Toque/clique sem arrastar marca a nota.
