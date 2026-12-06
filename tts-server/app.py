"""Self-hosted MeloTTS endpoint. Open-source (MIT), CPU real-time.

POST /tts  {"text": "...", "lang": "ko", "speed": 1.0}  ->  audio/wav
"""
import io
import os
import tempfile

from fastapi import FastAPI, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field

from melo.api import TTS

# App language code -> MeloTTS language and default speaker key
LANGS = {
    "en": ("EN", "EN-Default"),
    "ko": ("KR", "KR"),
    "ja": ("JP", "JP"),
    "zh": ("ZH", "ZH"),
    "es": ("ES", "ES"),
    "fr": ("FR", "FR"),
}

app = FastAPI(title="Speech Claude TTS")
DEVICE = os.environ.get("TTS_DEVICE", "cpu")
_models: dict[str, TTS] = {}


def model_for(code: str) -> TTS:
    if code not in _models:
        _models[code] = TTS(language=LANGS[code][0], device=DEVICE)
    return _models[code]


class Req(BaseModel):
    text: str = Field(min_length=1, max_length=2000)
    lang: str
    speed: float = Field(default=1.0, ge=0.5, le=1.5)


@app.get("/health")
def health():
    return {"ok": True, "languages": sorted(LANGS)}


@app.post("/tts")
def tts(req: Req):
    if req.lang not in LANGS:
        raise HTTPException(400, f"unsupported language: {req.lang}")
    m = model_for(req.lang)
    speaker = m.hps.data.spk2id[LANGS[req.lang][1]]
    with tempfile.NamedTemporaryFile(suffix=".wav") as f:
        m.tts_to_file(req.text, speaker, f.name, speed=req.speed)
        data = f.read()
    return Response(content=data, media_type="audio/wav")
