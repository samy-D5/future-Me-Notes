# 📝 Future Me Notes

> A Chrome Extension (Manifest V3) that lets you leave persistent, color-coded sticky notes on any website — so your future self always knows what to do next.

---

## ✨ Features

| Feature | Description |
|---|---|
| 📌 **Per-site Notes** | Notes are saved per hostname (e.g. `leetcode.com`, `github.com`) |
| 🗂️ **Multiple Notes per Site** | Add as many notes as you want for a single domain |
| 🎨 **5 Color Themes** | Yellow, Blue, Green, Pink, Purple sticky notes |
| 📌 **Pin Notes** | Pinned notes always appear first in the list and widget |
| ⏰ **Reminder / Expiry Date** | Set a date after which the floating widget hides the note |
| 🔗 **URL-Specific Notes** | Scope a note to a specific URL path, not just the hostname |
| **Markdown Support** | Write notes in Markdown — `**bold**`, `*italic*`, `` `code` ``, `- lists`, `# headers` |
| ↔️ **Note Carousel** | Multiple notes shown in a swipeable widget with `←` `→` navigation |
| 🗂️ **Collapsible Widget** | Click the widget header to collapse it; drag to reposition |
| ⌨️ **Keyboard Shortcut** | `Alt+N` toggles the floating widget open/closed |
| 🔢 **Badge Counter** | Extension icon shows your total saved note count |
| 📤 **Export / Import** | Back up all notes as JSON and restore them anytime |
| 🔍 **Search All Notes** | Full-text search across every site and note from the Options page |

---

## 🚀 Installation (Developer Mode)

> No Chrome Web Store listing yet — load it manually.

1. Clone or download this repository.
2. Open Chrome and go to **`chrome://extensions`**.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked**.
5. Select the **`FutureMeNotes/`** folder.
6. The 📝 icon will appear in your Chrome toolbar.

---

## 📁 Project Structure

```
FutureMeNotes/
├── manifest.json      # MV3 config — permissions, popup, content script, commands
├── background.js      # Service worker — badge counter, keyboard shortcut relay
├── popup.html         # Popup UI — note list, add/edit form
├── popup.js           # Popup logic — CRUD, color picker, pin, reminder
├── content.js         # Page injection — floating sticky widget
├── styles.css         # Widget styles — 5 color themes, animations
├── options.html       # Options page — search, export, import
└── options.js         # Options logic — all-notes dashboard
```

---

## 🧠 How It Works

### Data Model
Notes are stored in `chrome.storage.local` using per-hostname keys:

```
Key:   "fmn_leetcode.com"
Value: [
  {
    "id": "abc123",
    "text": "Revise **DP** problems",
    "color": "yellow",
    "pinned": true,
    "reminder": "2026-03-01",   // widget hides note after this date
    "urlPattern": null,          // null = all pages; "/problems/two-sum" = specific URL
    "createdAt": "...",
    "updatedAt": "..."
  }
]
```

### Note Visibility (Content Script Logic)
1. Load all notes for the current hostname.
2. Filter: keep notes where `urlPattern` matches `location.pathname` (or is `null`).
3. Filter: hide notes where `reminder` date is in the past.
4. Sort: pinned first → most recently updated.
5. Display in carousel widget (top-right corner).

### Messaging Flow
```
popup.js  ──[NOTE_CHANGED]──►  content.js  (live update without page reload)
background.js  ──[TOGGLE_WIDGET]──►  content.js  (Alt+N shortcut)
```

---

## 🎮 Usage Guide

### Adding a Note
1. Visit any website.
2. Click the 📝 toolbar icon.
3. Click **+ Add Note**.
4. Type your note (Markdown supported).
5. Pick a **color**, optionally **pin** it, set a **reminder date**, or scope it to the current URL.
6. Click **💾 Save Note** or press `Ctrl+Enter`.

### Editing / Deleting
- Click ✏️ on a note card to edit it.
- Click 🗑️ to delete (asks for confirmation).
- Click 📌/📍 to toggle pin status.

### Floating Widget
- **Drag** the header to reposition.
- **Click the header** to collapse/expand.
- Use **← →** arrows to navigate multiple notes.
- Click **×** to dismiss until the next page load.
- Press **`Alt+N`** anywhere on the page to toggle the widget.

### Options Page
- Click ⚙️ in the popup, or go to `chrome://extensions` → Details → Extension options.
- **Search** notes across all sites in real time.
- **Export** all notes as a `.json` backup file.
- **Import** a previously exported `.json` file (merges with existing notes).
- **Clear All** to wipe every note (irreversible — export first!).

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Alt+N` | Toggle floating widget on active tab |
| `Ctrl+Enter` (in popup textarea) | Save the note |

> To change `Alt+N`: go to `chrome://extensions/shortcuts`.

---

## 🛡️ Permissions Explained

| Permission | Why it's needed |
|---|---|
| `storage` | Save and load notes via `chrome.storage.local` |
| `activeTab` | Read the current tab's hostname for the popup |
| `scripting` | Inject the floating widget into web pages |
| `tabs` | Send messages to the active tab (live widget updates) |

---

## 🔒 Privacy

- **100% local.** No data is ever sent to any server.
- Notes live entirely in your browser's local storage.
- Nothing is collected, tracked, or transmitted.

---

## 🗺️ Roadmap

- [ ] `chrome.storage.sync` toggle for cross-device sync
- [ ] Note tags / categories
- [ ] Note history / undo delete
- [ ] Dark/light theme for the options page
- [ ] Firefox (Manifest V2) compatibility

---

## 🤝 Contributing

Pull requests are welcome! Please open an issue first to discuss major changes.

---

## 📄 License

MIT — free to use, fork, and modify.
