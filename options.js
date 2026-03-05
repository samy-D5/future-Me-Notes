(() => {
    'use strict';

    const COLOR_HEX = { yellow: '#fbbf24', blue: '#60a5fa', green: '#4ade80', pink: '#e879f9', purple: '#a78bfa' };
    const today = new Date().toISOString().slice(0, 10);

    // ── Helpers ──────────────────────────────────────────────────────────────
    const $ = id => document.getElementById(id);
    const isExpired = n => n.reminder && n.reminder < today;
    const fmtDate = d => d ? new Date(d + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';

    function toast(msg, cls = '') {
        const el = $('toast');
        el.textContent = msg; el.className = 'show ' + cls;
        setTimeout(() => el.className = '', 2500);
    }

    // ── Load all notes ────────────────────────────────────────────────────────
    function loadAll(cb) {
        chrome.storage.local.get(null, data => {
            const result = {};
            for (const [k, v] of Object.entries(data)) {
                if (k.startsWith('fmn_') && Array.isArray(v) && v.length) {
                    result[k.slice(4)] = v; // strip "fmn_" prefix → hostname
                }
            }
            cb(result);
        });
    }

    // ── Update stats ──────────────────────────────────────────────────────────
    function updateStats(allByHost) {
        let totalNotes = 0, pinnedCount = 0, remCount = 0;
        for (const notes of Object.values(allByHost)) {
            totalNotes += notes.length;
            pinnedCount += notes.filter(n => n.pinned).length;
            remCount += notes.filter(n => n.reminder).length;
        }
        $('stat-notes').textContent = totalNotes;
        $('stat-sites').textContent = Object.keys(allByHost).length;
        $('stat-pinned').textContent = pinnedCount;
        $('stat-expiring').textContent = remCount;
    }

    // ── Render groups ─────────────────────────────────────────────────────────
    function renderGroups(allByHost, filter = '') {
        const container = $('groups-container');
        container.innerHTML = '';
        const q = filter.trim().toLowerCase();
        let totalVisible = 0;

        const hosts = Object.keys(allByHost).sort();

        for (const host of hosts) {
            let notes = allByHost[host];

            // Filter by search query
            if (q) notes = notes.filter(n => n.text.toLowerCase().includes(q) || host.toLowerCase().includes(q));
            if (notes.length === 0) continue;
            totalVisible += notes.length;

            // Sort: pinned first, then newest
            const sorted = [...notes].sort((a, b) => {
                if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
                return new Date(b.updatedAt) - new Date(a.updatedAt);
            });

            const group = document.createElement('div');
            group.className = 'group';

            const hdr = document.createElement('div');
            hdr.className = 'group-hdr';
            hdr.innerHTML = `<h2>${host}</h2><span class="site-chip">📌 ${host}</span><span class="ct">${sorted.length} note${sorted.length > 1 ? 's' : ''}</span>`;

            const grid = document.createElement('div');
            grid.className = 'notes-grid';

            sorted.forEach(note => {
                const card = document.createElement('div');
                card.className = 'note-card';

                const bar = document.createElement('div');
                bar.className = 'n-bar';
                bar.style.background = COLOR_HEX[note.color] || COLOR_HEX.yellow;

                const body = document.createElement('div');
                body.className = 'n-body';

                const textEl = document.createElement('div');
                textEl.className = 'n-text';
                // Highlight search match
                if (q) {
                    const re = new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
                    textEl.innerHTML = note.text.replace(re, '<mark style="background:rgba(99,102,241,.3);color:inherit;border-radius:2px">$1</mark>');
                } else {
                    textEl.textContent = note.text;
                }

                const meta = document.createElement('div');
                meta.className = 'n-meta';
                if (note.pinned) meta.appendChild(badge('b-pin', '📌 Pinned'));
                if (note.urlPattern) { const b = badge('b-url', '🔗 URL'); b.title = note.urlPattern; meta.appendChild(b); }
                if (note.reminder) meta.appendChild(badge(isExpired(note) ? 'b-exp' : 'b-rem', (isExpired(note) ? '⚠ ' : '⏰ ') + fmtDate(note.reminder)));

                body.appendChild(textEl);
                body.appendChild(meta);

                const delBtn = document.createElement('button');
                delBtn.className = 'n-del';
                delBtn.textContent = '🗑️';
                delBtn.title = 'Delete this note';
                delBtn.addEventListener('click', () => deleteNote(host, note.id, allByHost, filter));

                card.append(bar, body, delBtn);
                grid.appendChild(card);
            });

            group.append(hdr, grid);
            container.appendChild(group);
        }

        if (totalVisible === 0) {
            container.innerHTML = `
        <div class="empty">
          <div class="ico">${q ? '🔍' : '🗒️'}</div>
          <p>${q ? 'No notes match "' + filter + '"' : 'No notes saved yet. Click the extension icon on any webpage to get started.'}</p>
        </div>`;
        }
    }

    function badge(cls, txt) {
        const b = document.createElement('span');
        b.className = 'badge ' + cls; b.textContent = txt; return b;
    }

    // ── Delete single note ────────────────────────────────────────────────────
    function deleteNote(host, id, allByHost, filter) {
        if (!confirm('Delete this note?')) return;
        const storKey = 'fmn_' + host;
        chrome.storage.local.get(storKey, d => {
            const arr = (d[storKey] || []).filter(n => n.id !== id);
            if (arr.length === 0) {
                chrome.storage.local.remove(storKey, () => { toast('Note deleted.', 'ok'); init(); });
            } else {
                chrome.storage.local.set({ [storKey]: arr }, () => { toast('Note deleted.', 'ok'); init(); });
            }
        });
    }

    // ── Export ────────────────────────────────────────────────────────────────
    function exportNotes() {
        loadAll(all => {
            if (Object.keys(all).length === 0) { toast('No notes to export.', 'err'); return; }
            const blob = new Blob([JSON.stringify(all, null, 2)], { type: 'application/json' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `future-me-notes-${new Date().toISOString().slice(0, 10)}.json`;
            a.click(); URL.revokeObjectURL(a.href);
            toast('Notes exported! ✓', 'ok');
        });
    }

    // ── Import ────────────────────────────────────────────────────────────────
    function importNotes(file) {
        const reader = new FileReader();
        reader.onload = e => {
            try {
                const data = JSON.parse(e.target.result);
                if (typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid format');
                // Build storage map: merge with existing
                const keys = Object.keys(data).map(h => 'fmn_' + h);
                chrome.storage.local.get(keys, existing => {
                    const toSet = {};
                    for (const [host, notes] of Object.entries(data)) {
                        if (!Array.isArray(notes)) continue;
                        const storKey = 'fmn_' + host;
                        const ex = existing[storKey] || [];
                        // Merge: skip notes whose id already exists
                        const exIds = new Set(ex.map(n => n.id));
                        const newNotes = notes.filter(n => !exIds.has(n.id));
                        toSet[storKey] = [...ex, ...newNotes];
                    }
                    chrome.storage.local.set(toSet, () => { toast(`Import done! ✓`, 'ok'); init(); });
                });
            } catch {
                toast('Import failed — invalid JSON file.', 'err');
            }
        };
        reader.readAsText(file);
    }

    // ── Clear all ─────────────────────────────────────────────────────────────
    function clearAll() {
        if (!confirm('Delete ALL notes permanently? This cannot be undone.')) return;
        chrome.storage.local.get(null, data => {
            const keys = Object.keys(data).filter(k => k.startsWith('fmn_'));
            if (keys.length === 0) { toast('Nothing to clear.'); return; }
            chrome.storage.local.remove(keys, () => { toast('All notes cleared.', 'ok'); init(); });
        });
    }

    // ── Init ──────────────────────────────────────────────────────────────────
    function init(filter = '') {
        loadAll(all => {
            updateStats(all);
            renderGroups(all, filter || $('search').value);
        });
    }

    // ── Wire events ───────────────────────────────────────────────────────────
    $('search').addEventListener('input', e => init(e.target.value));
    $('btn-export').addEventListener('click', exportNotes);
    $('btn-import').addEventListener('click', () => $('import-file').click());
    $('import-file').addEventListener('change', e => { if (e.target.files[0]) importNotes(e.target.files[0]); e.target.value = ''; });
    $('btn-clear').addEventListener('click', clearAll);

    // Refresh when storage changes (e.g. user saves a note in popup)
    chrome.storage.onChanged.addListener(() => init());

    init();
})();
