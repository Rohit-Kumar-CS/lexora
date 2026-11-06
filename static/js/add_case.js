/* Add case: drag-and-drop document upload (validated), live priority score, submit guard */
const MAX = 20 * 1024 * 1024, OK = ['pdf', 'docx', 'jpg', 'jpeg', 'png'];
const $ = id => document.getElementById(id), input = $('fileInput'), drop = $('drop'), list = $('fileList');
let files = [];
const size = n => n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
const problem = f => !OK.includes(f.name.split('.').pop().toLowerCase()) ? 'File type not allowed' : f.size > MAX ? 'Larger than 20 MB' : f.size === 0 ? 'File is empty' : '';
function sync() {                       // push only valid files into the real <input> so they are uploaded
  const dt = new DataTransfer(); files.filter(f => !problem(f)).forEach(f => dt.items.add(f)); input.files = dt.files;
  list.innerHTML = files.map((f, i) => { const p = problem(f);
    return `<li class="${p ? 'bad' : ''}"><i class="bi bi-file-earmark-text f"></i><div>${LX.esc(f.name)}<small>${p || size(f.size) + ' · Ready to upload'}</small></div>
    ${p ? '' : '<i class="bi bi-check-circle ok"></i>'}<button type="button" class="x" data-i="${i}"><i class="bi bi-x-lg"></i></button></li>`; }).join('');
}
function add(fl) { [...fl].forEach(f => { if (!files.some(x => x.name === f.name && x.size === f.size)) files.push(f); }); sync(); }
drop.addEventListener('click', () => input.click());
input.addEventListener('change', () => { const picked = [...input.files]; add(picked); });
['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('drag'); }));
['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('drag'); }));
drop.addEventListener('drop', e => add(e.dataTransfer.files));
list.addEventListener('click', e => { const b = e.target.closest('.x'); if (b) { files.splice(+b.dataset.i, 1); sync(); } });

/* same formula as compute_priority() in app.py */
function score() {
  if ($('status').value === 'Solved') return 0;
  let s = {Routine: 45, Elevated: 68, Urgent: 88}[$('level').value] || 45;
  if ($('hearing').value) { const d = Math.ceil((new Date($('hearing').value) - new Date().setHours(0, 0, 0, 0)) / 864e5); s += d <= 3 ? 8 : d <= 7 ? 4 : 0; }
  return Math.min(s, 99);
}
const upd = () => { const s = score(), el = $('score'); el.textContent = s; el.style.color = s >= 85 ? 'var(--red)' : s >= 60 ? 'var(--amber)' : 'var(--blue)'; };
['status', 'level', 'hearing'].forEach(id => $(id).addEventListener('input', upd)); upd();

$('caseForm').addEventListener('submit', e => {
  const f = e.target, missing = ['title', 'client_id', 'summary', 'section', 'filing_date'].find(n => !f[n].value.trim());
  if (missing) { e.preventDefault(); f[missing].focus(); f[missing].reportValidity(); return; }
  $('saveBtn').disabled = true; $('saveBtn').innerHTML = 'Creating…';
});
