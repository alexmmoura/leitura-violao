"""
Serviço de transcrição do Claves (roda no Modal, com placa de vídeo).

O app manda um arquivo de áudio; o MuScriptor (github.com/muscriptor/muscriptor)
devolve um MIDI com um instrumento por faixa, compassos e andamento. O Claves lê o
MIDI e monta a partitura e a tablatura.

Como funciona a API (o app usa estas duas rotas):
  POST /transcrever        corpo multipart: audio (arquivo), modelo (small|medium|large),
                           instrumentos ("todos" ou "violao")  →  {"id": "..."}
  GET  /resultado/{id}     →  {"pronto": false}  ou  {"pronto": true, "midi": "<base64>", "bpm": 92.0}
                           ou {"pronto": true, "erro": "..."}
Toda chamada leva o cabeçalho  X-Claves-Chave: <a chave que você criou no Modal>.

Publicar (uma vez, e de novo só se este arquivo mudar):  modal deploy transcricao/servico.py
Passo a passo das contas: transcricao/LEIA-ME.md
"""

import base64
import hmac
import os
import tempfile

import modal

app = modal.App("claves-transcricao")

# Modelos baixados ficam guardados aqui (não baixa de novo a cada uso).
cache = modal.Volume.from_name("claves-transcricao-cache", create_if_missing=True)

gpu_image = (
    modal.Image.debian_slim(python_version="3.12")
    .apt_install("ffmpeg", "libsndfile1")
    .pip_install("muscriptor==0.4.0")
    .env({"HF_HOME": "/cache/hf", "HOME": "/cache/home"})
)

web_image = modal.Image.debian_slim(python_version="3.12").pip_install("fastapi[standard]")

GUITARRAS = ["acoustic_guitar", "clean_electric_guitar", "distorted_electric_guitar"]
MODELOS = {"small", "medium", "large"}
MAX_BYTES = 40 * 1024 * 1024  # 40 MB de áudio por envio


@app.cls(
    image=gpu_image,
    gpu="T4",
    volumes={"/cache": cache},
    secrets=[modal.Secret.from_name("huggingface")],  # HF_TOKEN (licença do modelo aceita)
    timeout=20 * 60,
    scaledown_window=120,  # desliga 2 min depois do último uso (não gasta crédito parado)
)
class Transcritor:
    modelo: str = modal.parameter(default="medium")

    @modal.enter()
    def carregar(self):
        from muscriptor.transcription_model import TranscriptionModel

        self.model = TranscriptionModel.load_model(self.modelo, device="cuda")
        cache.commit()

    @modal.method()
    def transcrever(self, audio: bytes, nome: str, so_violao: bool) -> dict:
        from muscriptor.utils.midi import ExportOptions

        sufixo = os.path.splitext(nome)[1].lower() or ".mp3"
        with tempfile.NamedTemporaryFile(suffix=sufixo) as f:
            f.write(audio)
            f.flush()
            try:
                midi, grade = self.model.transcribe_and_postprocess(
                    f.name,
                    instruments=GUITARRAS if so_violao else None,
                    detect_tempo="best-effort",
                    export=ExportOptions(quantize=True, fill_gaps=0.25, trim_leading_bars=True),
                )
            except Exception as e:  # o app mostra a mensagem
                return {"erro": f"Não consegui transcrever: {e}"}
        bpm = getattr(grade, "bpm", None) if grade is not None else None
        return {"midi": base64.b64encode(midi).decode(), "bpm": bpm}


@app.function(image=web_image, secrets=[modal.Secret.from_name("claves-chave")])  # CLAVES_CHAVE
@modal.asgi_app()
def api():
    from fastapi import FastAPI, Form, Header, HTTPException, UploadFile
    from fastapi.middleware.cors import CORSMiddleware

    web = FastAPI(title="Claves — transcrição")
    # o app roda no GitHub Pages, no app Android e em localhost
    web.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["GET", "POST"], allow_headers=["*"])

    def conferir(chave: str | None):
        if not chave or not hmac.compare_digest(chave, os.environ["CLAVES_CHAVE"]):
            raise HTTPException(status_code=401, detail="Chave do Claves errada.")

    @web.get("/")
    def ola():
        return {"servico": "claves-transcricao", "ok": True}

    @web.post("/transcrever")
    async def iniciar(
        audio: UploadFile,
        modelo: str = Form("medium"),
        instrumentos: str = Form("todos"),
        x_claves_chave: str | None = Header(None),
    ):
        conferir(x_claves_chave)
        if modelo not in MODELOS:
            raise HTTPException(status_code=400, detail="Modelo deve ser small, medium ou large.")
        dados = await audio.read()
        if not dados:
            raise HTTPException(status_code=400, detail="Arquivo de áudio vazio.")
        if len(dados) > MAX_BYTES:
            raise HTTPException(status_code=413, detail="Arquivo grande demais (máximo 40 MB).")
        chamada = Transcritor(modelo=modelo).transcrever.spawn(dados, audio.filename or "audio.mp3", instrumentos == "violao")
        return {"id": chamada.object_id}

    @web.get("/resultado/{id}")
    def resultado(id: str, x_claves_chave: str | None = Header(None)):
        conferir(x_claves_chave)
        try:
            r = modal.FunctionCall.from_id(id).get(timeout=0)
        except (TimeoutError, modal.exception.TimeoutError):
            return {"pronto": False}
        except Exception as e:
            return {"pronto": True, "erro": f"A transcrição falhou: {e}"}
        return {"pronto": True, **r}

    return web
