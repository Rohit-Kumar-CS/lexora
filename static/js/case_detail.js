/* Case detail: tabs, auto-upload of documents, messaging, add-to-calendar */
const $ = id => document.getElementById(id);
function pane(name) {
  document.querySelectorAll('.tab-pane').forEach(p => p.classList.toggle('on', p.id === 'pane-' + name));
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.pane === name));
}
$('tabs').addEventListener('click', e => { if (e.target.dataset.pane) pane(e.target.dataset.pane); });
$('msgTab').addEventListener('click', () => { pane('messages'); $('msgBody').focus(); });
const hash = location.hash.slice(1); if (['documents', 'messages'].includes(hash)) pane(hash);
if (hash === 'upload') $('uploadInput').click();
$('uploadInput').addEventListener('change', e => {            // validate then submit to Flask -> documents DB
  const ok = ['pdf', 'docx', 'jpg', 'jpeg', 'png'];
  const bad = [...e.target.files].find(f => !ok.includes(f.name.split('.').pop().toLowerCase()) || f.size > 20 * 1048576);
  if (bad) { alert(bad.name + ': only PDF, DOCX, JPG up to 20 MB are allowed.'); e.target.value = ''; return; }
  if (e.target.files.length) $('uploadForm').submit();
});
async function send() {
  const body = $('msgBody').value.trim(); if (!body) return;
  try {
    const d = await LX.json('/api/messages', {method: 'POST', body: JSON.stringify({recipient_id: $('sendMsg').dataset.to, body})});
    $('noMsg')?.remove();
    $('thread').insertAdjacentHTML('beforeend', `<div class="msg me">${LX.esc(body)}<small>${d.time}</small></div>`);
    $('msgBody').value = '';
  } catch (err) { alert(err.message); }
}
$('sendMsg').addEventListener('click', send);
$('msgBody').addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
$('calBtn')?.addEventListener('click', e => {
  const d = e.currentTarget.dataset;
  const ics = `BEGIN:VCALENDAR\nVERSION:2.0\nBEGIN:VEVENT\nDTSTART:${d.date}\nSUMMARY:Hearing - ${d.title}\nEND:VEVENT\nEND:VCALENDAR`;
  Object.assign(document.createElement('a'), {href: URL.createObjectURL(new Blob([ics], {type: 'text/calendar'})), download: 'hearing.ics'}).click();
});
