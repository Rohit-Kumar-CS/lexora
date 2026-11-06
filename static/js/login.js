/* Login: role-aware button/help text + basic client validation */
const info = {client: 'Client sign-in takes you to your personal case dashboard.', lawyer: 'Lawyer sign-in opens your caseload, hearings and priorities.'};
function applyRole(r) {
  document.querySelector('#submitBtn span').textContent = 'Sign in as ' + (r === 'lawyer' ? 'Lawyer' : 'Client');
  document.querySelector('#roleInfo span').textContent = info[r];
}
document.addEventListener('role-change', e => applyRole(e.detail));
applyRole(document.querySelector('input[name=role]:checked').value);
document.getElementById('loginForm').addEventListener('submit', e => {
  const f = e.target;
  if (!f.email.value.trim() || !f.password.value) { e.preventDefault(); f.email.reportValidity(); }
});
