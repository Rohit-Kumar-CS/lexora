/* Lawyer verification: show the chosen file name, validate before upload */
const input = document.getElementById('lawyerId'), label = document.getElementById('idName'), form = document.getElementById('idForm');
input?.addEventListener('change', () => { label.textContent = input.files[0]?.name || 'Choose a PDF, JPG or PNG (max 8 MB)'; });
form?.addEventListener('submit', e => {
  const f = input.files[0], ok = ['pdf', 'jpg', 'jpeg', 'png'];
  if (!f) { e.preventDefault(); alert('Please choose your Lawyer ID file first.'); return; }
  if (!ok.includes(f.name.split('.').pop().toLowerCase()) || f.size > 8 * 1048576) { e.preventDefault(); alert('Lawyer ID must be a PDF, JPG or PNG up to 8 MB.'); }
});
