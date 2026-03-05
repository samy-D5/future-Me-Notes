(() => {
    'use strict';

    const WIDGET_ID = 'fmn-widget';
    const hostname = location.hostname;
    const curPath = location.pathname;

    // ── Color themes ─────────────────────────────────────────────────────────
    const T = {
        yellow: { bg: '#fefce8', bdr: '#fde047', hdr: '#fbbf24', htxt: '#78350f', txt: '#1c1917' },
        blue: { bg: '#eff6ff', bdr: '#93c5fd', hdr: '#60a5fa', htxt: '#1e3a5f', txt: '#1e3a5f' },
        green: { bg: '#f0fdf4', bdr: '#86efac', hdr: '#4ade80', htxt: '#14532d', txt: '#064e3b' },
        pink: { bg: '#fdf2f8', bdr: '#f0abfc', hdr: '#e879f9', htxt: '#701a75', txt: '#701a75' },
        purple: { bg: '#f5f3ff', bdr: '#c4b5fd', hdr: '#a78bfa', htxt: '#3b0764', txt: '#3b0764' },
    };
    const theme = k => T[k] || T.yellow;

    // ── Markdown parser (inline) ──────────────────────────────────────────────
    function md(raw, color) {
        const t = theme(color);
        return raw
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/^# (.+)$/gm, `<div style="font-weight:700;font-size:14px;color:${t.htxt};margin-bottom:3px">$1</div>`)
            .replace(/^## (.+)$/gm, `<div style="font-weight:700;font-size:13px;color:${t.htxt};margin-bottom:2px">$1</div>`)
            .replace(/^### (.+)$/gm, `<div style="font-weight:700;font-size:12px;color:${t.htxt};margin-bottom:2px">$1</div>`)
            .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.+?)\*/g, '<em>$1</em>')
            .replace(/`(.+?)`/g, `<code style="background:rgba(0,0,0,.1);padding:1px 4px;border-radius:3px;font-size:11px">$1</code>`)
            .replace(/^[-*] (.+)$/gm, '• $1')
            .replace(/\n/g, '<br>');
    }

    // ── State ─────────────────────────────────────────────────────────────────
    let visibleNotes = [], curIdx = 0, collapsed = false;

    // ── Filter notes ──────────────────────────────────────────────────────────
    function filterNotes(all) {
        const today = new Date().toISOString().slice(0, 10);
        return all
            .filter(n => {
                // URL match: null = hostname-wide; otherwise path must start with pattern
                if (n.urlPattern && !curPath.startsWith(n.urlPattern)) return false;
                // Expiry: hide if reminder date is past
                if (n.reminder && n.reminder < today) return false;
                return true;
            })
            .sort((a, b) => {
                if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
                return new Date(b.updatedAt) - new Date(a.updatedAt);
            });
    }

    // ── Build widget ──────────────────────────────────────────────────────────
    function buildWidget(note) {
        const t = theme(note.color);
        const w = document.createElement('div');
        w.id = WIDGET_ID;
        w.style.cssText = `
      all:initial!important;
      position:fixed!important;top:18px!important;right:18px!important;
      z-index:2147483647!important;width:230px!important;max-width:88vw!important;
      background:${t.bg}!important;border:1.5px solid ${t.bdr}!important;
      border-radius:11px!important;font-family:'Segoe UI',system-ui,sans-serif!important;
      box-shadow:0 4px 18px rgba(0,0,0,.18)!important;
      display:flex!important;flex-direction:column!important;overflow:hidden!important;
      transition:height .2s ease!important;
    `;

        // Header
        const hdr = document.createElement('div');
        hdr.style.cssText = `
      all:unset!important;display:flex!important;align-items:center!important;
      justify-content:space-between!important;background:${t.hdr}!important;
      padding:5px 9px!important;cursor:grab!important;user-select:none!important;
      flex-shrink:0!important;
    `;

        const titleWrap = document.createElement('div');
        titleWrap.style.cssText = `all:unset!important;display:flex!important;align-items:center!important;gap:5px!important;`;

        const titleSpan = document.createElement('span');
        titleSpan.style.cssText = `all:unset!important;font-size:11px!important;font-weight:700!important;color:${t.htxt}!important;`;
        titleSpan.textContent = '📝 Future Me';

        // Nav counter (shown when multiple notes)
        const navCounter = document.createElement('span');
        navCounter.id = 'fmn-counter';
        navCounter.style.cssText = `all:unset!important;font-size:10px!important;color:${t.htxt}!important;opacity:.7!important;margin-left:4px!important;`;

        titleWrap.append(titleSpan, navCounter);

        const btnRow = document.createElement('div');
        btnRow.style.cssText = `all:unset!important;display:flex!important;align-items:center!important;gap:3px!important;`;

        const mkHdrBtn = (txt, title, cb) => {
            const b = document.createElement('button');
            b.style.cssText = `
        all:unset!important;display:flex!important;align-items:center!important;justify-content:center!important;
        width:18px!important;height:18px!important;border-radius:50%!important;
        background:rgba(0,0,0,.13)!important;color:${t.htxt}!important;
        font-size:11px!important;cursor:pointer!important;transition:background .15s!important;
      `;
            b.textContent = txt; b.title = title;
            b.addEventListener('mouseover', () => b.style.setProperty('background', 'rgba(0,0,0,.25)', 'important'));
            b.addEventListener('mouseout', () => b.style.setProperty('background', 'rgba(0,0,0,.13)', 'important'));
            b.addEventListener('click', e => { e.stopPropagation(); cb(); });
            return b;
        };

        const collapseBtn = mkHdrBtn('▲', 'Collapse/Expand', () => toggleCollapse(w, collapseBtn));
        const closeBtn = mkHdrBtn('×', 'Dismiss', () => w.remove());
        btnRow.append(collapseBtn, closeBtn);
        hdr.append(titleWrap, btnRow);

        // Nav arrows (prev / next)
        const navBar = document.createElement('div');
        navBar.id = 'fmn-nav';
        navBar.style.cssText = `
      all:unset!important;display:none!important;align-items:center!important;
      justify-content:space-between!important;padding:3px 9px!important;
      background:rgba(0,0,0,.06)!important;
    `;

        const mkNavBtn = (txt, cb) => {
            const b = document.createElement('button');
            b.style.cssText = `
        all:unset!important;font-size:13px!important;cursor:pointer!important;
        color:${t.htxt}!important;padding:1px 5px!important;border-radius:4px!important;
        background:rgba(0,0,0,.1)!important;
      `;
            b.textContent = txt; b.addEventListener('click', cb); return b;
        };

        const prevBtn = mkNavBtn('←', () => { curIdx = (curIdx - 1 + visibleNotes.length) % visibleNotes.length; refreshBody(); });
        const nextBtn = mkNavBtn('→', () => { curIdx = (curIdx + 1) % visibleNotes.length; refreshBody(); });
        const pageNum = document.createElement('span');
        pageNum.id = 'fmn-page';
        pageNum.style.cssText = `all:unset!important;font-size:11px!important;color:${t.htxt}!important;`;
        navBar.append(prevBtn, pageNum, nextBtn);

        // Body
        const body = document.createElement('div');
        body.id = 'fmn-body';
        body.style.cssText = `
      all:unset!important;display:block!important;padding:9px 11px!important;
      font-size:12.5px!important;line-height:1.55!important;color:${t.txt}!important;
      white-space:pre-wrap!important;word-break:break-word!important;
      overflow-y:auto!important;max-height:180px!important;
    `;

        w.append(hdr, navBar, body);
        makeDraggable(w, hdr);
        return w;
    }

    function refreshBody() {
        const w = document.getElementById(WIDGET_ID); if (!w) return;
        const body = document.getElementById('fmn-body');
        const navBar = document.getElementById('fmn-nav');
        const pageNum = document.getElementById('fmn-page');
        const counter = document.getElementById('fmn-counter');

        const note = visibleNotes[curIdx];
        if (!note) return;

        const t = theme(note.color);
        body.style.setProperty('color', t.txt, 'important');
        body.innerHTML = md(note.text, note.color);

        const multi = visibleNotes.length > 1;
        navBar.style.setProperty('display', multi ? 'flex' : 'none', 'important');
        if (multi) pageNum.textContent = `${curIdx + 1} / ${visibleNotes.length}`;
        counter.textContent = multi ? `(${curIdx + 1}/${visibleNotes.length})` : '';
    }

    function toggleCollapse(w, btn) {
        const body = document.getElementById('fmn-body');
        const navBar = document.getElementById('fmn-nav');
        collapsed = !collapsed;
        body.style.setProperty('display', collapsed ? 'none' : 'block', 'important');
        navBar.style.setProperty('display', collapsed ? 'none' : (visibleNotes.length > 1 ? 'flex' : 'none'), 'important');
        btn.textContent = collapsed ? '▼' : '▲';
        btn.title = collapsed ? 'Expand' : 'Collapse';
    }

    function makeDraggable(el, handle) {
        let sx, sy, sl, st;
        handle.addEventListener('mousedown', e => {
            if (e.target.tagName === 'BUTTON') return;
            e.preventDefault();
            const r = el.getBoundingClientRect();
            sx = e.clientX; sy = e.clientY; sl = r.left; st = r.top;
            el.style.setProperty('right', 'auto', 'important');
            el.style.setProperty('left', sl + 'px', 'important');
            el.style.setProperty('top', st + 'px', 'important');
            const onMove = e => {
                el.style.setProperty('left', Math.max(0, sl + e.clientX - sx) + 'px', 'important');
                el.style.setProperty('top', Math.max(0, st + e.clientY - sy) + 'px', 'important');
            };
            const onUp = () => { document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); };
            document.addEventListener('mousemove', onMove);
            document.addEventListener('mouseup', onUp);
        });
        handle.style.setProperty('cursor', 'grab', 'important');
    }

    // ── Load & render ─────────────────────────────────────────────────────────
    function load() {
        chrome.storage.local.get('fmn_' + hostname, data => {
            const all = data['fmn_' + hostname] || [];
            visibleNotes = filterNotes(all);
            curIdx = 0;
            const existing = document.getElementById(WIDGET_ID);
            if (existing) existing.remove();
            if (visibleNotes.length === 0) return;
            const w = buildWidget(visibleNotes[0]);
            document.body.appendChild(w);
            refreshBody();
        });
    }

    // ── Message listener ──────────────────────────────────────────────────────
    chrome.runtime.onMessage.addListener((msg) => {
        if (msg.hostname !== hostname) return;
        if (msg.type === 'NOTE_CHANGED') {
            visibleNotes = filterNotes(msg.notes || []);
            curIdx = Math.min(curIdx, Math.max(0, visibleNotes.length - 1));
            const w = document.getElementById(WIDGET_ID);
            if (visibleNotes.length === 0) { if (w) w.remove(); return; }
            if (!w) { const nw = buildWidget(visibleNotes[0]); document.body.appendChild(nw); }
            refreshBody();
        }
        if (msg.type === 'TOGGLE_WIDGET') {
            const w = document.getElementById(WIDGET_ID);
            if (w) { w.remove(); } else { load(); }
        }
    });

    // ── Alt+N fallback ────────────────────────────────────────────────────────
    document.addEventListener('keydown', e => {
        if (e.altKey && e.key === 'n') {
            const w = document.getElementById(WIDGET_ID);
            if (w) { w.remove(); } else { load(); }
        }
    });

    load();
})();


//   "icons": {
//     "16": "icons/icon16.png",
//     "48": "icons/icon48.png",
//     "128": "icons/icon128.png"
//   }