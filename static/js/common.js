/* Shared helpers used by every page */
window.LX = {
  csrf: () => document.querySelector('meta[name="csrf-token"]')?.content || '',
  esc: s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
  async json(url, opts = {}) {
    const r = await fetch(url, {credentials: 'same-origin', ...opts,
      headers: {'Content-Type': 'application/json', 'X-CSRFToken': LX.csrf(), ...(opts.headers || {})}});
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || d.reply || 'Request failed');
    return d;
  },
  priorityPill(item) {
    if (item.status === 'Solved') return '<span class="muted small">Closed</span>';
    const k = item.label.toLowerCase();
    const tail = item.label === 'Urgent' ? '<span class="pill pill-red">Urgent</span>' : `<small>${item.label}</small>`;
    return `<span class="score score-${k}"><b>${item.score}</b><i class="bar"><u style="width:${item.score}%"></u></i>${tail}</span>`;
  }
};
/* show / hide password */
document.querySelectorAll('[data-toggle-password]').forEach(btn => btn.addEventListener('click', () => {
  const input = document.querySelector(btn.dataset.togglePassword);
  const show = input.type === 'password'; input.type = show ? 'text' : 'password';
  btn.innerHTML = `<i class="bi bi-eye${show ? '' : '-slash'}"></i>`;
}));
/* role cards (login + register) */
document.querySelectorAll('.role-card').forEach(card => {
  const radio = card.querySelector('input');
  radio.addEventListener('change', () => {
    document.querySelectorAll('.role-card').forEach(c => c.classList.toggle('on', c.querySelector('input').checked));
    document.dispatchEvent(new CustomEvent('role-change', {detail: radio.value}));
  });
});
/* mobile navigation: app drawer + public menu */
(() => {
  const body = document.body, close = () => body.classList.remove('nav-open');
  document.getElementById('menuBtn')?.addEventListener('click', () => body.classList.toggle('nav-open'));
  document.getElementById('scrim')?.addEventListener('click', close);
  document.querySelectorAll('#sidebar .side-nav a').forEach(a => a.addEventListener('click', close));
  addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  const pub = document.getElementById('pubNav');
  document.getElementById('pubMenu')?.addEventListener('click', () => pub.classList.toggle('open'));
  pub?.querySelectorAll('.pub-links a').forEach(a => a.addEventListener('click', () => pub.classList.remove('open')));
})();

/* status pill shared by list pages: Solved / Reopened / Pending */
LX.statusPill = c => c.status === 'Solved' ? '<span class="pill pill-green">Solved</span>'
  : c.reopened ? '<span class="pill pill-blue">Reopened</span>' : '<span class="pill pill-amber">Pending</span>';

/* avatar: photo if the person has one, otherwise their initials */
LX.avatar = (p, size = 36) => p.avatar
  ? `<img class="avatar-img" src="${LX.esc(p.avatar)}" alt="" style="width:${size}px;height:${size}px">`
  : `<span class="avatar" style="width:${size}px;height:${size}px">${LX.esc(p.initials)}</span>`;
