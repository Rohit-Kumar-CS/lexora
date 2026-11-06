/* Click a document name -> preview it (PDF / images inline). DOCX can't render in browsers, so it offers download. */
const modalEl = document.getElementById('docModal'), body = document.getElementById('docBody');
const bs = () => bootstrap.Modal.getOrCreateInstance(modalEl);
document.addEventListener('click', e => {
  const a = e.target.closest('.doc-open'); if (!a) return;
  e.preventDefault();
  const ext = a.dataset.name.split('.').pop().toLowerCase(), url = a.getAttribute('href');
  document.getElementById('docTitle').textContent = a.dataset.name;
  document.getElementById('docNew').href = url; document.getElementById('docDl').href = a.dataset.dl;
  if (ext === 'pdf') body.innerHTML = `<iframe src="${url}" style="width:100%;height:75vh;border:0" title="${LX.esc(a.dataset.name)}"></iframe>`;
  else if (['jpg', 'jpeg', 'png'].includes(ext)) body.innerHTML = `<div class="text-center p-3"><img src="${url}" alt="${LX.esc(a.dataset.name)}" style="max-width:100%;max-height:72vh"></div>`;
  else body.innerHTML = `<div class="text-center p-5"><i class="bi bi-file-earmark-word" style="font-size:48px;color:var(--blue)"></i><p class="mt-3 mb-1"><b>Word files can't be previewed in the browser.</b></p><p class="muted small">Use Download to open it in Word.</p></div>`;
  bs().show();
});
modalEl.addEventListener('hidden.bs.modal', () => body.innerHTML = '');   // stop loading when closed
