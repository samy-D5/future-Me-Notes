// ── Badge: count all notes across every hostname ──────────────────────────────
function updateBadge() {
    chrome.storage.local.get(null, (data) => {
        let total = 0;
        for (const key of Object.keys(data)) {
            if (key.startsWith('fmn_') && Array.isArray(data[key])) {
                total += data[key].length;
            }
        }
        const label = total > 0 ? (total > 99 ? '99+' : String(total)) : '';
        chrome.action.setBadgeText({ text: label });
        chrome.action.setBadgeBackgroundColor({ color: '#6366f1' });
    });
}

chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local') updateBadge();
});

chrome.runtime.onStartup.addListener(updateBadge);
chrome.runtime.onInstalled.addListener(updateBadge);

// ── Keyboard shortcut → relay TOGGLE_WIDGET to active tab ─────────────────────
chrome.commands.onCommand.addListener((command) => {
    if (command === 'toggle-widget') {
        chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
            if (tab?.id) {
                chrome.tabs.sendMessage(tab.id, { type: 'TOGGLE_WIDGET' }).catch(() => { });
            }
        });
    }
});
