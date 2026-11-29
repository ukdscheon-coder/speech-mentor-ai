window.createVoiceCoaching = function ({ stopPlayback, speak }) {
  const byId = id => document.getElementById(id);
  const section = byId('coaching-followup');
  const form = byId('coaching-question-form');
  const input = byId('coaching-question');
  const voice = byId('coaching-voice');
  const send = byId('coaching-send');
  const stop = byId('coaching-stop');
  const status = byId('coaching-status');
  const turns = byId('coaching-turns');
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  let context;
  let recognition;
  let request;
  let history = [];

  function cancel() {
    const activeRecognition = recognition;
    recognition = null;
    if (activeRecognition) activeRecognition.abort();
    request?.abort();
    request = null;
    voice.textContent = '음성으로 질문하기';
    send.disabled = false;
    voice.disabled = false;
    stop.hidden = true;
    status.textContent = '';
  }

  function reset() {
    cancel();
    context = null;
    history = [];
    input.value = '';
    turns.replaceChildren();
    section.hidden = true;
  }

  function show(result) {
    reset();
    context = result;
    section.hidden = false;
    voice.hidden = !Recognition;
  }

  voice.onclick = () => {
    if (!context || !Recognition || request) return;
    if (recognition) {
      recognition.stop();
      return;
    }
    stopPlayback();
    stop.hidden = true;
    const current = new Recognition();
    recognition = current;
    current.lang = context.feedbackLanguage;
    current.interimResults = false;
    current.onresult = event => {
      if (recognition !== current) return;
      input.value = Array.from(event.results).map(result => result[0].transcript).join(' ').slice(0, 600);
      status.textContent = '질문을 확인하고 보내세요.';
    };
    current.onerror = () => {
      if (recognition === current) status.textContent = '음성을 인식하지 못했습니다. 다시 말하거나 질문을 입력해 주세요.';
    };
    current.onend = () => {
      if (recognition !== current) return;
      recognition = null;
      voice.textContent = '음성으로 질문하기';
      send.disabled = false;
    };
    try {
      current.start();
      send.disabled = true;
      voice.textContent = '질문 녹음 마치기';
      status.textContent = '질문을 듣고 있습니다.';
    } catch {
      recognition = null;
      status.textContent = '음성 입력을 시작하지 못했습니다. 질문을 직접 입력해 주세요.';
    }
  };

  form.onsubmit = async event => {
    event.preventDefault();
    const question = input.value.trim();
    if (!context || !question || recognition || request) return;
    if (!window.speechSession.get()) {
      const link = document.createElement('a');
      link.href = '/account.html';
      link.textContent = '내 계정에서 로그인';
      status.replaceChildren('후속 코칭을 이용하려면 ', link, '해 주세요.');
      return;
    }
    stopPlayback();
    stop.hidden = true;
    const controller = new AbortController();
    request = controller;
    send.disabled = true;
    voice.disabled = true;
    status.textContent = '코치가 답변을 준비하고 있습니다.';
    try {
      const { reply } = await window.speechSession.request('/api/interactive-mentor', {
        method: 'POST',
        signal: controller.signal,
        body: JSON.stringify({ mode: 'practice-followup', ...context, question, history })
      });
      if (request !== controller) return;
      history = [...history.slice(-2), { question, reply }];
      for (const [label, value] of [['내 질문', question], ['코치', reply]]) {
        const message = document.createElement('p');
        message.textContent = label + ' · ' + value;
        turns.append(message);
      }
      input.value = '';
      status.textContent = '';
      stop.hidden = false;
      await speak(reply, context.feedbackLanguage);
    } catch {
      if (request === controller) status.textContent = '코칭 답변을 받지 못했습니다. 로그인과 연결 상태를 확인한 뒤 다시 시도해 주세요.';
    } finally {
      if (request === controller) {
        request = null;
        send.disabled = false;
        voice.disabled = false;
        stop.hidden = true;
      }
    }
  };

  stop.onclick = () => {
    cancel();
    stopPlayback();
  };

  return { cancel, reset, show };
};
