"""Self-hosted free TTS for Speech Mentor AI. Open-source, no paid keys.

Routing:
  en, es, fr -> Kokoro-82M (Apache 2.0). Several voices per language.
  ko, ja, zh -> MeloTTS (MIT).

POST /tts  {"text": "...", "lang": "en", "speed": 1.0, "voice": "af_heart"}  -> audio/wav (24 kHz or 44.1 kHz)
GET  /voices                                                               -> voice ids per language
GET  /health
"""
import io
import os
import tempfile

import numpy as np
import soundfile as sf
from fastapi import FastAPI, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field

DEVICE = os.environ.get("TTS_DEVICE", "cpu")

# Kokoro: app language -> (Kokoro language code, voice ids). Voice ids follow the Kokoro naming:
# first letter = accent (a American, b British, e Spanish, f French), second = gender (f, m).
KOKORO = {
    "en": ("a", ["af_heart", "af_bella", "af_nicole", "am_adam", "am_michael", "bf_emma", "bm_george"]),
    "es": ("e", ["ef_dora", "em_alex"]),
    "fr": ("f", ["ff_siwis"]),
}
KOKORO_RATE = 24000
# MeloTTS: app language -> (MeloTTS language, default speaker key)
MELO = {"ko": ("KR", "KR"), "ja": ("JP", "JP"), "zh": ("ZH", "ZH")}

app = FastAPI(title="Speech Mentor free TTS")
_kokoro = {}
_melo = {}


def kokoro_pipeline(code):
    if code not in _kokoro:
        from kokoro import KPipeline  # pip install kokoro>=0.9.2
        _kokoro[code] = KPipeline(lang_code=code)
    return _kokoro[code]


def melo_model(lang):
    if lang not in _melo:
        from melo.api import TTS  # MeloTTS installed from its repository
        _melo[lang] = TTS(language=MELO[lang][0], device=DEVICE)
    return _melo[lang]


class Req(BaseModel):
    text: str = Field(min_length=1, max_length=2000)
    lang: str
    speed: float = Field(default=1.0, ge=0.5, le=1.5)
    voice: str | None = None


@app.get("/health")
def health():
    return {"ok": True, "kokoro": sorted(KOKORO), "melo": sorted(MELO)}


@app.get("/voices")
def voices():
    out = {code: vs for code, (_, vs) in KOKORO.items()}
    out.update({code: [f"{MELO[code][1]} (MeloTTS)"] for code in MELO})
    return out


def wav_bytes(audio, rate):
    buf = io.BytesIO()
    sf.write(buf, audio, rate, format="WAV", subtype="PCM_16")
    return buf.getvalue()


@app.post("/tts")
def tts(req: Req):
    lang = req.lang.split("-")[0].lower()
    if lang in KOKORO:
        code, allowed = KOKORO[lang]
        voice = req.voice if req.voice in allowed else allowed[0]
        chunks = [audio for _, _, audio in kokoro_pipeline(code)(req.text, voice=voice, speed=req.speed)]
        if not chunks:
            raise HTTPException(502, "no audio generated")
        return Response(content=wav_bytes(np.concatenate(chunks), KOKORO_RATE), media_type="audio/wav")
    if lang in MELO:
        model = melo_model(lang)
        speaker = model.hps.data.spk2id[MELO[lang][1]]
        fd, path = tempfile.mkstemp(suffix=".wav")
        os.close(fd)
        try:
            model.tts_to_file(req.text, speaker, path, speed=req.speed)
            with open(path, "rb") as f:
                return Response(content=f.read(), media_type="audio/wav")
        finally:
            os.remove(path)
    raise HTTPException(400, f"unsupported language: {req.lang}")
