(() => {
  'use strict';

  const COLOR_HEX = { yellow: '#fbbf24', blue: '#60a5fa', green: '#4ade80', pink: '#e879f9', purple: '#a78bfa' };

  // ── State ──────────────────────────────────────────────────────────────────
  let host = '', path = '', notes = [], editId = null, selColor = 'yellow';

  // ── DOM ────────────────────────────────────────────────────────────────────
  const $ = id => document.getElementById(id);
  const siteChip = $('site-chip'), notesList = $('notes-list');
  const emptyEl = $('empty'), nCount = $('n-count');
  const noteForm = $('note-form'), formTtl = $('form-ttl');
  const noteText = $('note-text'), cpicker = $('cpicker');
  const notePin = $('note-pin'), noteUrl = $('note-url');
  const noteDate = $('note-date'), fstatus = $('fstatus');
  const btnAdd = $('btn-add'), btnCancel = $('btn-cancel');
  const btnSave = $('btn-save'), btnOpts = $('btn-opts');

  // ── Helpers ────────────────────────────────────────────────────────────────
  const key = h => 'fmn_' + h;
  const genId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const isExpired = n => n.reminder && n.reminder < new Date().toISOString().slice(0, 10);
  const fmtDate = d => d ? new Date(d + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';

  function showStatus(msg, cls = '') {
    fstatus.textContent = msg; fstatus.className = cls;
    setTimeout(() => { fstatus.textContent = ''; fstatus.className = ''; }, 2200);
  }

  function notifyTab(type, extra = {}) {
    chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
      if (tab?.id) chrome.tabs.sendMessage(tab.id, { type, hostname: host, ...extra }).catch(() => { });
    });
  }

  // ── Init ───────────────────────────────────────────────────────────────────
  async function init() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.url) throw 0;
      const u = new URL(tab.url);
      host = u.hostname; path = u.pathname;
      siteChip.textContent = '📌 ' + host;
    } catch {
      siteChip.textContent = 'N/A'; return;
    }
    loadNotes();
  }

  function loadNotes() {
    chrome.storage.local.get(key(host), d => {
      notes = d[key(host)] || [];
      render();
    });
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  function sorted() {
    return [...notes].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return new Date(b.updatedAt) - new Date(a.updatedAt);
    });
  }

  function render() {
    notesList.innerHTML = '';
    const s = sorted();
    emptyEl.style.display = s.length ? 'none' : '';
    nCount.style.display = s.length ? '' : 'none';
    if (s.length) nCount.textContent = s.length + ' note' + (s.length > 1 ? 's' : '');

    s.forEach(n => {
      const card = mk('div', 'note-card');
      const bar = mk('div', 'n-bar'); bar.style.background = COLOR_HEX[n.color] || COLOR_HEX.yellow;
      const body = mk('div', 'n-body');
      const prev = mk('div', 'n-preview'); prev.textContent = n.text;
      const meta = mk('div', 'n-meta');

      if (n.pinned) meta.appendChild(badge('b-pin', '📌 Pinned'));
      if (n.urlPattern) { const b = badge('b-url', '🔗 URL'); b.title = n.urlPattern; meta.appendChild(b); }
      if (n.reminder) meta.appendChild(badge(isExpired(n) ? 'b-exp' : 'b-rem', (isExpired(n) ? '⚠ Expired ' : '⏰ ') + fmtDate(n.reminder)));

      body.appendChild(prev); body.appendChild(meta);

      const acts = mk('div', 'n-acts');
      const pinB = mkBtn('btn-ico', n.pinned ? '📌' : '📍', n.pinned ? 'Unpin' : 'Pin', () => togglePin(n.id));
      const edtB = mkBtn('btn-ico edt', '✏️', 'Edit', () => startEdit(n));
      const delB = mkBtn('btn-ico del', '🗑️', 'Delete', () => deleteNote(n.id));
      acts.append(pinB, edtB, delB);

      card.append(bar, body, acts);
      notesList.appendChild(card);
    });
  }

  function mk(tag, cls) { const el = document.createElement(tag); el.className = cls; return el; }
  function badge(cls, txt) { const b = mk('span', 'badge ' + cls); b.textContent = txt; return b; }
  function mkBtn(cls, txt, title, cb) {
    const b = mk('button', cls); b.textContent = txt; b.title = title;
    b.addEventListener('click', cb); return b;
  }

  // ── Form ───────────────────────────────────────────────────────────────────
  function showForm(editing = false) {
    noteForm.style.display = ''; formTtl.textContent = editing ? 'Edit Note' : 'New Note';
    btnAdd.style.display = 'none'; noteText.focus();
  }

  function hideForm() {
    noteForm.style.display = 'none'; btnAdd.style.display = '';
    editId = null; noteText.value = ''; notePin.checked = false;
    noteUrl.checked = false; noteDate.value = '';
    selColor = 'yellow';
    document.querySelectorAll('.cbtn').forEach(b => b.classList.toggle('active', b.dataset.color === 'yellow'));
  }

  function startEdit(n) {
    editId = n.id; noteText.value = n.text; notePin.checked = n.pinned;
    noteUrl.checked = !!n.urlPattern; noteDate.value = n.reminder || '';
    selColor = n.color || 'yellow';
    document.querySelectorAll('.cbtn').forEach(b => b.classList.toggle('active', b.dataset.color === selColor));
    showForm(true);
  }

  // ── Color picker ───────────────────────────────────────────────────────────
  cpicker.addEventListener('click', e => {
    const b = e.target.closest('.cbtn'); if (!b) return;
    selColor = b.dataset.color;
    document.querySelectorAll('.cbtn').forEach(x => x.classList.toggle('active', x === b));
  });

  // ── Save ───────────────────────────────────────────────────────────────────
  btnSave.addEventListener('click', () => {
    const text = noteText.value.trim();
    if (!text) { showStatus('Please write a note first.', 'err'); return; }

    chrome.storage.local.get(key(host), d => {
      let arr = d[key(host)] || [];
      const now = new Date().toISOString();
      const urlPattern = noteUrl.checked ? path : null;
      const reminder = noteDate.value || null;

      if (editId) {
        const i = arr.findIndex(n => n.id === editId);
        if (i >= 0) arr[i] = { ...arr[i], text, color: selColor, pinned: notePin.checked, reminder, urlPattern, updatedAt: now };
      } else {
        arr.unshift({ id: genId(), text, color: selColor, pinned: notePin.checked, reminder, urlPattern, createdAt: now, updatedAt: now });
      }

      chrome.storage.local.set({ [key(host)]: arr }, () => {
        notes = arr; render(); hideForm();
        notifyTab('NOTE_CHANGED', { notes: arr });
      });
    });
  });

  // ── Delete ─────────────────────────────────────────────────────────────────
  function deleteNote(id) {
    if (!confirm('Delete this note?')) return;
    chrome.storage.local.get(key(host), d => {
      const arr = (d[key(host)] || []).filter(n => n.id !== id);
      const op = arr.length === 0
        ? cb => chrome.storage.local.remove(key(host), cb)
        : cb => chrome.storage.local.set({ [key(host)]: arr }, cb);
      op(() => { notes = arr; render(); notifyTab('NOTE_CHANGED', { notes: arr }); });
    });
  }

  // ── Toggle pin ─────────────────────────────────────────────────────────────
  function togglePin(id) {
    chrome.storage.local.get(key(host), d => {
      const arr = d[key(host)] || [];
      const i = arr.findIndex(n => n.id === id);
      if (i >= 0) arr[i].pinned = !arr[i].pinned;
      chrome.storage.local.set({ [key(host)]: arr }, () => { notes = arr; render(); notifyTab('NOTE_CHANGED', { notes: arr }); });
    });
  }

  // ── Wiring ─────────────────────────────────────────────────────────────────
  btnAdd.addEventListener('click', () => { editId = null; showForm(false); });
  btnCancel.addEventListener('click', hideForm);
  btnOpts.addEventListener('click', () => chrome.runtime.openOptionsPage());
  noteText.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') btnSave.click(); });

  init();
})();
