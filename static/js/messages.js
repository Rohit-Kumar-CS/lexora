/* Messages: conversation list + live thread (polling) between a client and a lawyer */
const $ = id => document.getElementById(id), root = document.querySelector('.mail');
let current = null, lastId = 0, seen = new Set(), convTimer, threadTimer;
const wantTo = +root.dataset.to || null;

function setBadge(n) { const b = document.getElementById('navUnread'); if (b) { b.textContent = n; b.hidden = !n; } }
async function loadConvs() {
  const d = await LX.json('/api/conversations' + (wantTo ? '?to=' + wantTo : ''));
  setBadge(d.unread);
  $('convs').innerHTML = d.items.map(c => `<div class="conv ${current && current.id === c.id ? 'on' : ''}" data-id="${c.id}">
    ${LX.avatar(c)}<div class="grow"><b>${LX.esc(c.name)}</b><small>${LX.esc(c.last)}</small></div>
    ${c.unread ? `<span class="dotn">${c.unread}</span>` : `<time>${LX.esc(c.time.split(',')[0])}</time>`}</div>`).join('')
    || '<p class="muted small p-3">No conversations yet.' + '</p>';
  return d.items;
}
function bubble(m) {
  if (seen.has(m.id)) return; seen.add(m.id); lastId = Math.max(lastId, m.id);
  $('tBody').insertAdjacentHTML('beforeend', `<div class="msg ${m.mine ? 'me' : 'them'}">${LX.esc(m.body)}<small>${m.time}</small></div>`);
}
async function fetchThread(first) {
  if (!current) return;
  const d = await LX.json(`/api/messages/${current.id}?after=${lastId}`);
  if (first) {
    current = d.partner; $('tBody').innerHTML = ''; $('tHead').hidden = $('tIn').hidden = false;
    $('tAv').innerHTML = LX.avatar(d.partner); $('tName').firstChild.textContent = (d.partner.role === 'lawyer' ? 'Adv. ' : '') + d.partner.name;
    $('tName').href = '/profile/' + d.partner.id; $('vcBtn').dataset.call = d.partner.id; $('vcBtn').dataset.name = d.partner.name; $('tSub').textContent = d.partner.role === 'lawyer' ? (d.partner.spec || 'Lawyer') : 'Client';
    if (!d.items.length) $('tBody').innerHTML = '<div class="empty"><i class="bi bi-chat-dots"></i><p>No messages yet. Say hello!</p></div>';
  }
  if (d.items.length) { if (!seen.size) $('tBody').innerHTML = ''; d.items.forEach(bubble); $('tBody').scrollTop = 1e9; loadConvs(); }
}
async function open(id) {
  current = {id}; lastId = 0; seen = new Set(); clearInterval(threadTimer);
  try { await fetchThread(true); } catch (e) { $('tBody').innerHTML = `<div class="empty"><p>${LX.esc(e.message)}</p></div>`; return; }
  root.classList.add('thread-open'); history.replaceState(null, '', '?to=' + id); loadConvs();
  threadTimer = setInterval(() => fetchThread(false).catch(() => {}), 4000);
  $('mInput').focus();
}
async function send() {
  const body = $('mInput').value.trim(); if (!body || !current) return; $('mInput').value = '';
  try {
    const d = await LX.json('/api/messages', {method: 'POST', body: JSON.stringify({recipient_id: current.id, body})});
    if (!seen.size) $('tBody').innerHTML = '';
    bubble({id: d.id, mine: true, body, time: d.time}); $('tBody').scrollTop = 1e9; loadConvs();
  } catch (e) { alert(e.message); $('mInput').value = body; }
}
$('convs').addEventListener('click', e => { const c = e.target.closest('.conv'); if (c) open(+c.dataset.id); });
$('mSend').addEventListener('click', send);
$('mInput').addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
(async () => {
  const items = await loadConvs();
  const phone = matchMedia('(max-width:760px)').matches;   // on phones start at the list, not inside a thread
  const target = wantTo || (!phone && items[0] && items[0].id);
  if (target) open(target);
  convTimer = setInterval(() => loadConvs().catch(() => {}), 8000);
})();
$('backBtn').addEventListener('click', () => { root.classList.remove('thread-open'); clearInterval(threadTimer); current = null; history.replaceState(null, '', '/messages'); loadConvs(); });
