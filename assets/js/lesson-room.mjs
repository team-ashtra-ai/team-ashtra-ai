// Two participants only. The server checks a live booking on every poll.
// Chat, shared text and board strokes travel directly over the data channel.
const path = '/rest/v1/rpc/ashtra_lesson_room';
const el = (type, label, cls) => {
  const n = document.createElement(type);
  if (label) n.textContent = label;
  if (cls) n.className = cls;
  return n;
};
function add(parent, ...children) {
  parent.append(...children.filter(Boolean));
  return parent;
}
function button(label, run) {
  const n = el('button', label);
  n.type = 'button';
  n.onclick = run;
  return n;
}
const row = (...nodes) => add(el('div', '', 'sd-row'), ...nodes);
const detail = (text, ...nodes) => add(el('details', '', 'sd-disclosure'), el('summary', text), ...nodes);
const stop = (stream) => stream?.getTracks().forEach((track) => track.stop());

// Each picker belongs to one peer connection. A late picker result must never
// replace a new peer's camera, even if the previous dialog was still open.
export function screenSession(pick, preview, failed) {
  let active;
  async function cancel(restore=true) {
    const session=active;
    if (!session) return;
    active=null;
    stop(session.capture);
    preview(null);
    if (restore && session.capture) {
      try { await session.sender.replaceTrack(session.camera); }
      catch { if (!active) failed(); }
    }
  }
  async function toggle(sender,camera) {
    if (active) return active.capture ? cancel() : undefined;
    const session=active={sender,camera};
    try {
      const capture=await pick();
      if (active!==session) return stop(capture);
      session.capture=capture;
      const track=capture.getVideoTracks()[0];
      if (!track || track.readyState==='ended') throw Error('Capture ended');
      track.onended=()=>{ if (active===session) void cancel(); };
      await sender.replaceTrack(track);
      if (active===session) preview(capture);
    } catch {
      if (active!==session) return;
      await cancel();
      if (!active) failed();
    }
  }
  return {toggle,cancel};
}

