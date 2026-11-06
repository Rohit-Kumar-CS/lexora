/* AI assistant: chat with Groq (LLaMA) about ANY of your own cases, or ask general questions */
const $ = id => document.getElementById(id), cases = JSON.parse($('caseData').textContent);
const lawyer = $('role').value === 'lawyer'; let history = [], busy = false;
const time = () => new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
const current = () => cases.find(c => c.id === +$('caseSel').value) || null;

function bubble(role, text, copy = false) {
  const d = document.createElement('div'); d.className = 'b ' + role;
  const body = role === 'user' || role.includes('typing') ? LX.esc(text) : `<div class="md">${LX.md(text)}</div>`;   // answers are formatted, never raw symbols
  d.innerHTML = `${body}<small>${role === 'user' ? 'You' : 'Lexora AI'} · ${time()}</small>` +
    (copy ? '<div class="ai-actions"><button type="button" class="copy-btn"><i class="bi bi-clipboard"></i> Copy</button></div>' : '');
  if (copy) d.querySelector('.copy-btn').addEventListener('click', async e => {
    const b = e.currentTarget; let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (_) {
      const t = Object.assign(document.createElement('textarea'), {value: text}); document.body.append(t); t.select();
      try { ok = document.execCommand('copy'); } catch (__) {} t.remove(); }
    b.textContent = ok ? 'Copied' : 'Copy not allowed here';
    setTimeout(() => { b.innerHTML = '<i class="bi bi-clipboard"></i> Copy'; }, 1800);
  });
  $('body').append(d); const box = $('body'); box.scrollTop = d.className.includes('user') ? 1e9 :       // an answer: show its FIRST line, not its last
    d.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 12; return d;
}
function applyCase() {                              // refresh the side card, title and suggestion buttons
  const c = current(); $('linkedCard').hidden = !c;
  $('chatTitle').textContent = c ? 'Case-aware conversation' : 'General legal Q&A';
  document.querySelectorAll('.case-only').forEach(b => b.hidden = !c);
  document.querySelectorAll('.general-only').forEach(b => b.hidden = !!c);
  if (!c) return;
  $('lcStatus').textContent = c.status; $('lcStatus').className = 'pill ' + (c.status === 'Solved' ? 'pill-green' : c.status === 'Reopened' ? 'pill-blue' : 'pill-amber');
  $('lcTitle').textContent = c.title; $('lcRef').textContent = `${c.ref} · ${c.type}`;
  $('lcParty').textContent = `${c.party_label}: ${c.party}`; $('lcHearing').textContent = c.hearing; $('lcStage').textContent = c.stage; $('lcLink').href = c.url;
}
function greet() {
  const c = current(), name = $('firstName').value;
  bubble('ai', c ? `Hello ${name}. I can see your case "${c.title}" (${c.ref}), currently ${c.status.toLowerCase()} at the ${c.stage} stage. ${lawyer ? 'Ask me about the legal issues, preparation or next steps.' : 'Ask me anything about it, in your own words.'}`
                 : `Hello ${name}. Ask me a general legal question, or pick one of your cases above so I can answer about it.`);
}
function reset() { history = []; $('body').innerHTML = ''; applyCase(); greet(); }

async function ask(text) {
  text = text.trim(); if (!text || busy) return; busy = true; $('msg').value = '';
  bubble('user', text); const wait = bubble('ai typing', 'Thinking…');
  try {
    const d = await LX.json('/api/assistant', {method: 'POST', body: JSON.stringify({message: text, history, case_id: $('caseSel').value || null})});
    wait.remove(); bubble('ai', d.reply, true); history.push({role: 'user', content: text}, {role: 'assistant', content: d.reply});
  } catch (e) { wait.remove(); bubble('ai', e.message); }
  busy = false;
}
$('send').addEventListener('click', () => ask($('msg').value));
$('msg').addEventListener('keydown', e => { if (e.key === 'Enter') ask($('msg').value); });
document.querySelectorAll('.q').forEach(b => b.addEventListener('click', () => ask(b.dataset.q)));
$('caseSel').addEventListener('change', reset);        // a different case = a fresh conversation
$('newChat').addEventListener('click', reset);
reset();
