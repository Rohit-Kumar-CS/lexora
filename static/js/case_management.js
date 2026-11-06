/* Case management: tabs, search, filters, pagination and CSV export (data from /api/cases) */
const S = {tab: 'all', page: 1}, $ = id => document.getElementById(id);
let timer;
function params(extra = {}) {
  return new URLSearchParams({tab: S.tab, page: S.page, q: $('q').value, type: $('type').value,
    section: $('section').value, priority: $('priority').value, ...extra});
}
async function load() {
  const d = await LX.json('/api/cases?' + params());
  $('cAll').textContent = d.counts.all; $('cSolved').textContent = d.counts.solved;
  $('cPending').textContent = String(d.counts.pending).padStart(2, '0'); $('cUrgent').textContent = String(d.counts.urgent).padStart(2, '0');
  document.querySelectorAll('#tabs button').forEach(b => {
    const n = d.counts[b.dataset.tab], base = b.textContent.replace(/ \(\d+\)$/, '');
    b.textContent = `${base} (${n})`; b.classList.toggle('on', b.dataset.tab === S.tab);
  });
  $('rows').innerHTML = d.items.length ? d.items.map(c => `
    <tr class="clickable" onclick="location.href='${c.url}'"><td><b>${LX.esc(c.title)}</b><small>${c.ref}</small></td>
    <td data-label="${d.role === 'lawyer' ? 'Client' : 'Lawyer'}">${LX.esc(d.role === 'lawyer' ? c.client : c.lawyer)}</td><td data-label="Type">${LX.esc(c.type)}<br><small>${LX.esc(c.provision)}</small></td>
    <td data-label="Status">${LX.statusPill(c)}</td>
    <td data-label="Priority">${LX.priorityPill(c)}</td><td data-label="Next" class="muted">${c.next}</td><td><i class="bi bi-chevron-right"></i></td></tr>`).join('')
    : '<tr><td colspan="7" class="text-center muted py-5">No cases match your filters.</td></tr>';
  const from = d.total ? (d.page - 1) * d.per + 1 : 0, to = Math.min(d.page * d.per, d.total);
  $('showing').textContent = `Showing ${from}–${to} of ${d.total} cases`;
  let html = `<button ${d.page === 1 ? 'disabled' : ''} data-p="${d.page - 1}">Previous</button>`;
  for (let p = 1; p <= d.pages; p++) html += `<button class="${p === d.page ? 'on' : ''}" data-p="${p}">${p}</button>`;
  html += `<button ${d.page === d.pages ? 'disabled' : ''} data-p="${d.page + 1}">Next</button>`;
  $('pages').innerHTML = html;
}
$('tabs').addEventListener('click', e => { if (e.target.dataset.tab) { S.tab = e.target.dataset.tab; S.page = 1; load(); } });
$('pages').addEventListener('click', e => { if (e.target.dataset.p) { S.page = +e.target.dataset.p; load(); } });
['q', 'section'].forEach(id => $(id).addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { S.page = 1; load(); }, 250); }));
['type', 'priority'].forEach(id => $(id).addEventListener('change', () => { S.page = 1; load(); }));
$('exportBtn').addEventListener('click', async () => {
  const d = await LX.json('/api/cases?' + params({page: 1, per: 1000}));
  const rows = [['Reference', 'Title', 'Client', 'Lawyer', 'Type', 'Provision', 'Status', 'Priority', 'Next']]
    .concat(d.items.map(c => [c.ref, c.title, c.client, c.lawyer, c.type, c.provision, c.status, c.score, c.next]));
  const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = Object.assign(document.createElement('a'), {href: URL.createObjectURL(new Blob([csv], {type: 'text/csv'})), download: 'cases.csv'});
  a.click();
});
load();
