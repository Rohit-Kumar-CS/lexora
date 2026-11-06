/* Video calls (WebRTC). Media goes browser-to-browser; Flask only passes offer/answer/ICE signals
   through the database. Loaded on every logged-in page so incoming calls can ring anywhere. */
(() => {
  const el = id => document.getElementById(id);
  const S = {pc: null, stream: null, id: null, role: null, last: 0, timer: null, ringTO: null, queue: [], remoteSet: false, offered: false, busy: false, polling: false};
  let incomingId = null;
  const status = t => { el('callStatus').textContent = t || ''; el('callStatus').style.display = t ? 'block' : 'none'; };
  const post = (url, body) => LX.json(url, {method: 'POST', body: JSON.stringify(body || {})});
  const sig = (kind, payload) => post(`/api/calls/${S.id}/signal`, {kind, payload}).catch(() => {});

  async function setup() {
    if (!navigator.mediaDevices?.getUserMedia) { alert('Video calls need a modern browser and an HTTPS (or localhost) address.'); throw new Error('no media'); }
    try { S.stream = await navigator.mediaDevices.getUserMedia({video: true, audio: true}); }
    catch (e) { alert('Please allow camera and microphone access to use video calls.'); throw e; }
    el('localVideo').srcObject = S.stream; el('callOverlay').hidden = false;
    el('cMic').innerHTML = '<i class="bi bi-mic"></i>'; el('cCam').innerHTML = '<i class="bi bi-camera-video"></i>';
    const {iceServers} = await LX.json('/api/calls/ice');
    S.pc = new RTCPeerConnection({iceServers});
    S.stream.getTracks().forEach(t => S.pc.addTrack(t, S.stream));
    S.pc.ontrack = e => { el('remoteVideo').srcObject = e.streams[0]; };
    S.pc.onicecandidate = e => { if (e.candidate && S.id) sig('ice', JSON.stringify(e.candidate)); };
    S.pc.onconnectionstatechange = () => {
      const st = S.pc?.connectionState;
      if (st === 'connected') status(''); else if (st === 'disconnected') status('Reconnecting…');
      else if (st === 'failed') status('Connection failed. Your network may block video calls.');
    };
  }
  async function flush() { for (const c of S.queue.splice(0)) await S.pc.addIceCandidate(c).catch(() => {}); }
  async function handle(s) {
    const data = JSON.parse(s.payload);
    if (s.kind === 'offer') {
      await S.pc.setRemoteDescription(data); S.remoteSet = true; await flush();
      const a = await S.pc.createAnswer(); await S.pc.setLocalDescription(a); await sig('answer', JSON.stringify(S.pc.localDescription));
    } else if (s.kind === 'answer') { await S.pc.setRemoteDescription(data); S.remoteSet = true; await flush(); }
    else if (s.kind === 'ice') { S.remoteSet ? await S.pc.addIceCandidate(data).catch(() => {}) : S.queue.push(data); }
  }
  async function tick() {                      // polled once a second during a call
    if (!S.id || S.polling) return; S.polling = true;
    try {
      const d = await LX.json(`/api/calls/${S.id}/signals?after=${S.last}`);
      if (!S.id) return;
      if (S.role === 'caller' && d.status === 'active' && !S.offered) {       // callee accepted -> send offer
        S.offered = true; status('Connecting…');
        const o = await S.pc.createOffer(); await S.pc.setLocalDescription(o); await sig('offer', JSON.stringify(S.pc.localDescription));
      }
      for (const s of d.items) { S.last = s.id; await handle(s); }
      if (['declined', 'ended', 'missed'].includes(d.status))
        cleanup(d.status === 'declined' ? 'Call declined' : d.status === 'missed' ? 'No answer' : 'Call ended');
    } catch (e) { /* transient network error: try again next tick */ } finally { S.polling = false; }
  }
  function cleanup(msg) {
    clearInterval(S.timer); clearTimeout(S.ringTO);
    S.pc?.close(); S.stream?.getTracks().forEach(t => t.stop());
    Object.assign(S, {pc: null, stream: null, id: null, role: null, last: 0, timer: null, queue: [], remoteSet: false, offered: false, busy: false});
    status(msg);
    setTimeout(() => { if (!S.busy) { el('callOverlay').hidden = true; el('remoteVideo').srcObject = null; } }, msg ? 1500 : 0);
  }
  function end() { const id = S.id; cleanup('Call ended'); if (id) post(`/api/calls/${id}/act/end`).catch(() => {}); }

  async function start(pid, name) {
    if (S.busy) return; S.busy = true; S.role = 'caller';
    try { await setup(); } catch (e) { cleanup(); return; }
    status('Calling ' + name + '…');
    try { S.id = (await post('/api/calls', {recipient_id: pid})).id; }
    catch (e) { alert(e.message); cleanup(); return; }
    S.timer = setInterval(tick, 1000);
    S.ringTO = setTimeout(() => { if (S.id && !S.offered) end(); }, 55000);       // give up if nobody answers
  }
  async function accept() {
    const id = incomingId; hideIncoming(); if (S.busy || !id) return; S.busy = true; S.role = 'callee';
    try { await setup(); } catch (e) { cleanup(); post(`/api/calls/${id}/act/decline`).catch(() => {}); return; }
    status('Connecting…');
    try { await post(`/api/calls/${id}/act/accept`); S.id = id; S.timer = setInterval(tick, 1000); }
    catch (e) { cleanup('Call is no longer available'); }
  }
  function hideIncoming() { el('incoming').hidden = true; }
  async function checkIncoming() {
    if (S.busy) return;
    try {
      const {call} = await LX.json('/api/calls/incoming');
      if (!call) { hideIncoming(); incomingId = null; return; }
      if (call.id !== incomingId) {
        incomingId = call.id; el('inName').textContent = (call.caller.role === 'lawyer' ? 'Adv. ' : '') + call.caller.name;
        el('inAv').textContent = call.caller.initials; el('incoming').hidden = false;
      }
    } catch (e) {}
  }

  el('cEnd').addEventListener('click', end);
  el('cMic').addEventListener('click', () => { const t = S.stream?.getAudioTracks()[0]; if (!t) return; t.enabled = !t.enabled; el('cMic').innerHTML = `<i class="bi bi-mic${t.enabled ? '' : '-mute'}"></i>`; });
  el('cCam').addEventListener('click', () => { const t = S.stream?.getVideoTracks()[0]; if (!t) return; t.enabled = !t.enabled; el('cCam').innerHTML = `<i class="bi bi-camera-video${t.enabled ? '' : '-off'}"></i>`; });
  el('inAccept').addEventListener('click', accept);
  el('inDecline').addEventListener('click', () => { const id = incomingId; hideIncoming(); if (id) post(`/api/calls/${id}/act/decline`).catch(() => {}); });
  document.addEventListener('click', e => { const b = e.target.closest('[data-call]'); if (b) start(+b.dataset.call, b.dataset.name); });
  addEventListener('beforeunload', () => { if (S.id) navigator.sendBeacon?.(`/api/calls/${S.id}/act/end`); });
  setInterval(checkIncoming, 3000); checkIncoming();
})();
