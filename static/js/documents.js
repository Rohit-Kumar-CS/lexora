/* Documents page: search across files and cases; upload straight into a case section */
const secs = [...document.querySelectorAll('.doc-sec')], search = document.getElementById('docSearch');
search?.addEventListener('input', () => {
  const q = search.value.trim().toLowerCase(); let shown = 0;
  secs.forEach(sec => {
    const caseHit = !q || sec.dataset.text.includes(q); let fileHits = 0;
    sec.querySelectorAll('.doc').forEach(d => { const hit = caseHit || d.dataset.name.includes(q); d.hidden = !hit; if (hit) fileHits++; });
    sec.querySelector('.empty-note')?.toggleAttribute('hidden', !!q);
    const visible = !q || caseHit || fileHits > 0; sec.hidden = !visible; if (visible) { shown++; if (q) sec.open = true; }
  });
  document.getElementById('noMatch').classList.toggle('d-none', shown > 0 || !q);
});
document.querySelectorAll('.doc-up').forEach(inp => inp.addEventListener('change', () => {
  const ok = ['pdf', 'docx', 'jpg', 'jpeg', 'png'];
  const bad = [...inp.files].find(f => !ok.includes(f.name.split('.').pop().toLowerCase()) || f.size > 20 * 1048576);
  if (bad) { alert(bad.name + ': only PDF, DOCX, JPG up to 20 MB are allowed.'); inp.value = ''; return; }
  if (inp.files.length) inp.closest('form').submit();
}));
if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
