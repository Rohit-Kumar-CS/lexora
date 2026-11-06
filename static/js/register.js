/* Registration: role toggle (shows lawyer-only fields), password rules, validation */
const form = document.getElementById('regForm');
const notes = {client: 'Next: you go straight to your personal dashboard.', lawyer: 'Next: set up your Lawyer workspace. Clients go directly to their personal dashboard.'};
function applyRole(r) {
  const lawyer = r === 'lawyer';
  document.getElementById('proBox').hidden = !lawyer;
  document.querySelector('#submitBtn span').textContent = 'Create ' + (lawyer ? 'Lawyer' : 'Client') + ' account';
  document.querySelector('#nextNote span').textContent = notes[r];
}
document.addEventListener('role-change', e => applyRole(e.detail));
applyRole(form.role.value || 'client');
const pw = document.getElementById('password'), hint = document.getElementById('pwHint');
const strong = v => v.length >= 12 && /\d/.test(v) && /[^\w\s]/.test(v);
pw.addEventListener('input', () => { hint.style.color = !pw.value ? '' : strong(pw.value) ? 'var(--green)' : 'var(--red)'; });
form.addEventListener('submit', e => {
  const lawyer = form.role.value === 'lawyer', errs = [];
  if (!strong(pw.value)) errs.push('Password needs 12+ characters with a number and a symbol.');
  if (lawyer && !form.bar_number.value.trim()) errs.push('Bar enrollment number is required for lawyers.');
  if (lawyer) {
    const f = form.lawyer_id.files[0], ok = ['pdf', 'jpg', 'jpeg', 'png'];
    if (!f) errs.push('Please upload your Lawyer ID.');
    else if (!ok.includes(f.name.split('.').pop().toLowerCase()) || f.size > 8 * 1048576) errs.push('Lawyer ID must be a PDF, JPG or PNG up to 8 MB.');
  }
  if (!form.agree.checked) errs.push('Please accept the Terms and Privacy Policy.');
  if (errs.length) { e.preventDefault(); hint.textContent = errs[0]; hint.style.color = 'var(--red)'; }
});

document.getElementById('lawyerId').addEventListener('change', e => {
  document.getElementById('idName').textContent = e.target.files[0]?.name || 'Choose a PDF, JPG or PNG (max 8 MB)';
});
