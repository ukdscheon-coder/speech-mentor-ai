# Speech Claude TTS server (MeloTTS)

Free, open-source (MIT) multilingual voice for English, Korean, Japanese, Chinese, Spanish and French.

## Run locally
```bash
git clone https://github.com/myshell-ai/MeloTTS.git && cd MeloTTS
pip install -e .            # follow MeloTTS docs for Japanese (unidic) and Korean dependencies
python -m unidic download   # Japanese only
cd /path/to/speech-claude/tts-server
pip install -r requirements.txt
uvicorn app:app --host 127.0.0.1 --port 8000
```

## Use from the app
`src/voices.js` → `synthesiseMelo('http://127.0.0.1:8000', text, 'ko')` returns a WAV blob to play.

## Notes
- The first request for each language loads its model, so it is slow. Warm up with `/health` or a short request.
- Cloudflare Workers cannot run PyTorch models. Host this on a machine you control or a container host, and call it from the app.
- Check the licence of any model you publish. MeloTTS code is MIT; confirm each model card before commercial use.
