/* Tiny, SAFE Markdown -> HTML for AI answers (headings, bold/italic, lists, tables, quotes, code, links).
   Everything is HTML-escaped FIRST, then only the tags this file creates are added, so an answer can never inject a script. */
(function (root) {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

  function inline(s) {                                   // s is already escaped
    const codes = [];
    s = s.replace(/`([^`\n]+)`/g, (_, c) => { codes.push(c); return '\u0000' + (codes.length - 1) + '\u0000'; });
    s = s.replace(/&lt;br\s*\/?&gt;/gi, '<br>')          // models like to write <br> inside table cells
         .replace(/\*\*([^*\n]+?)\*\*/g, '<strong>$1</strong>')
         .replace(/(^|[^_\w])__([^_\n]+?)__(?!\w)/g, '$1<strong>$2</strong>')
         .replace(/(^|[^*\w])\*([^*\s][^*\n]*?)\*(?![*\w])/g, '$1<em>$2</em>')
         .replace(/(^|[^_\w])_([^_\s][^_\n]*?)_(?![_\w])/g, '$1<em>$2</em>')   // file_names_like_this stay untouched
         .replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    return s.replace(/\u0000(\d+)\u0000/g, (_, i) => '<code>' + codes[i] + '</code>');
  }
  const inl = t => inline(esc(t));

  const cells = line => line.trim().replace(/^\|/, '').replace(/\|\s*$/, '').split('|').map(c => c.trim());
  const isSep = l => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l) && l.includes('-');
  const listItem = l => l.match(/^(\s*)([-*•]|\d+[.)])\s+(.*)$/);
  const isHr = l => /^\s*([-*_])(\s*\1){2,}\s*$/.test(l);

  function list(items) {
    let html = '', stack = [];
    for (const it of items) {
      const tag = it.ordered ? 'ol' : 'ul';
      while (stack.length && it.indent < stack[stack.length - 1].indent) html += '</li></' + stack.pop().tag + '>';
      if (stack.length && it.indent === stack[stack.length - 1].indent && stack[stack.length - 1].tag !== tag)
        html += '</li></' + stack.pop().tag + '>';                       // bullets -> numbers (or back) starts a new list
      if (!stack.length || it.indent > stack[stack.length - 1].indent) {
        html += '<' + tag + (it.ordered && it.start > 1 && !stack.length ? ' start="' + it.start + '"' : '') + '><li>' + inl(it.text);
        stack.push({indent: it.indent, tag});
      } else html += '</li><li>' + inl(it.text);
    }
    while (stack.length) html += '</li></' + stack.pop().tag + '>';
    return html;
  }

  function table(head, aligns, rows) {
    const al = k => aligns[k] ? ' style="text-align:' + aligns[k] + '"' : '';
    const pad = r => head.map((_, k) => r[k] ?? '');
    return '<div class="md-table"><table><thead><tr>' + head.map((c, k) => '<th' + al(k) + '>' + inl(c) + '</th>').join('') + '</tr></thead><tbody>' +
      rows.map(r => '<tr>' + pad(r).map((c, k) => '<td' + al(k) + '>' + inl(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
  }

  function render(md) {
    const L = String(md ?? '').replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n'), out = [];
    const startsBlock = (l, next) => /^\s*```/.test(l) || /^\s{0,3}#{1,6}\s/.test(l) || isHr(l) || listItem(l) || /^\s*>/.test(l) || (l.includes('|') && next !== undefined && isSep(next) && next.includes('|'));
    let i = 0;
    while (i < L.length) {
      const line = L[i];
      if (!line.trim()) { i++; continue; }
      if (/^\s*```/.test(line)) {                          // code block
        const code = []; i++;
        while (i < L.length && !/^\s*```/.test(L[i])) code.push(L[i++]);
        i++; out.push('<pre><code>' + esc(code.join('\n')) + '</code></pre>'); continue;
      }
      let m = line.match(/^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/);
      if (m) { const n = m[1].length <= 2 ? 3 : m[1].length === 3 ? 4 : 5; out.push('<h' + n + '>' + inl(m[2]) + '</h' + n + '>'); i++; continue; }
      if (isHr(line)) { out.push('<hr>'); i++; continue; }
      if (/^\s*>/.test(line)) {
        const q = []; while (i < L.length && /^\s*>/.test(L[i])) q.push(L[i++].replace(/^\s*>\s?/, ''));
        out.push('<blockquote>' + q.map(inl).join('<br>') + '</blockquote>'); continue;
      }
      if (line.includes('|') && i + 1 < L.length && isSep(L[i + 1]) && L[i + 1].includes('|')) {   // table
        const head = cells(line), aligns = cells(L[i + 1]).map(c => /^:-+:$/.test(c) ? 'center' : /-:$/.test(c) ? 'right' : '');
        i += 2; const rows = [];
        while (i < L.length && L[i].trim() && L[i].includes('|')) rows.push(cells(L[i++]));
        out.push(table(head, aligns, rows)); continue;
      }
      if (listItem(line)) {
        const items = [];
        while (i < L.length) {
          const li = listItem(L[i]);
          if (li) items.push({indent: li[1].length, ordered: /\d/.test(li[2]), start: parseInt(li[2], 10) || 1, text: li[3]}), i++;
          else if (L[i].trim() && /^\s{2,}\S/.test(L[i]) && items.length) items[items.length - 1].text += ' ' + L[i++].trim();   // wrapped line
          else break;
        }
        out.push(list(items)); continue;
      }
      const para = [];                                    // paragraph
      while (i < L.length && L[i].trim() && !(para.length && startsBlock(L[i], L[i + 1]))) para.push(L[i++]);
      out.push('<p>' + para.map(inl).join('<br>') + '</p>');
    }
    return out.join('');
  }
  root.LX = root.LX || {}; root.LX.md = render;
})(typeof window !== 'undefined' ? window : globalThis);
