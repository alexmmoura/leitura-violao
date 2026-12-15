# Transcrição de músicas (MuScriptor no Modal)

O Claves manda o áudio para um serviço **seu** no [Modal](https://modal.com) (servidores com
placa de vídeo, cobrados por segundo de uso). O serviço roda o
[MuScriptor](https://github.com/muscriptor/muscriptor) e devolve um MIDI por instrumento; o
Claves monta a partitura e a tablatura. Funciona com o PC desligado.

- **Custo:** o plano grátis do Modal dá **US$ 30 de crédito por mês**. A placa T4 custa cerca
  de US$ 0,54 por hora ligada, então dá para centenas de músicas por mês. O serviço desliga
  2 minutos depois do último uso (parado não gasta).
- **Licença do modelo:** CC BY-NC 4.0 — **só uso não comercial** (estudo pessoal, ok).
- **Privacidade:** o áudio só passa pelo seu serviço; nada fica guardado lá depois.

## Passo a passo (uma vez só)

Nenhuma chave/senha deste passo a passo vai para o repositório nem para o Claude: você cola
cada uma direto no site indicado.

### 1. Hugging Face (de onde vem o modelo)
1. Crie uma conta grátis em <https://huggingface.co/join>.
2. Abra a página do modelo (o link está no README do MuScriptor:
   <https://github.com/muscriptor/muscriptor>) e clique em **aceitar a licença**. Faça isso
   para o tamanho que for usar (o padrão é o *medium*; aceite também o *small* se quiser a
   opção rápida).
3. Em <https://huggingface.co/settings/tokens> crie um token do tipo **Read**. Copie.

### 2. Modal (onde o serviço roda)
1. Crie uma conta grátis em <https://modal.com> (dá para entrar com o GitHub).
2. Em **Secrets** → **Create new secret** → **Custom**:
   - nome `huggingface`, chave `HF_TOKEN`, valor = o token do passo 1.3.
3. Crie outro secret **Custom**:
   - nome `claves-chave`, chave `CLAVES_CHAVE`, valor = uma senha comprida inventada por você
     (ex.: 30 letras e números). Ela impede que outras pessoas usem o seu serviço.
     Guarde-a: você vai colá-la no Claves.
4. Em **Settings → API Tokens** → **New token**. Aparecem dois valores: *Token ID* e
   *Token Secret*.

### 3. GitHub (publica o serviço sozinho)
1. Em <https://github.com/alexmmoura/leitura-violao/settings/secrets/actions> →
   **New repository secret**:
   - `MODAL_TOKEN_ID` = o *Token ID* do passo 2.4;
   - `MODAL_TOKEN_SECRET` = o *Token Secret* do passo 2.4.
2. Em **Actions → Publicar transcrição → Run workflow**. Em alguns minutos fica verde.
3. No Modal, em **Apps → claves-transcricao**, copie o endereço do app `api`
   (algo como `https://SEU-USUARIO--claves-transcricao-api.modal.run`).

### 4. No Claves
**Minhas partituras → 🎙 Transcrever áudio → Configurar serviço**: cole o endereço (3.3) e a
chave do Claves (2.3). Pronto. Esses dois dados ficam só no aparelho; faça isso no PC e no
celular.

## Dicas
- A primeira transcrição depois de um tempo parado demora mais (liga a máquina e carrega o
  modelo). As seguintes são mais rápidas.
- **Todos os instrumentos** costuma acertar melhor e você escolhe a faixa do violão/guitarra.
  **Só violão/guitarra** obriga o modelo a escrever tudo como violão (bom para gravações só
  de violão).
- O Claves lê uma voz por vez: quando há acordes, fica a nota mais aguda (a melodia).