export function guestRoom(api, guest) {
  const pt = new URLSearchParams(location.search).get('lang') === 'pt';
  const t = (en, br) => (pt ? br : en);
  const host = document.querySelector('#guest');
  document.documentElement.lang = pt ? 'pt-BR' : 'en';
  host.querySelector('h1').textContent = t('Private classroom', 'Sala de aula privada');
  const valid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(guest);
  host.querySelector('p').textContent = valid
    ? t(
        'Use one device. Test your microphone, choose a camera or join with audio only.',
        'Use um dispositivo. Teste o microfone, escolha a câmera ou entre apenas com áudio.',
      )
    : t(
        'Open the private link in your latest lesson email.',
        'Abra o link privado do e-mail mais recente da aula.',
      );
  const post = async (route, body) => {
    const res = await fetch(api + route, {
      method: 'POST',
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(12000),
      headers: {
        'Content-Type': 'application/json',
        apikey: 'sb_publishable_O7ivqw2NZAkH_tfFu-cq5g_g9cgFGB9',
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw Object.assign(Error('Denied'), { status: res.status });
    return res.json();
  };
  const support = el('a', t('Contact the school', 'Falar com a escola'));
  support.href = pt ? '/pt-br/contact/' : '/contact/';
  host.append(
    row(
      valid ? button(t('Open classroom', 'Abrir sala'), () => startClass({ host, guest, post, pt })) : null,
      support,
    ),
  );
}

function studyTools(t, send, teacher) {
  const log = el('div', '', 'sd-chat');
  log.setAttribute('role', 'log');
  const msg = el('input');
  msg.maxLength = 1000;
  msg.required = true;
  msg.placeholder = t('Type a message', 'Digite uma mensagem');
  msg.setAttribute('aria-label', msg.placeholder);
  const form = add(el('form', '', 'sd-row'), msg, el('button', t('Send', 'Enviar')));
  const append = (mine, text) => {
    if (log.childElementCount >= 150) log.firstChild.remove();
    log.append(el('p', (mine ? t('You · ', 'Você · ') : t('Partner · ', 'Colega · ')) + text));
    log.scrollTop = log.scrollHeight;
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    if (msg.value.trim() && send('chat', msg.value)) {
      append(true, msg.value);
      msg.value = '';
    }
  };
  const chat = detail(t('Chat', 'Conversa'), log, form);
  chat.open = true;
  const writing = el('textarea'),
    count = el('output'),
    clock = el('strong');
  writing.rows = 7;
  writing.maxLength = 12000;
  const label = t('Shared writing', 'Escrita compartilhada');
  writing.setAttribute('aria-label', label);
  const recount = () =>
    (count.textContent = (writing.value.match(/\S+/gu) || []).length + t(' words', ' palavras'));
  writing.oninput = () => {
    recount();
    send('writing', writing.value);
  };
  recount();
  let until = 0;
  const exercises = el('select');
  exercises.setAttribute('aria-label', t('Practice', 'Prática'));
  const topics = [
    [t('Choose a task', 'Escolha uma tarefa'), ''],
    [
      'IELTS · Speaking',
      'Describe a place where you like to read. Say how you found it, when you go there and why it suits you.',
    ],
    [
      'IELTS · Writing',
      'Some cities are reducing space for cars to improve public transport. Discuss the advantages and disadvantages and give your view.',
    ],
    [
      t('Academic English', 'Inglês acadêmico'),
      'Explain the main finding in a paper you have read. Separate the evidence from your interpretation.',
    ],
    [
      t('Interview practice', 'Entrevista'),
      'Tell me about a time you changed your approach after receiving feedback. What did you do next?',
    ],
    [
      'Celpe-Bras',
      'Escreva uma mensagem à associação de moradores propondo um projeto para melhorar a praça do bairro. Explique o problema e convide os moradores a participar.',
    ],
    [
      'Português · Dia a dia',
      'Você precisa remarcar um atendimento. Explique o motivo, pergunte sobre os horários e confirme a nova data.',
    ],
  ];
  for (const [name, value] of topics) exercises.add(new Option(name, value));
  const prompt = el('p');
  exercises.onchange = () => {
    if (send('task', exercises.value)) prompt.textContent = exercises.value;
  };
  function startTimer(minutes) {
    until = minutes ? Date.now() + minutes * 60000 : 0;
    send('timer', until);
  }
  function tick() {
    const n = Math.max(0, Math.ceil((until - Date.now()) / 1000));
    clock.textContent = until ? Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0') : '';
  }
  const save = button(t('Save text', 'Salvar texto'), () => {
    const a = el('a');
    a.href = URL.createObjectURL(
      new Blob([prompt.textContent + '\n\n' + writing.value], { type: 'text/plain;charset=utf-8' }),
    );
    a.download = 'ash-tra.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
  const page = detail(
    label,
    teacher ? exercises : null,
    prompt,
    writing,
    row(count, save),
    row(
      clock,
      ...(teacher
        ? [1, 2, 20, 40, 0].map((n) => button(n ? n + ' min' : t('Reset', 'Zerar'), () => startTimer(n)))
        : []),
    ),
  );
  const canvas = el('canvas');
  canvas.width = 900;
  canvas.height = 480;
  canvas.setAttribute(
    'aria-label',
    t('Use chat for a text alternative', 'Use a conversa como alternativa em texto'),
  );
  const ctx = canvas.getContext('2d');
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  function draw([x, y, a, b, c]) {
    ctx.strokeStyle = c ? '#ad3b22' : '#153f38';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(a, b);
    ctx.stroke();
  }
  function clear() {
    ctx.clearRect(0, 0, 900, 480);
  }
  let last = null;
  const point = (e) => {
    const box = canvas.getBoundingClientRect();
    return [
      Math.round(((e.clientX - box.left) * 900) / box.width),
      Math.round(((e.clientY - box.top) * 480) / box.height),
    ];
  };
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    last = point(e);
  };
  canvas.onpointermove = (e) => {
    if (!last || !canvas.hasPointerCapture(e.pointerId)) return;
    const next = point(e),
      stroke = [...last, ...next, Number(teacher)];
    if (send('draw', stroke)) draw(stroke);
    last = next;
  };
  canvas.onlostpointercapture = () => (last = null);
  const board = detail(
    t('Whiteboard', 'Quadro'),
    canvas,
    button(t('Clear board', 'Limpar quadro'), () => {
      if (send('clear', true)) clear();
    }),
  );
  const panel = add(el('section', '', 'lr-tools'), el('h3',t('Lesson tools','Ferramentas da aula')), chat, page, board);
  return {
    panel,
    save,
    hasWriting:()=>Boolean(writing.value.trim()),
    tick,
    connected() {
      if (teacher) {
        send('task', prompt.textContent);
        send('timer', until);
        send('writing', writing.value);
      }
    },
    receive(data) {
      if (typeof data !== 'string' || data.length > 52000) return;
      let m;
      try {
        m = JSON.parse(data);
      } catch {
        return;
      }
      const v = m?.value;
      if (m?.kind === 'chat' && typeof v === 'string' && v.length <= 1000) append(false, v);
      if (m?.kind === 'writing' && typeof v === 'string' && v.length <= writing.maxLength) {
        writing.value = v;
        recount();
      }
      if (!teacher && m?.kind === 'task' && typeof v === 'string' && v.length <= 600) {
        prompt.textContent = v;
        if (v) page.open = true;
      }
      if (!teacher && m?.kind === 'timer' && Number.isSafeInteger(v) && v >= 0 && v < Date.now() + 3600000)
        until = v;
      if (
        m?.kind === 'draw' &&
        Array.isArray(v) &&
        v.length === 5 &&
        v.every((n) => Number.isFinite(n) && Math.abs(n) < 1000)
      )
        draw(v);
      if (m?.kind === 'clear') clear();
    },
  };
}

export function startClass({ host, post, lesson, guest, pt, teacher = false, materialPanel, onExit }) {
  if (!host.isConnected || document.querySelector('dialog.sd-room')) return;
  const t = (en, br) => (pt ? br : en);
  const dialog = el('dialog', '', 'sd-room');
  const title = el('h2', t('Your classroom', 'Sua sala de aula'));
  title.id = 'live-title';
  dialog.setAttribute('aria-labelledby', title.id);
  const progress = el('p');
  progress.setAttribute('role', 'status');
  const countdown = el('span', '', 'sd-tag');
  const phase=el('span',t('Waiting room','Sala de espera'),'lr-phase');
  const say = (text) => { if(progress.textContent!==text)progress.textContent=text; };
  const local = el('video'),
    remote = el('video');
  for (const player of [local, remote]) {
    player.playsInline = true;
    player.autoplay = true;
  }
  local.muted = true;
  local.setAttribute('aria-label', t('Preview', 'Prévia'));
  remote.setAttribute('aria-label', t('Lesson partner', 'Colega de aula'));
  const videos = add(el('div', '', 'sd-videos'), remote, local);
  const hint = el(
    'p',
    t(
      'Preview your devices first. Joining shares your audio, video and network address with your lesson partner. Cloudflare helps connect you. The school keeps join times and audio and video connection indicators. This room makes no recording. Save your writing before you leave.',
      'Teste seus dispositivos. Ao entrar, você compartilha áudio, vídeo e endereço de rede com a outra pessoa. A Cloudflare ajuda na conexão. A escola salva os horários de entrada e indicadores de conexão de áudio e vídeo. A sala não grava a aula. Salve seu texto antes de sair.',
    ),
  );
  let stream,
    pc,
    channel,
    remoteId,
    peer,
    relayServers = [],
    ends,
    pollId,
    generation = 0,
    failures = 0, retryTimer, automaticRetries = 0;
  const relayStatus = el('p');
  relayStatus.setAttribute('role','status');
  const mediaStatus = el('p');
  async function connectionStats() {
    const connection = pc;
    if (!connection || connection.connectionState !== 'connected') return {};
    try {
      const stats = await connection.getStats();
      if (connection !== pc) return {};
      const reports = Array.from(stats.values());
      const received = kind => reports.some(r => r.type==='inbound-rtp' && r.kind===kind &&
        r.bytesReceived>0 && (kind==='audio' ? r.totalSamplesReceived>0 : r.framesDecoded>0));
      const pair = reports.find(r=>r.type==='candidate-pair' && r.nominated && r.state==='succeeded');
      const relay = Boolean(pair && [pair.localCandidateId,pair.remoteCandidateId].some(
        id=>stats.get(id)?.candidateType==='relay'));
      const audio=received('audio'), video=received('video');
      mediaStatus.textContent=[
        audio?t('Audio received','Áudio recebido'):t('Waiting for audio','Aguardando áudio'),
        video?t('Video received','Vídeo recebido'):t('Waiting for video','Aguardando vídeo'),
        relay?t('Relay in use','Conexão via servidor'):null,
      ].filter(Boolean).join(' · ');
      return {media:{audio,video,relay}};
    } catch { return {}; }
  }
  async function loadRelay(ticket) {
    if (!ticket) return [];
    try {
      const result=await fetch('/api/class-relay',{method:'POST',credentials:'omit',cache:'no-store',
        redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({ticket}),
        signal:AbortSignal.timeout(5000)});
      const config=result.ok?await result.json():null;
      return Array.isArray(config?.servers)?config.servers:[];
    } catch { return []; }
  }
  const request = (action, extra = {}) =>
    post(path, { p_input: { action, peer, ...(guest ? { guest } : { lesson }), ...extra } });
  function send(kind, value) {
    if (channel?.readyState !== 'open' || channel.bufferedAmount > 256000) return false;
    try {
      channel.send(JSON.stringify({ kind, value }));
      return true;
    } catch {
      return false;
    }
  }
  const tools = studyTools(t, send, teacher);
  if (materialPanel) {
    materialPanel.open = true;
    tools.panel.append(materialPanel);
  }
  const inactive = () => {
    tools.panel.inert = true;
    tools.panel.hidden = true;
    screen.disabled = true;
  };
  function bind(data) {
    channel = data;
    channel.onopen = () => {
      if (channel !== data) return;
      tools.panel.inert = tools.panel.hidden = false;
      screen.disabled = !navigator.mediaDevices?.getDisplayMedia || !stream?.getVideoTracks().length;
      say(t('Connected', 'Conectado'));
      tools.connected();
    };
    data.onmessage = (e) => {
      if (channel === data) tools.receive(e.data);
    };
    data.onclose = () => {
      if (channel === data) { inactive(); sharing.cancel(); }
    };
  }
  function resetPeer() {
    clearTimeout(retryTimer);
    const old = pc;
    pc = channel = remoteId = null;
    old?.close();
    mediaStatus.textContent='';
    remote.srcObject = null;
    void sharing.cancel(false);
    screen.textContent = shareLabel;
    local.srcObject = stream || null;
    inactive();
  }
  function disconnect() {
    clearTimeout(pollId);
    generation++;
    if (peer) request('leave').catch(() => {});
    peer = null;
    relayServers = [];
    relayStatus.textContent = '';
    automaticRetries = 0;
    delete dialog.dataset.active;
    delete dialog.dataset.preview;
    phase.textContent=t('Waiting room','Sala de espera');
    countdown.textContent='';
    inputs.replaceChildren();
    inputs.hidden=true;
    play.hidden=true;
    resetPeer();
    stop(stream);
    stream = null;
    local.srcObject = null;
    preview.disabled = audioOnly.disabled = false;
    mic.disabled = camera.disabled = join.disabled = true;
    join.textContent = t('Join lesson', 'Entrar na aula');
    if (end) end.disabled = true;
  }
  let entered = false;
  function close(event) {
    if(event?.type!=='pagehide' && host.isConnected && tools.hasWriting() &&
       !window.confirm(t('Leave and discard the writing in this room? Choose Cancel to save a copy first.',
         'Sair e descartar o texto desta sala? Escolha Cancelar para salvar uma cópia antes.')))return;
    const refreshDiary = entered && host.isConnected && event?.type !== 'pagehide';
    entered = false;
    observer.disconnect();
    clearInterval(ticker);
    window.removeEventListener('pagehide', close);
    disconnect();
    dialog.close();
    dialog.remove();
    if (refreshDiary) onExit?.();
  }
  function failed() {
    disconnect();
    say(
      t(
        'This room is closed, already open elsewhere or unavailable. Use your latest invitation or contact the school.',
        'A sala está fechada, aberta em outro dispositivo ou indisponível. Use o convite mais recente ou fale com a escola.',
      ),
    );
  }
  function updateMedia() {
    const audio = stream?.getAudioTracks()[0],
      video = stream?.getVideoTracks()[0];
    mic.setAttribute('aria-pressed',String(Boolean(audio?.enabled)));
    camera.setAttribute('aria-pressed',String(Boolean(video?.enabled)));
    mic.disabled = !audio;
    camera.disabled = !video;
    mic.textContent = audio?.enabled ? t('Mute', 'Silenciar') : t('Unmute', 'Ativar microfone');
    camera.textContent = video?.enabled ? t('Camera off', 'Desligar câmera') : t('Camera on', 'Ligar câmera');
  }
  const mic = button('', () => {
    const track = stream.getAudioTracks()[0];
    track.enabled = !track.enabled;
    updateMedia();
  });
  const camera = button('', () => {
    const track = stream.getVideoTracks()[0];
    track.enabled = !track.enabled;
    updateMedia();
  });
  updateMedia();
  // Ask for permission only after an explicit check. Device IDs stay inside this dialog.
  const inputs=el('div','','lr-inputs');
  inputs.hidden=true;
  async function listInputs(seq) {
    if(!navigator.mediaDevices?.enumerateDevices)return;
    let devices;
    try { devices=await navigator.mediaDevices.enumerateDevices(); } catch { return; }
    if(seq!==generation || !stream || peer)return;
    inputs.replaceChildren();
    for(const [kind,label] of [['audio',t('Microphone','Microfone')],['video',t('Camera','Câmera')]]) {
      const track=stream.getTracks().find(x=>x.kind===kind);
      if(!track)continue;
      const options=devices.filter(d=>d.kind===kind+'input' && d.deviceId);
      if(!options.length)continue;
      const select=el('select');
      const current=track.getSettings?.().deviceId || '';
      if(!options.some(d=>d.deviceId===current))select.add(new Option(t('Current device','Dispositivo atual'),''));
      options.forEach((d,i)=>select.add(new Option(d.label||label+' '+(i+1),d.deviceId)));
      select.value=current;
      select.onchange=async()=>{
        if(seq!==generation || peer || !select.value || select.value===current)return;
        const choice=select.value;
        const controls=inputs.querySelectorAll('select');
        controls.forEach(x=>x.disabled=true);
        join.disabled=true;
        let media;
        try {
          media=await navigator.mediaDevices.getUserMedia({[kind]:{deviceId:{exact:choice}}});
          if(seq!==generation || !stream || peer){stop(media);return;}
          const replacement=media.getTracks().find(x=>x.kind===kind);
          if(!replacement)throw Error('Device unavailable');
          replacement.enabled=track.enabled;
          stream.addTrack(replacement);
          stream.removeTrack(track);
          track.stop();
          local.srcObject=stream;
          updateMedia();
          say(t('Device changed. Check the preview before joining.','Dispositivo alterado. Confira a prévia antes de entrar.'));
          await listInputs(seq);
        } catch {
          if(seq!==generation)return;
          if(media && !stream?.getTracks().includes(media.getTracks()[0]))stop(media);
          select.value=current;
          say(t('Could not switch. Check your device and try again.','Não foi possível trocar. Confira o dispositivo e tente novamente.'));
        } finally {
          if(seq===generation && stream && !peer){controls.forEach(x=>x.disabled=false);join.disabled=false;}
        }
      };
      inputs.append(add(el('label',label),select));
    }
    inputs.hidden=!inputs.childElementCount;
  }
  async function checkDevices(video) {
    if (stream || preview.disabled) return;
    preview.disabled = audioOnly.disabled = true;
    const seq = generation;
    try {
      const media = await navigator.mediaDevices.getUserMedia({ video, audio: true });
      if (seq !== generation) {
        stop(media);
        return;
      }
      stream = media;
      dialog.dataset.preview = video ? 'video' : 'audio';
      local.srcObject = stream;
      phase.textContent=t('Device preview','Teste de dispositivos');
      void listInputs(seq);
      join.disabled = false;
      say(video ? t('Ready to join. Check the preview and adjust your controls.',
        'Tudo pronto. Confira sua imagem e ajuste os controles.')
        : t('Microphone ready. Your camera will stay off. Leave and reopen to use video.',
          'Microfone pronto. A câmera ficará desligada. Saia e abra a sala de novo para usar vídeo.'));
      updateMedia();
    } catch {
      if (seq !== generation) return;
      preview.disabled = audioOnly.disabled = false;
      say(video ? t('Check camera and microphone permissions, or try audio only.',
        'Confira as permissões da câmera e do microfone ou tente usar só o áudio.')
        : t('Allow microphone access in your browser, then try again.',
          'Permita o uso do microfone no navegador e tente novamente.'));
    }
  }
  const preview = button(t('Check devices', 'Testar dispositivos'), () => checkDevices(true));
  const audioOnly = button(t('Use audio only', 'Usar só o áudio'), () => checkDevices(false));
  const shareLabel = t('Share screen', 'Compartilhar tela');
  const sharing = screenSession(
    () => navigator.mediaDevices.getDisplayMedia({video:true,audio:false}),
    capture => {
      local.srcObject = capture || stream || null;
      screen.textContent = capture ? t('Stop sharing','Parar de compartilhar') : shareLabel;
    },
    () => say(t('Screen sharing stopped. Check your camera or reconnect.',
      'Compartilhamento encerrado. Confira a câmera ou reconecte.')),
  );
  const screen = button(shareLabel, () => {
    const sender = pc?.getSenders().find(s => s.track?.kind === 'video');
    if (sender && stream) return sharing.toggle(sender,stream.getVideoTracks()[0]);
  });
  const play = button(t('Play audio', 'Ouvir áudio'), () =>
    remote
      .play()
      .then(() => (play.hidden = true))
      .catch(() => {}),
  );
  play.hidden = true;
  async function signal(connection, remotePeer) {
    await connection.setLocalDescription();
    if (connection.iceGatheringState !== 'complete') {
      await new Promise((resolve) => {
        const timeout = setTimeout(resolve, 5500);
        connection.onicegatheringstatechange = () => {
          if (connection.iceGatheringState === 'complete') {
            clearTimeout(timeout);
            resolve();
          }
        };
      });
    }
    if (pc === connection) await request('signal', { to: remotePeer, sdp: connection.localDescription.sdp });
  }
  async function negotiate(state) {
    if (remoteId && state.remote !== remoteId) resetPeer();
    if (!state.remote || (!teacher && !state.sdp)) {
      say(t('Waiting for the other person…', 'Aguardando a outra pessoa…'));
      return;
    }
    if (pc) {
      if (teacher && state.sdp && pc.signalingState === 'have-local-offer')
        await pc.setRemoteDescription({ type: 'answer', sdp: state.sdp });
      return;
    }
    remoteId = state.remote;
    say(t('Connecting…', 'Conectando…'));
    const connection = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }, ...relayServers],
    });
    pc = connection;
    connection.onconnectionstatechange = () => {
      if (connection !== pc) return;
      clearTimeout(retryTimer);
      if (pc.connectionState === 'connected') {
        if (channel?.readyState === 'open') say(t('Connected', 'Conectado'));
        return;
      }
      if (['disconnected', 'failed'].includes(pc.connectionState)) {
        mediaStatus.textContent = '';
        // Only the offerer restarts signalling. Preserve mute/camera choices
        // and never restart a screen capture without an explicit user gesture.
        if (teacher && automaticRetries < 2) {
          say(t('Connection interrupted. Reconnecting…', 'Conexão interrompida. Reconectando…'));
          retryTimer = setTimeout(() => {
            if (pc !== connection || !peer || !stream || join.disabled ||
                !['disconnected', 'failed'].includes(connection.connectionState)) return;
            automaticRetries++;
            connect();
          }, pc.connectionState === 'failed' ? 1500 : 6000);
          return;
        }
        say(
          t(
            'Connection interrupted. Try reconnecting or use another network.',
            'Conexão interrompida. Reconecte ou tente outra rede.',
          ),
        );
      }
    };
    stream.getTracks().forEach((track) => connection.addTrack(track, stream));
    if (teacher && !stream.getVideoTracks().length)
      connection.addTransceiver('video', { direction: 'recvonly' });
    connection.ontrack = (e) => {
      if (pc !== connection) return;
      remote.srcObject = e.streams[0];
      remote.play().catch(() => {
        if (pc === connection) play.hidden = false;
      });
    };
    if (teacher) bind(connection.createDataChannel('study'));
    else {
      connection.ondatachannel = (e) => {
        if (connection === pc) bind(e.channel);
      };
      await connection.setRemoteDescription({ type: 'offer', sdp: state.sdp });
    }
    await signal(connection, state.remote);
  }
  async function poll(first, seq) {
    if (seq !== generation) return;
    try {
      const diagnostics = first ? {} : await connectionStats();
      if (seq !== generation) return;
      const state = await request(first ? 'start' : 'poll', diagnostics);
      if (seq !== generation) return;
      if (state.waiting) {
        disconnect();
        say(
          t('Room opens ', 'A sala abre em ') + new Date(state.opens).toLocaleString(pt ? 'pt-BR' : 'en-GB'),
        );
        return;
      }
      if (state.closed && entered) {
        disconnect();
        say(t('Lesson ended. Save your writing before leaving.','Aula encerrada. Salve o texto antes de sair.'));
        preview.disabled=audioOnly.disabled=true;
        phase.textContent=t('Lesson ended','Aula encerrada');
        return;
      }
      if (state.closed || state.teacher !== teacher) return failed();
      if (first && state.relayTicket) {
        const servers=await loadRelay(state.relayTicket);
        if (seq !== generation) return;
        if (servers.length) relayServers=servers;
      }
      if (first) relayStatus.textContent = relayServers.length
        ? t('Relay available if a direct connection fails.', 'Servidor de apoio disponível se a conexão direta falhar.')
        : t('Direct connection only. If you cannot connect, try another network.',
            'Apenas conexão direta. Se não conseguir entrar, tente outra rede.');
      entered = true;
      dialog.dataset.active = '';
      phase.textContent=t('In the room','Na sala');
      ends = Date.parse(state.ends);
      if (end) end.disabled = false;
      await negotiate(state);
      if (seq !== generation) return;
      failures = 0;
    } catch (error) {
      if (seq !== generation) return;
      if ([400,401,403,404,410].includes(error.status) || ++failures >= 3) return failed();
      if (first) {
        const wait = failures * 1500;
        say(t('Retrying room entry…', 'Tentando entrar novamente…'));
        await new Promise(resolve => setTimeout(resolve, wait));
        return poll(true, seq);
      }
      say(t('Connection interrupted. Retrying…', 'Conexão interrompida. Tentando de novo…'));
    }
    pollId = setTimeout(() => poll(false, seq), channel?.readyState === 'open' ? 5000 : 1400);
  }
  const join = button(t('Join lesson', 'Entrar na aula'), () => {
    automaticRetries = 0;
    return connect();
  });
  async function connect() {
    if (!stream || join.disabled) return;
    join.disabled = true;
    inputs.hidden=true;
    phase.textContent=t('Joining','Entrando');
    const seq = ++generation;
    clearTimeout(pollId);
    resetPeer();
    if (peer) await request('leave').catch(() => {});
    if (generation !== seq) return;
    peer = crypto.randomUUID();
    failures = 0;
    say(t('Checking invitation…', 'Verificando convite…'));
    await poll(true, seq);
    if (seq === generation) {
      join.textContent = t('Reconnect', 'Reconectar');
      join.disabled = false;
    }
  }
  join.disabled = true;
  const end = teacher
    ? button(t('End for everyone', 'Encerrar para todos'), async () => {
        if (
          !window.confirm(
            t('End the lesson and close the invitation?', 'Encerrar a aula e fechar o convite?'),
          )
        )
          return;
        end.disabled = true;
        try {
          const result = await request('end');
          if (!result.closed) throw Error();
          peer = null;
          disconnect();
          phase.textContent=t('Lesson ended','Aula encerrada');
          say(t('Room closed. Leave to record attendance and feedback.','Sala encerrada. Saia para registrar a presença e o feedback.'));
          preview.disabled=audioOnly.disabled=true;
          if(!tools.hasWriting())close();
        } catch {
          end.disabled = false;
          say(t('Could not close the room. Try again.', 'Não foi possível fechar a sala. Tente de novo.'));
        }
      })
    : null;
  if (end) end.disabled = true;
  inactive();
  const devices = row(preview, audioOnly);
  devices.className = 'sd-row sd-devices';
  const toolbar = row(join, mic, camera, screen, play, end);
  toolbar.className = 'sd-row sd-controls';
  const leave = button(t('Leave', 'Sair'), close);
  leave.className = 'sd-secondary';
  const backup=button(t('Save writing','Salvar texto da aula'),()=>tools.save.click());
  backup.className='sd-secondary';
  backup.hidden=true;
  const heading = row(title, phase, countdown, backup, leave);
  heading.className = 'sd-row sd-class-heading';
  const welcome = el('p', t('Check your camera and microphone, or choose audio only.',
    'Teste a câmera e o microfone ou escolha usar só o áudio.'), 'sd-device-help');
  hint.className = 'sd-privacy';
  screen.className = 'sd-share';
  if (end) end.className = 'sd-end';
  camera.className = 'sd-camera';
  const support = el('a', t('Need help? Contact the school', 'Precisa de ajuda? Fale com a escola'));
  support.href = 'mailto:ashtra.hq@gmail.com';
  add(
    dialog,
    heading,
    progress,
    add(el('div', '', 'sd-stage'), add(el('section'), welcome, devices, videos, inputs, toolbar, mediaStatus, relayStatus, hint, support), tools.panel),
  );
  document.body.append(dialog);
  dialog.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  dialog.showModal();
  const observer = new MutationObserver(() => {
    if (!host.isConnected) close();
  });
  observer.observe(document.body, { subtree: true, childList: true });
  const ticker = setInterval(() => {
    if (peer && ends) {
      countdown.textContent =
        Math.max(0, Math.ceil((ends - Date.now()) / 60000)) + t(' min left', ' min restantes');
      if (Date.now() > ends + 900000) failed();
    }
    backup.hidden=!tools.hasWriting() || !tools.panel.hidden;
    tools.tick();
  }, 1000);
  window.addEventListener('pagehide', close);
}
