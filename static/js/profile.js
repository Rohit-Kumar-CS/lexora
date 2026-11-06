/* Profile: toggle between the read-only card and the edit form */
const view = document.getElementById('viewCard'), edit = document.getElementById('editCard');
function show(editing) { if (!edit) return; edit.hidden = !editing; view.hidden = editing; }
document.getElementById('editBtn')?.addEventListener('click', () => { show(true); edit.scrollIntoView({behavior: 'smooth'}); });
document.getElementById('cancelEdit')?.addEventListener('click', () => show(false));

/* profile photo: validate, then upload straight away */
document.getElementById('photoInput')?.addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return;
  if (!['jpg', 'jpeg', 'png', 'webp'].includes(f.name.split('.').pop().toLowerCase()) || f.size > 3 * 1048576) {
    alert('Photo must be a JPG, PNG or WEBP image under 3 MB.'); e.target.value = ''; return; }
  document.getElementById('photoForm').submit();
});

/* delete my account: the button stays disabled until DELETE is typed and the box is ticked, then asks once more */
(() => {
  const btn = document.getElementById('delBtn'); if (!btn) return;
  const word = document.getElementById('delConfirm'), tick = document.getElementById('delUnderstand'), pw = document.getElementById('delPassword');
  const sync = () => { btn.disabled = !(word.value.trim() === 'DELETE' && tick.checked && pw.value); };
  [word, tick, pw].forEach(el => el.addEventListener('input', sync)); tick.addEventListener('change', sync);
  document.getElementById('delete').addEventListener('submit', e => {
    if (!confirm('Last check: delete your account and ALL its cases and documents forever?')) e.preventDefault();
  });
})();
