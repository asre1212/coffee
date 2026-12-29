/* Compiled from src/app.jsx - do not edit directly. Rebuild with build/compile.html */
const {
  useState,
  useEffect,
  useLayoutEffect,
  useRef
} = React;
const ratingText = r => typeof r === "number" ? r.toFixed(2) : "Unrated";
const STORAGE_KEY = "coffee-gazette-data-v3";
const BREW_METHODS = [{
  key: "pourover",
  label: "Pour Over",
  shortLabel: "POUR OVER",
  icon: "▲"
}, {
  key: "espresso",
  label: "Espresso",
  shortLabel: "ESPRESSO",
  icon: "◉"
}, {
  key: "frenchpress",
  label: "French Press",
  shortLabel: "FRENCH PRESS",
  icon: "▤"
}];
const methodLabel = key => (BREW_METHODS.find(m => m.key === key) || BREW_METHODS[0]).label;
const methodShortLabel = key => (BREW_METHODS.find(m => m.key === key) || BREW_METHODS[0]).shortLabel;
const SAMPLE_DATA = {
  pourover: [],
  espresso: [],
  frenchpress: [],
  beans: [],
  notes: ""
};
const randomSuffix = () => Math.random().toString(36).slice(2, 8);
const makeBeanId = () => `bean-${Date.now()}-${randomSuffix()}`;
const makeEntryId = () => `${Date.now()}-${randomSuffix()}`;
const profileFields = [["tastingNotes", "Tasting notes", "Berries, stone fruit, Earl Grey"], ["sensoryProfile", "Cup profile", "Acidity, aroma, body and finish"], ["process", "Process", "Washed, natural…"], ["varieties", "Varieties", "Cultivars or blend"], ["lotNotes", "Lot details", "Farm, harvest or rotating lots"], ["sourceUrl", "Source link", "https://…"]];
const profileFacts = (bean, includeEmpty = false) => Object.fromEntries(profileFields.filter(([key]) => includeEmpty || typeof bean[key] === "string").map(([key]) => [key, typeof bean[key] === "string" ? bean[key] : ""]));
const drinks = {
  cortado: "Cortado",
  americano: "Americano",
  other: "Other / unset"
};
const drinkKey = bean => ["cortado", "americano"].includes(bean.drinkStyle) ? bean.drinkStyle : "other";
const drinkName = bean => bean.timerMethod === "espresso" && drinkKey(bean) !== "other" ? drinks[bean.drinkStyle] : "";
function altitudeLabel(raw) {
  const metres = String(raw || "").replace(/,(?=\d{3}\b)/g, "").trim();
  if (!/^\d+(?:\.\d+)?(?:\s*[-–—]\s*\d+(?:\.\d+)?)?\s*m?$/i.test(metres)) return raw;
  const values = metres.match(/\d+(?:\.\d+)?/g).map(Number);
  const format = scale => values.map(n => Math.round(n * scale).toLocaleString("en-US")).join("–");
  return format(1) + " m (" + format(1 / 0.3048) + " ft)";
}
function BeanProfile({
  bean
}) {
  const rows = [["Origin", bean.countries.join(", ")], ["Altitude", altitudeLabel(bean.altitude)], ["Roast", bean.roast !== "unspecified" && bean.roast], ...profileFields.map(([key, label]) => [label, typeof bean[key] === "string" && bean[key]])].filter(([, value]) => value);
  if (!rows.length) return null;
  return /*#__PURE__*/React.createElement("section", {
    className: "bean-profile",
    "aria-label": "Bean profile"
  }, /*#__PURE__*/React.createElement("h2", null, "Bean profile"), /*#__PURE__*/React.createElement("dl", null, rows.map(([label, value]) => /*#__PURE__*/React.createElement("div", {
    key: label
  }, /*#__PURE__*/React.createElement("dt", null, label), /*#__PURE__*/React.createElement("dd", null, label === "Source link" && /^https?:\/\/[^\s/]+/i.test(value) ? /*#__PURE__*/React.createElement("a", {
    href: value,
    target: "_blank",
    rel: "noopener noreferrer"
  }, "View source \u2197") : value)))));
}

// Match stable IDs only. Never add entries or replace a populated field.
function enrichProfiles(current, incoming) {
  const updated = new Set();
  const matched = new Set();
  const beans = current.beans.map(bean => {
    const matches = incoming.beans.filter(b => b.id === bean.id && b.name === bean.name && b.roaster === bean.roaster);
    if (matches.length !== 1) return bean;
    matched.add(bean.id);
    const source = matches[0],
      patch = {};
    for (const key of ["altitude", ...profileFields.map(([key]) => key)]) {
      if (!bean[key] && typeof source[key] === "string" && source[key].trim()) patch[key] = source[key];
    }
    if (!bean.countries.length && source.countries.length && source.countries.every(c => typeof c === "string" && c.trim())) patch.countries = source.countries;
    if (!Object.keys(patch).length) return bean;
    updated.add(bean.id);
    return {
      ...bean,
      ...patch
    };
  });
  const data = {
    ...current,
    beans
  };
  for (const {
    key
  } of BREW_METHODS) {
    data[key] = current[key].map(entry => {
      if (!matched.has(entry.beanId) || entry.roast !== "unspecified") return entry;
      const source = incoming[key].find(row => row.id === entry.id && row.beanId === entry.beanId);
      if (!source || !["light", "medium", "dark"].includes(source.roast)) return entry;
      updated.add(entry.beanId);
      return {
        ...entry,
        roast: source.roast
      };
    });
  }
  return {
    data,
    count: updated.size
  };
}
const beanFactsFromEntry = entry => ({
  name: entry.name || "",
  roaster: entry.roaster || "",
  countries: Array.isArray(entry.countries) ? entry.countries : [],
  altitude: String(entry.altitude ?? ""),
  ...profileFacts(entry)
});
const withBeanFacts = (entry, beansById) => {
  const record = beansById[entry.beanId];
  const beanFacts = record ? beanFactsFromEntry(record) : {};
  return {
    ...entry,
    ...beanFacts,
    id: entry.id
  };
};
function normalizeData(raw) {
  const base = raw && typeof raw === "object" ? raw : {};
  const beansById = Object.create(null);
  const beans = Array.isArray(base.beans) ? base.beans.map(bean => {
    const id = bean.id || makeBeanId();
    const normalized = {
      ...bean,
      id,
      ...beanFactsFromEntry(bean)
    };
    beansById[id] = normalized;
    return normalized;
  }) : [];
  const normalizeEntry = entry => {
    const beanId = entry.beanId || makeBeanId();
    if (!beansById[beanId]) {
      beansById[beanId] = {
        id: beanId,
        ...beanFactsFromEntry(entry)
      };
      beans.push(beansById[beanId]);
    }
    return {
      ...entry,
      id: entry.id || makeEntryId(),
      beanId,
      rating: typeof entry.rating === "number" ? entry.rating : null,
      roast: entry.roast || "unspecified",
      caffeine: entry.caffeine || "unspecified",
      instructions: entry.instructions || ""
    };
  };
  const normalized = {
    beans,
    notes: typeof base.notes === "string" ? base.notes : ""
  };
  BREW_METHODS.forEach(method => {
    const ids = new Set();
    const entries = Array.isArray(base[method.key]) ? base[method.key] : [];
    normalized[method.key] = entries.map(rawEntry => {
      const entry = normalizeEntry(rawEntry);
      // A duplicate imported ID must never redirect an edit or deletion.
      if (ids.has(String(entry.id))) entry.id = makeEntryId();
      ids.add(String(entry.id));
      return prepareTimer(entry);
    });
  });

  // Equal names can describe different lots. Only explicit bean IDs link recipes.
  return normalized;
}

// ── IndexedDB mirror ────────────────────────────────────────────────────
// localStorage can be evicted by the browser; every save is mirrored to
// IndexedDB (stronger persistence guarantees) and restored from there if
// localStorage comes up empty.
const IDB_NAME = "coffee-gazette";
const IDB_STORE = "kv";
function idbOpen() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("no-idb"));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(IDB_STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function idbSet(key, value) {
  const db = await idbOpen();
  // A queued snapshot may have become stale while this DB was opening.
  try {
    if (JSON.stringify(JournalInbox.readCollection(localStorage)) !== JSON.stringify(value)) {
      db.close();
      return false;
    }
  } catch (error) {
    db.close();
    throw error;
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = tx.onabort = () => {
      db.close();
      reject(tx.error);
    };
    try {
      tx.objectStore(IDB_STORE).put(value, key);
    } catch (e) {
      db.close();
      reject(e);
    }
  });
}
async function idbGet(key) {
  const db = await idbOpen();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readonly");
    try {
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => {
        db.close();
        resolve(req.result);
      };
      req.onerror = () => {
        db.close();
        reject(req.error);
      };
    } catch (error) {
      db.close();
      reject(error);
    }
  });
}

// Consult the IndexedDB mirror once when boot has no readable primary data.
let bootedFromEmptyStorage = false;
// Suspend primary and mirror writes until recovery has been checked;
// an empty startup state must not replace an unreadable recovery copy.
let idbRestorePending = false;
let expectedPrimary = null;
let displayedReceipts = [];
let recoveryReadBlocked = false;
let journalConflicted = false;
function adoptPrimary() {
  const collection = JournalInbox.readCollection(localStorage);
  expectedPrimary = localStorage.getItem(STORAGE_KEY);
  displayedReceipts = collection.receipts;
  return collection;
}
function writeJournal(data, receipts = [], allowRecovery = false, expected = expectedPrimary) {
  if ((recoveryReadBlocked || idbRestorePending) && !allowRecovery) {
    const error = new Error("The recovery copy is not ready. Retry recovery or restore a backup.");
    error.code = "RECOVERY";
    throw error;
  }
  if (journalConflicted || localStorage.getItem(STORAGE_KEY) !== expected) {
    journalConflicted = true;
    const error = new Error("Another tab changed this journal. Reload latest before saving.");
    error.code = "CONFLICT";
    throw error;
  }
  JournalInbox.saveData(localStorage, data, receipts);
  recoveryReadBlocked = false;
  if (allowRecovery) idbRestorePending = false;
  return adoptPrimary();
}
function readMirror(value) {
  const collection = JournalInbox.readCollection({
    getItem: () => JSON.stringify(value)
  });
  if (!Array.isArray(collection.data.beans) && !BREW_METHODS.some(method => Array.isArray(collection.data[method.key]))) throw new Error("Unrecognized recovery journal.");
  if (collection.data.notes !== undefined && typeof collection.data.notes !== "string") throw new Error("Invalid recovery notes.");
  return {
    ...collection,
    data: normalizeData(collection.data)
  };
}
function loadData() {
  let saved = null;
  try {
    expectedPrimary = localStorage.getItem(STORAGE_KEY);
    if (expectedPrimary !== null) saved = JSON.stringify(adoptPrimary().data);
  } catch (e) {}
  bootedFromEmptyStorage = !saved;
  idbRestorePending = bootedFromEmptyStorage;
  try {
    return normalizeData(saved ? JSON.parse(saved) : SAMPLE_DATA);
  } catch (e) {
    return normalizeData(SAMPLE_DATA);
  }
}

// Snapshot each successful primary save and serialize mirror transactions;
// delayed IndexedDB opens must not let an older edit overwrite a newer one.
let mirrorQueue = Promise.resolve();
function mirrorCollection(collection) {
  const next = mirrorQueue.catch(() => {}).then(() => idbSet(STORAGE_KEY, collection));
  mirrorQueue = next;
  return next;
}
function saveData(data, receipts = []) {
  if (idbRestorePending) return {
    ok: true,
    mirror: Promise.resolve()
  };
  let collection;
  try {
    collection = writeJournal(data, receipts);
  } catch (error) {
    return {
      ok: false,
      error
    };
  }
  autoBackup.capture();
  return {
    ok: true,
    mirror: mirrorCollection(collection)
  };
}
const autoBackup = window.AutoBackup.create({
  id: "coffee-gazette",
  name: "Coffee Gazette",
  read: () => {
    const {
      data,
      receipts
    } = JournalInbox.readCollection(localStorage);
    return {
      ...normalizeData(data),
      assistantReceipts: receipts
    };
  },
  validate: raw => {
    if (!raw || typeof raw.notes !== "string" || !Array.isArray(raw.beans) || !BREW_METHODS.every(m => Array.isArray(raw[m.key])) || !Array.isArray(raw.assistantReceipts)) throw new Error("Invalid Coffee Gazette recovery copy.");
    return {
      ...normalizeData(raw),
      assistantReceipts: raw.assistantReceipts.map(JournalInbox.validateReceipt)
    };
  },
  apply: async raw => {
    const data = normalizeData(raw);
    const collection = writeJournal(data, raw.assistantReceipts, true);
    await mirrorCollection(collection).catch(() => {});
    window.dispatchEvent(new CustomEvent('coffee-auto-restored', {
      detail: data
    }));
    return true;
  }
});

// ── Backup recency ──────────────────────────────────────────────────────
const LAST_BACKUP_KEY = "coffee-gazette-last-backup";
const markBackupDone = () => {
  try {
    localStorage.setItem(LAST_BACKUP_KEY, String(Date.now()));
  } catch (e) {}
};
const lastBackupAt = () => {
  try {
    const v = parseInt(localStorage.getItem(LAST_BACKUP_KEY), 10);
    return isNaN(v) ? null : v;
  } catch (e) {
    return null;
  }
};
const ROAST_ORDER = ["light", "medium", "dark", "unspecified"];
const defaultForm = {
  name: "",
  roaster: "",
  roast: "light",
  rating: 4.0,
  caffeine: "caffeine",
  instructions: "",
  countries: [],
  altitude: "",
  beanId: ""
};

// Parse a free-text MASL string ("1750", "1500-1800", "1500m") into a
// numeric value used for sorting. Returns null when no number found.
function parseMASL(str) {
  if (str == null) return null;
  const matches = String(str).replace(/,(?=\d{3}\b)/g, "").split("(")[0].match(/\d+(?:\.\d+)?/g);
  if (!matches || !matches.length) return null;
  const nums = matches.map(Number).filter(n => !isNaN(n));
  return nums.length ? Math.max(...nums) : null;
}
const formatDate = () => new Date().toLocaleDateString("en-US", {
  weekday: "short",
  year: "numeric",
  month: "short",
  day: "numeric"
}).toUpperCase();

// Coffee bean SVG — supports partial fill for decimals
function BeanIcon({
  filled = true,
  partial = 0,
  size = 16
}) {
  const uid = React.useId ? React.useId() : Math.random().toString(36).slice(2);
  const clipId = `bc-${uid}`;
  const fillWidth = filled ? 24 : partial * 24;
  return /*#__PURE__*/React.createElement("svg", {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    xmlns: "http://www.w3.org/2000/svg",
    style: {
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement("defs", null, /*#__PURE__*/React.createElement("clipPath", {
    id: clipId
  }, /*#__PURE__*/React.createElement("rect", {
    x: "0",
    y: "0",
    width: fillWidth,
    height: "24"
  }))), /*#__PURE__*/React.createElement("ellipse", {
    cx: "12",
    cy: "12",
    rx: "7",
    ry: "10",
    stroke: "#8B5E3C",
    strokeWidth: "1.5",
    fill: "#F9F9F7",
    transform: "rotate(-20 12 12)"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M9 6 Q14 12 9 18",
    stroke: "#8B5E3C",
    strokeWidth: "1.5",
    fill: "none",
    strokeLinecap: "round"
  }), /*#__PURE__*/React.createElement("g", {
    clipPath: `url(#${clipId})`
  }, /*#__PURE__*/React.createElement("ellipse", {
    cx: "12",
    cy: "12",
    rx: "7",
    ry: "10",
    fill: "#8B5E3C",
    transform: "rotate(-20 12 12)"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M9 6 Q14 12 9 18",
    stroke: "#F9F9F7",
    strokeWidth: "1.5",
    fill: "none",
    strokeLinecap: "round"
  })));
}
function BeanRating({
  rating,
  size = 16
}) {
  const beans = [];
  for (let i = 1; i <= 5; i++) {
    if (i <= Math.floor(rating)) {
      beans.push(/*#__PURE__*/React.createElement(BeanIcon, {
        key: i,
        filled: true,
        size: size
      }));
    } else if (i === Math.ceil(rating) && rating % 1 > 0) {
      beans.push(/*#__PURE__*/React.createElement(BeanIcon, {
        key: i,
        filled: false,
        partial: rating % 1,
        size: size
      }));
    } else {
      beans.push(/*#__PURE__*/React.createElement(BeanIcon, {
        key: i,
        filled: false,
        partial: 0,
        size: size
      }));
    }
  }
  return /*#__PURE__*/React.createElement("div", {
    className: "bean-icons-row"
  }, beans);
}
const COFFEE_COUNTRIES = ["Bolivia", "Brazil", "Burundi", "China", "Colombia", "Congo", "Costa Rica", "Cuba", "Ecuador", "El Salvador", "Ethiopia", "Guatemala", "Haiti", "Honduras", "India", "Indonesia", "Jamaica", "Kenya", "Laos", "Madagascar", "Malawi", "Mexico", "Myanmar", "Nicaragua", "Panama", "Papua New Guinea", "Peru", "Philippines", "Rwanda", "Tanzania", "Thailand", "Timor-Leste", "Uganda", "Venezuela", "Vietnam", "Yemen", "Zambia", "Zimbabwe"];
function CountrySelector({
  selected,
  onChange
}) {
  const [query, setQuery] = useState("");
  const filtered = query.trim() ? COFFEE_COUNTRIES.filter(c => c.toLowerCase().includes(query.toLowerCase()) && !selected.includes(c)) : COFFEE_COUNTRIES.filter(c => !selected.includes(c));
  const showAddCustom = query.trim() && !COFFEE_COUNTRIES.some(c => c.toLowerCase() === query.toLowerCase()) && !selected.some(c => c.toLowerCase() === query.toLowerCase());
  const toggle = country => {
    if (selected.includes(country)) {
      onChange(selected.filter(c => c !== country));
    } else {
      onChange([...selected, country]);
      setQuery("");
    }
  };
  const addCustom = () => {
    const val = query.trim();
    if (val && !selected.includes(val)) {
      onChange([...selected, val]);
    }
    setQuery("");
  };
  return /*#__PURE__*/React.createElement("div", null, selected.length > 0 && /*#__PURE__*/React.createElement("div", {
    className: "country-selected-chips"
  }, selected.map(c => /*#__PURE__*/React.createElement("span", {
    key: c,
    className: "country-chip"
  }, c, /*#__PURE__*/React.createElement("button", {
    className: "country-chip-remove",
    "aria-label": `Remove ${c}`,
    onClick: () => toggle(c)
  }, "\u2715")))), /*#__PURE__*/React.createElement("input", {
    className: "country-search",
    placeholder: "Search or type a country\u2026",
    value: query,
    onChange: e => setQuery(e.target.value)
  }), /*#__PURE__*/React.createElement("div", {
    className: "country-list"
  }, filtered.slice(0, 40).map(c => /*#__PURE__*/React.createElement("button", {
    type: "button",
    key: c,
    className: `country-list-item${selected.includes(c) ? " selected" : ""}`,
    onClick: () => toggle(c)
  }, c)), showAddCustom && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "country-list-item add-custom",
    onClick: addCustom
  }, "+ Add \"", query.trim(), "\""), filtered.length === 0 && !showAddCustom && /*#__PURE__*/React.createElement("div", {
    className: "country-list-item",
    style: {
      color: "#A3A3A3",
      fontStyle: "italic",
      cursor: "default"
    }
  }, "No matches")));
}

// ── Export: download all data as a .json file ──────────────────────────
function exportData(data, receipts = JournalInbox.readCollection(localStorage).receipts) {
  const payload = {
    _app: "coffee-gazette",
    _version: 3,
    _exported: new Date().toISOString(),
    ...normalizeData(data),
    assistantReceipts: receipts
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json"
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `coffee-gazette-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  markBackupDone();
}

// ── Lazy-load the XLSX library (~900 KB) only when an export is requested
let xlsxPromise = null;
function loadXLSX() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  if (!xlsxPromise) {
    xlsxPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "vendor/xlsx.full.min.js";
      s.onload = () => resolve(window.XLSX);
      s.onerror = () => {
        xlsxPromise = null;
        reject(new Error("xlsx-load-failed"));
      };
      document.head.appendChild(s);
    });
  }
  return xlsxPromise;
}

// ── Export to Excel (.xlsx) ─────────────────────────────────────────────
async function exportToExcel(data) {
  const XLSX = await loadXLSX();
  const normalized = normalizeData(data);
  const beansById = Object.fromEntries((normalized.beans || []).map(bean => [bean.id, bean]));
  const toRows = (entries, method) => entries.map(entry => {
    const b = withBeanFacts(entry, beansById);
    const {
      plan
    } = timerFor(b);
    return {
      "Method": method,
      "Bean Name": b.name,
      "Roaster": b.roaster || "",
      "Roast Level": b.roast ? b.roast.charAt(0).toUpperCase() + b.roast.slice(1) : "",
      "Caffeine": b.caffeine === "unspecified" ? "" : b.caffeine === "decaf" ? "Decaf" : "Caffeinated",
      "Origin": (b.countries || []).join(", "),
      "Altitude (MASL)": b.altitude || "",
      "Rating": b.rating,
      "Instructions": recipeText(b),
      "Water (g)": plan?.water ?? "",
      "Pour by (s)": plan?.pour ?? "",
      "Drain by (s)": plan?.drain ?? "",
      "Espresso drink": method === "Espresso" ? drinks[b.drinkStyle] || "" : "",
      ...Object.fromEntries(profileFields.map(([key, label]) => [label, b[key] || ""]))
    };
  });
  const allRows = BREW_METHODS.flatMap(method => toRows(normalized[method.key], method.label));
  const COLS = [10, 22, 20, 12, 13, 30, 16, 8, 40, 13, 14, 15, 18, 34, 34, 20, 20, 30, 42];
  const wb = XLSX.utils.book_new();

  // Sheet 1 — All beans
  const wsAll = XLSX.utils.json_to_sheet(allRows);
  wsAll["!cols"] = COLS.map(w => ({
    wch: w
  }));
  XLSX.utils.book_append_sheet(wb, wsAll, "All Beans");
  BREW_METHODS.forEach(method => {
    const ws = XLSX.utils.json_to_sheet(toRows(normalized[method.key], method.label));
    ws["!cols"] = COLS.map(w => ({
      wch: w
    }));
    XLSX.utils.book_append_sheet(wb, ws, method.label);
  });
  const date = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `coffee-gazette-${date}.xlsx`);
  markBackupDone();
}

// ── Import: read a .json file and restore data ──────────────────────────
function importData(file, onSuccess, onError) {
  const reader = new FileReader();
  reader.onload = e => {
    let next, receipts;
    try {
      const parsed = JSON.parse(e.target.result);
      // Accept both raw shape and exported shape with _meta keys.
      // An empty backup (fresh install) is still a valid backup.
      const looksLikeBackup = parsed && typeof parsed === "object" && (parsed._app === "coffee-gazette" || Array.isArray(parsed.beans) || BREW_METHODS.some(method => Array.isArray(parsed[method.key])));
      if (!looksLikeBackup) {
        onError("This doesn't look like a Coffee Gazette backup file.");
        return;
      }
      next = normalizeData(parsed);
      receipts = parsed.assistantReceipts || [];
    } catch {
      onError("Could not read file. Make sure it's a Coffee Gazette backup.");
      return;
    }
    try {
      onSuccess(next, receipts);
    } catch (error) {
      onError(error?.code === "CONFLICT" || error?.code === "RECOVERY" ? error.message : "Could not save imported backup. Keep this backup file and retry.");
    }
  };
  reader.readAsText(file);
}

// Flatten every entry across all methods, with bean facts + method label
function collectAllBeans(data, beansById) {
  return BREW_METHODS.flatMap(method => (data[method.key] || []).map(entry => ({
    ...withBeanFacts(entry, beansById),
    method: method.label,
    timerMethod: method.key
  })));
}

// Shared row card for the Origin and Altitude roll-up views
function AllBeansCard({
  bean,
  extraTags,
  right
}) {
  return /*#__PURE__*/React.createElement("div", {
    className: "origin-bean-card"
  }, /*#__PURE__*/React.createElement("div", {
    className: "origin-bean-left"
  }, /*#__PURE__*/React.createElement("div", {
    className: "origin-bean-name"
  }, bean.name), bean.roaster ? /*#__PURE__*/React.createElement("div", {
    className: "origin-bean-roaster"
  }, bean.roaster) : null, /*#__PURE__*/React.createElement("div", {
    className: "origin-bean-tags"
  }, /*#__PURE__*/React.createElement("span", {
    className: "origin-method-badge"
  }, drinkName(bean) || bean.method), /*#__PURE__*/React.createElement("span", {
    className: "origin-method-badge"
  }, bean.roast), extraTags)), /*#__PURE__*/React.createElement("div", {
    className: "origin-bean-right"
  }, right, /*#__PURE__*/React.createElement(TimerShortcut, {
    bean: bean
  })));
}
function AssistantEntries({
  inbox
}) {
  const ref = useRef(null);
  useEffect(() => inbox ? inbox.mount(ref.current) : undefined, [inbox]);
  return /*#__PURE__*/React.createElement("div", {
    ref: ref
  });
}

// Derived at read time only. Unknown text always remains available verbatim.
function brewClock(seconds) {
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}
function brewSeconds(value) {
  const text = value.trim();
  const clock = /^(\d{1,2}):([0-5]\d)$/.exec(text);
  const units = /^(?:(\d{1,2})\s*m(?:in(?:ute)?s?)?)?\s*(?:(\d{1,4})\s*s(?:ec(?:ond)?s?)?)?$/i.exec(text);
  if (units?.[1] && Number(units[2]) >= 60) return null;
  const parts = clock || units;
  if (!parts) return null;
  const total = Number(parts[1] || 0) * 60 + Number(parts[2] || 0);
  return total > 0 && total <= 5999 ? total : null;
}
function brewPlan(grams, pour, drain) {
  const water = Number(grams);
  if (!/^\d{1,4}(?:\.\d{1,2})?$/.test(grams) || !(water > 0)) return null;
  const end = brewSeconds(drain),
    target = brewSeconds(pour);
  return target && end > target ? {
    water,
    pour: target,
    drain: end
  } : null;
}

// Only "to"/"total" and "add" disambiguate later pours. All pour
// deadlines are absolute. A rest needs an explicit duration or endpoint.
function pourSchedule(events) {
  const steps = [];
  let at = 0,
    grams = 0;
  for (const [kind, amount, time] of events) {
    const seconds = brewSeconds(time);
    if (!seconds) return null;
    const until = kind === "for" ? at + seconds : seconds;
    if (until <= at) return null;
    if (amount !== null) {
      if (kind === "first" && steps.length) return null;
      const target = Math.round(((kind === "add" ? grams : 0) + Number(amount)) * 100) / 100;
      if (!(target > grams && target < 10000)) return null;
      grams = target;
      steps.push({
        start: at,
        end: until,
        water: grams
      });
    }
    at = until;
  }
  return steps.length && steps[steps.length - 1].end === at ? steps : null;
}
function readRecipe(raw = "") {
  const text = String(raw || "").toLowerCase().replace(/\s+(?:and\s+)?(?=(?:drain|drawdown|finish|complete|total time)\b)/g, ";").replace(/(\d)\s*min(?:ute)?s?,\s*(?=\d+\s*s)/g, "$1 min ");
  const lines = text.split(/[,;|\n!]|[.](?!\d)/).map(s => s.trim()).filter(Boolean);
  const found = {
    grind: [],
    dose: [],
    temp: [],
    pour: [],
    drain: [],
    weights: [],
    deadlines: []
  };
  const events = [];
  // Keep the single-target parser conservative for unsupported stage syntax.
  let uncertain = /\b(?:not|never|don.t|after|additional|later|more|minus)\b/.test(text);
  for (const part of lines) {
    const line = part.replace(/^then\s+/, "");
    let m;
    if (m = /^grind(?:er)?(?: setting)?\s*[:=]?\s*(\d{1,3}(?:\.\d{1,3})?(?: clicks?)?|(?:medium[- ])?(?:fine|coarse)|medium)$/.exec(line)) found.grind.push(m[1]);else if (m = /^(?:(?:dose|coffee)\s*[:=]?\s*)?(\d{1,3}(?:\.\d+)?)\s*g(?:rams?)?(?: (?:coffee|dose|beans))?$/.exec(line)) found.dose.push(m[1]);else if (m = /^(?:water\s*[:=]?\s*)?(\d{2,3}(?:\.\d+)?)\s*°?\s*([fc])(?: water)?$/.exec(line)) found.temp.push(m[1] + "°" + m[2].toUpperCase());else if ((m = /^(?:(pour(?: water)?(?: to)?|water|total water)\s*[:=]?\s*)?(\d{1,4}(?:\.\d{1,2})?)\s*g(?:rams?)?(?:\s+(water|total))?\s+(?:by|at|in)\s+(.+)$/.exec(line)) && (m[1] || m[3])) {
      found.pour.push([m[2], m[4]]);
      const total = m[1]?.endsWith(" to") || m[1] === "total water" || m[3] === "total";
      events.push([total && /\sby\s/.test(line) ? "total" : "first", m[2], m[4]]);
    } else if (m = /^add\s+(\d{1,4}(?:\.\d{1,2})?)\s*g(?:rams?)?(?: water)?\s+by\s+(.+)$/.exec(line)) {
      events.push(["add", m[1], m[2]]);
    } else if (m = /^(?:wait|rest|bloom|hold|pause)\s+(until|for)\s+(.+)$/.exec(line)) {
      events.push([m[1], null, m[2]]);
    } else if (m = /^(?:(?:total )?water\s*[:=]?\s*(\d{1,4}(?:\.\d{1,2})?)\s*g(?:rams?)?|(\d{1,4}(?:\.\d{1,2})?)\s*g(?:rams?)?\s+(?:total )?water)$/.exec(line)) {
      found.weights.push(m[1] || m[2]);
    } else if (m = /^(?:pour by|pour time|finish pouring by)\s*[:=]?\s*(.+)$/.exec(line)) {
      found.deadlines.push(m[1]);
    } else if (m = /^(?:drain(?:age| down)?|drawdown|finish|complete|total(?: brew)? time)\s*(?:by|at|[:=])?\s*(.+)$/.exec(line)) {
      found.drain.push(m[1]);
    } else if (/\d\s*(?:g\b|grams?|ml|:|s\b|sec|min|m\b)|\b(?:pour|bloom|wait|pause|rest|hold|add|another|drain|drawdown|plus|instead|skip|or|subtract|extra)\b|\+/.test(line)) uncertain = true;
  }
  const one = items => items.length === 1 ? items[0] : null;
  if (found.weights.length || found.deadlines.length) {
    if (events.length || found.weights.length > 1 || found.deadlines.length > 1) uncertain = true;else found.pour.push([one(found.weights), one(found.deadlines) || ""]);
  }
  const staged = events.length > 1 || events.some(([kind]) => kind === "add");
  const steps = staged && pourSchedule(events);
  if (staged && !steps) uncertain = true;
  const last = steps && steps[steps.length - 1];
  const pour = last ? [String(last.water), last.end + "s"] : one(found.pour);
  const end = one(found.drain);
  const dose = one(found.dose);
  // A lone weight is a dose only in the grind / dose / temperature convention.
  const doseIndex = lines.findIndex(s => /^\d+(?:\.\d+)?\s*g(?:rams?)?$/.test(s));
  const bare = doseIndex >= 0;
  if (bare && (!/^grind/.test(lines[doseIndex - 1]) || !one(found.temp) || !one(found.grind) || !pour || Number(dose) <= 0 || Number(dose) >= Number(pour[0]) || Number(dose) > 60)) uncertain = true;
  const plan = !uncertain && found.dose.length <= 1 && pour?.[0] && end ? brewPlan(...pour, end) : null;
  if (plan && steps) plan.steps = steps;
  const result = {
    grind: one(found.grind),
    temp: one(found.temp),
    dose: bare && !plan ? null : dose,
    plan
  };
  if (!plan && !uncertain) {
    const water = Number(pour?.[0]);
    const target = pour && brewSeconds(pour[1]);
    const drain = end && brewSeconds(end);
    result.partial = {
      water: water > 0 ? water : null,
      pour: target,
      drain: drain > (target || 0) ? drain : null
    };
  }
  return result;
}

// Share the visible clock’s whole seconds. Never accumulate rounded ticks.
function waterProgress(plan, ms) {
  const t = Math.max(0, Math.floor(ms / 1000));
  let from = 0;
  for (const step of plan.steps || [{
    start: 0,
    end: plan.pour,
    water: plan.water
  }]) {
    if (t < step.start) return {
      grams: from,
      wait: step.start
    };
    if (t < step.end) {
      const fraction = (t - step.start) / (step.end - step.start);
      const grams = Math.round(from + fraction * (step.water - from));
      return {
        grams: Math.max(from, Math.min(step.water, grams))
      };
    }
    from = step.water;
  }
  return {
    grams: plan.water
  };
}

// Use a single absolute timeline. Background tabs can skip arbitrary ticks.
function brewPhase(plan, ms) {
  const elapsed = Math.max(0, Math.floor(ms / 1000));
  if (ms < 0) return {
    stage: "Get ready",
    left: Math.ceil(-ms / 1000),
    elapsed
  };
  const {
    wait
  } = waterProgress(plan, ms);
  if (wait) return {
    stage: "Hold",
    left: wait - elapsed,
    elapsed
  };
  if (elapsed < plan.pour) return {
    stage: "Pour",
    left: plan.pour - elapsed,
    elapsed
  };
  if (elapsed < plan.drain) return {
    stage: "Done pouring",
    left: plan.drain - elapsed,
    elapsed
  };
  return {
    stage: "Brew complete",
    left: 0,
    elapsed: plan.drain
  };
}

// Each entry owns its own plan, even when several methods share a bean.
// A compact change detector keeps deleted tasting notes out of timer metadata.
function timerSource(entry) {
  const text = recipeText(entry).trim().replace(/\r\n?/g, "\n");
  let a = 2166136261,
    b = 5381;
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 16777619);
    b = Math.imul(b, 33) ^ text.charCodeAt(i);
  }
  return [text.length, a >>> 0, b >>> 0].join("-");
}
function validatedPlan(value) {
  if (!value || typeof value.water !== "number" || !Number.isInteger(value.pour) || !Number.isInteger(value.drain)) return null;
  return brewPlan(String(value.water), value.pour + "s", value.drain + "s");
}
function prepareTimer(entry) {
  const previous = entry.brewTimer;
  if (previous && previous.version !== 1) return entry;
  const automatic = readRecipe(recipeText(entry)).plan;
  if (!automatic && !previous?.automatic) return entry;
  const timer = {
    ...previous,
    version: 1
  };
  // Stages are derived from instructions, never serialized into version 1.
  if (automatic) timer.automatic = {
    water: automatic.water,
    pour: automatic.pour,
    drain: automatic.drain,
    source: timerSource(entry)
  };else delete timer.automatic;
  return {
    ...entry,
    brewTimer: timer
  };
}
function timerFor(entry) {
  const saved = entry.brewTimer?.version === 1 ? entry.brewTimer : {};
  const source = timerSource(entry);
  const manual = validatedPlan(saved.manual);
  const parsed = readRecipe(recipeText(entry)).plan;
  if (manual && saved.manual.source === source) {
    if (parsed?.steps && manual.water === parsed.water && manual.pour === parsed.pour) manual.steps = parsed.steps;
    return {
      plan: manual,
      manual: true
    };
  }
  const automatic = saved.automatic?.source === source && validatedPlan(saved.automatic);
  // Never resurrect a stale single-pour interpretation of ambiguous text.
  const matches = automatic && parsed && automatic.water === parsed.water && automatic.pour === parsed.pour && automatic.drain === parsed.drain;
  return {
    plan: matches && !parsed.steps ? automatic : parsed,
    previous: manual
  };
}
const SaveTimer = React.createContext(null);
function BrewTimer({
  bean,
  initial,
  editing,
  close
}) {
  const saveTimer = React.useContext(SaveTimer);
  const [saving, setSaving] = useState(false);
  const {
    plan: current,
    previous
  } = React.useMemo(() => timerFor(bean), [bean]);
  const [draft, setDraft] = useState(() => current || readRecipe(recipeText(bean)).partial || {});
  const [revision, setRevision] = useState(0);
  const dialog = useRef(null);
  const [plan, setPlan] = useState(initial);
  // Use the monotonic clock between visibility events. Some mobile
  // browsers suspend it during sleep, so reconcile on return.
  const [clock] = useState(() => {
    const epoch = Date.now() - performance.now();
    let sleep = 0;
    return (wake = false) => {
      const stamp = epoch + performance.now();
      if (wake) sleep = Math.max(sleep, Date.now() - stamp);
      return Math.floor(stamp + sleep);
    };
  });
  const [origin, setOrigin] = useState(() => clock() + 2000);
  const [now, setNow] = useState(() => clock());
  const [paused, setPaused] = useState(null);
  const [error, setError] = useState("");
  const elapsedMs = (paused ?? now) - origin;
  const phase = plan && brewPhase(plan, elapsedMs);
  const water = plan && waterProgress(plan, elapsedMs).grams;
  const done = phase?.stage === "Brew complete";
  const draining = phase?.stage === "Done pouring";
  useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  useEffect(() => {
    if (!plan || paused !== null || done) return;
    const tick = event => setNow(clock(Boolean(event)));
    const id = setInterval(tick, 125);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("pageshow", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("pageshow", tick);
    };
  }, [plan, paused, done]);
  useEffect(() => {
    if ((draining || done) && document.visibilityState === "visible") {
      try {
        navigator.vibrate?.(done ? [100, 80, 100] : 120);
      } catch {/* Visual cues remain available. */}
    }
  }, [draining, done]);
  const restart = () => {
    const stamp = clock();
    setNow(stamp);
    setOrigin(stamp + 2000);
    setPaused(null);
    dialog.current.focus();
  };
  const toggle = () => {
    const stamp = clock();
    if (paused === null) setPaused(stamp);else {
      setOrigin(origin + stamp - paused);
      setNow(stamp);
      setPaused(null);
    }
  };
  const submit = async event => {
    if (saving) {
      event.preventDefault();
      return;
    }
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const next = brewPlan(fields.get("grams").trim(), fields.get("pour"), fields.get("drain"));
    if (!next) return setError("Enter positive grams and valid times. Drain must finish after pouring. Use m:ss or seconds such as 100s.");
    const saveOnly = event.nativeEvent.submitter?.value === "save";
    setSaving(true);
    try {
      await saveTimer(bean, next, () => !!dialog.current?.open);
      if (!dialog.current?.open) return;
      if (saveOnly) return close();
      const stages = readRecipe(recipeText(bean)).plan;
      const keep = stages?.steps && stages.water === next.water && stages.pour === next.pour;
      setPlan(keep ? {
        ...next,
        steps: stages.steps
      } : next);
      restart();
    } catch (problem) {
      setError(problem.message);
    } finally {
      setSaving(false);
    }
  };
  return /*#__PURE__*/React.createElement("dialog", {
    className: "brew-modal",
    ref: dialog,
    "aria-label": "Brew timer",
    onCancel: close
  }, !plan ? /*#__PURE__*/React.createElement("form", {
    className: "plan",
    onSubmit: submit
  }, /*#__PURE__*/React.createElement("h2", null, editing ? "Edit timer plan" : "Set brew timer"), /*#__PURE__*/React.createElement("p", null, "For ", bean.name, ". Both times count from brew start."), current?.steps && /*#__PURE__*/React.createElement("p", null, "Changing water or pour time replaces the stages with one steady pour."), previous && /*#__PURE__*/React.createElement("button", {
    type: "button",
    disabled: saving,
    onClick: () => {
      setDraft(previous);
      setRevision(n => n + 1);
      setError("");
    }
  }, "Use previous plan \xB7 ", previous.water, " g \xB7 ", brewClock(previous.pour), " / ", brewClock(previous.drain)), /*#__PURE__*/React.createElement("fieldset", {
    key: revision,
    disabled: saving
  }, /*#__PURE__*/React.createElement("label", null, "Total water (g)", /*#__PURE__*/React.createElement("input", {
    name: "grams",
    required: true,
    inputMode: "decimal",
    defaultValue: draft.water ?? ""
  })), /*#__PURE__*/React.createElement("label", null, "Finish pouring (m:ss)", /*#__PURE__*/React.createElement("input", {
    name: "pour",
    required: true,
    placeholder: "m:ss",
    defaultValue: draft.pour ? brewClock(draft.pour) : ""
  })), /*#__PURE__*/React.createElement("label", null, "Finish draining (m:ss)", /*#__PURE__*/React.createElement("input", {
    name: "drain",
    required: true,
    placeholder: "m:ss",
    defaultValue: draft.drain ? brewClock(draft.drain) : ""
  }))), error && /*#__PURE__*/React.createElement("p", {
    role: "alert"
  }, error), /*#__PURE__*/React.createElement("div", {
    className: "brew-buttons"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    disabled: saving,
    onClick: close
  }, "Cancel"), editing && /*#__PURE__*/React.createElement("button", {
    type: "submit",
    value: "save",
    disabled: saving
  }, "Save"), /*#__PURE__*/React.createElement("button", {
    className: "primary",
    disabled: saving,
    value: "start"
  }, saving ? "Saving…" : "Save & start"))) : /*#__PURE__*/React.createElement("div", {
    className: "running"
  }, /*#__PURE__*/React.createElement("section", {
    className: "clock-face" + (draining ? " draining" : "")
  }, /*#__PURE__*/React.createElement("p", {
    className: "eyebrow"
  }, "Coffee Gazette \xA0 / \xA0 Brew timer"), /*#__PURE__*/React.createElement("h2", {
    role: "status"
  }, paused !== null ? "Paused · " : "", phase.stage), /*#__PURE__*/React.createElement("strong", {
    role: "timer"
  }, phase.stage === "Get ready" ? phase.left : brewClock(done ? plan.drain : phase.left)), /*#__PURE__*/React.createElement("p", null, done ? "Total brew time" : draining ? "Drain time left" : phase.stage === "Hold" ? "Until next pour" : phase.stage === "Pour" ? "Pour time left" : "Seconds to start"), /*#__PURE__*/React.createElement("progress", {
    "aria-label": "Brew elapsed",
    value: phase.elapsed,
    max: plan.drain
  })), /*#__PURE__*/React.createElement("section", {
    className: "timer-controls"
  }, /*#__PURE__*/React.createElement("p", {
    className: "eyebrow"
  }, "Water target now"), /*#__PURE__*/React.createElement("h3", null, water, " g"), /*#__PURE__*/React.createElement("div", {
    className: "water-goal"
  }, /*#__PURE__*/React.createElement("b", null, plan.water, " g"), " by ", /*#__PURE__*/React.createElement("b", null, brewClock(plan.pour)), " \xB7 Drain by ", /*#__PURE__*/React.createElement("b", null, brewClock(plan.drain))), /*#__PURE__*/React.createElement("p", null, "Elapsed \xA0 ", brewClock(phase.elapsed)), /*#__PURE__*/React.createElement("div", {
    className: "brew-buttons"
  }, !done && /*#__PURE__*/React.createElement("button", {
    className: "primary",
    onClick: toggle
  }, paused === null ? "Pause" : "Resume"), /*#__PURE__*/React.createElement("button", {
    onClick: restart
  }, "Restart"), /*#__PURE__*/React.createElement("button", {
    onClick: close
  }, done ? "Close" : "Cancel")))));
}
function TimerPreview({
  entry
}) {
  const {
    plan,
    previous,
    manual
  } = timerFor(entry);
  if (previous) return /*#__PURE__*/React.createElement("p", {
    className: "timer-preview"
  }, "Instructions changed. ", plan ? "The new times will be used." : "Review the timer before brewing.", " Your previous manual plan is available in Edit timer plan.");
  if (manual) return /*#__PURE__*/React.createElement("p", {
    className: "timer-preview"
  }, "Saved timer \xB7 ", plan.water, " g by ", brewClock(plan.pour), " \xB7 Drain by ", brewClock(plan.drain));
  return /*#__PURE__*/React.createElement("p", {
    className: "timer-preview",
    "aria-live": "polite"
  }, plan ? "Timer ready · " + plan.water + " g by " + brewClock(plan.pour) + " · Drain by " + brewClock(plan.drain) : "For an automatic timer, try “300 g water by 2:00, drain at 3:00”. You can also set times manually.");
}

// Some imported backups use an alternate heading. Read only one
// unambiguous text field. Never rewrite an entry or parse notebook notes.
function recipeText(bean) {
  if (typeof bean.instructions === "string" && bean.instructions.trim()) return bean.instructions;
  const alternatives = [bean.brewInstructions, bean.brew_instructions, bean.Instructions].filter(value => typeof value === "string" && value.trim());
  return new Set(alternatives).size === 1 ? alternatives[0] : "";
}
const supportsTimer = method => method === "pourover";
function TimerShortcut({
  bean
}) {
  const [timer, setTimer] = useState(null);
  if (!supportsTimer(bean.timerMethod)) return null;
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "timer-shortcut",
    "aria-label": "Timer for " + bean.name,
    onClick: () => setTimer({
      plan: timerFor(bean).plan
    })
  }, "Timer"), timer && /*#__PURE__*/React.createElement(BrewTimer, {
    bean: bean,
    editing: timer.editing,
    initial: timer.plan,
    close: () => setTimer(null)
  }));
}
function RecipeSheet({
  bean,
  method,
  entries,
  select,
  back,
  edit,
  remove,
  confirmDelete
}) {
  const [large, setLarge] = useState(false);
  const [timer, setTimer] = useState(null);
  const instructions = recipeText(bean);
  const {
    grind,
    dose,
    temp,
    plan: recipePlan
  } = readRecipe(instructions);
  const canTime = supportsTimer(bean.timerMethod);
  const {
    plan,
    previous
  } = canTime ? timerFor(bean) : {
    plan: recipePlan
  };
  const title = useRef(null);
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    title.current.focus({
      preventScroll: true
    });
    title.current.closest(".recipe-top").scrollTop = 0;
    title.current.closest(".recipe-content").scrollTop = 0;
    title.current.closest(".recipe-content").querySelector(".recipe-bottom").scrollTop = 0;
  }, [bean.id]);
  return /*#__PURE__*/React.createElement("div", {
    className: "detail-layout"
  }, /*#__PURE__*/React.createElement("nav", {
    className: "recipe-index",
    "aria-label": "Coffee list"
  }, /*#__PURE__*/React.createElement("h2", null, method), entries.map(entry => /*#__PURE__*/React.createElement("button", {
    key: entry.id,
    "aria-current": entry.id === bean.id,
    onClick: () => select(entry.id)
  }, /*#__PURE__*/React.createElement("b", null, entry.name), /*#__PURE__*/React.createElement("span", null, ratingText(entry.rating)), /*#__PURE__*/React.createElement("small", null, [drinkName(entry), entry.roaster].filter(Boolean).join(" · "))))), /*#__PURE__*/React.createElement("article", {
    className: "recipe-content"
  }, /*#__PURE__*/React.createElement("section", {
    className: "recipe-top"
  }, /*#__PURE__*/React.createElement("div", {
    className: "recipe-nav"
  }, /*#__PURE__*/React.createElement("button", {
    onClick: back
  }, "\u2190 Back to ", method), /*#__PURE__*/React.createElement("button", {
    "aria-label": "Larger recipe text",
    "aria-pressed": large,
    onClick: () => setLarge(!large)
  }, "Aa"), /*#__PURE__*/React.createElement("button", {
    "aria-label": "Edit Entry",
    onClick: edit
  }, "Edit")), canTime && /*#__PURE__*/React.createElement("div", {
    className: "timer-launch"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "primary",
    onClick: () => setTimer({
      plan
    })
  }, "Start timer")), /*#__PURE__*/React.createElement("div", {
    className: "recipe-heading"
  }, /*#__PURE__*/React.createElement("h1", {
    ref: title,
    tabIndex: -1
  }, bean.name), /*#__PURE__*/React.createElement("b", null, ratingText(bean.rating), bean.rating != null && " / 5")), /*#__PURE__*/React.createElement("p", null, [drinkName(bean), bean.roaster, ...(bean.countries || []), bean.roast !== "unspecified" && bean.roast + " roast"].filter(Boolean).join(" · ")), /*#__PURE__*/React.createElement("div", {
    className: "recipe-facts"
  }, grind && /*#__PURE__*/React.createElement("div", {
    className: "grind"
  }, /*#__PURE__*/React.createElement("div", {
    className: "eyebrow"
  }, "Grind setting"), /*#__PURE__*/React.createElement("strong", null, grind)), /*#__PURE__*/React.createElement("div", {
    className: "metrics"
  }, dose && /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", {
    className: "eyebrow"
  }, "Coffee"), dose, " g"), plan && /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", {
    className: "eyebrow"
  }, "Water"), plan.water, " g"), temp && /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", {
    className: "eyebrow"
  }, "Temp"), temp)))), /*#__PURE__*/React.createElement("section", {
    className: "recipe-bottom"
  }, canTime && /*#__PURE__*/React.createElement("button", {
    className: "custom-timer",
    onClick: () => setTimer({
      plan: null,
      editing: true
    })
  }, "Edit timer plan"), previous && /*#__PURE__*/React.createElement("p", {
    className: "timer-preview"
  }, "Instructions changed. Your previous manual plan is available in Edit timer plan."), /*#__PURE__*/React.createElement("h2", {
    className: "eyebrow"
  }, "Brew instructions"), /*#__PURE__*/React.createElement("div", {
    className: "detail-instructions-text" + (large ? " larger" : "")
  }, instructions || "Choose Edit to add instructions."), /*#__PURE__*/React.createElement(BeanProfile, {
    bean: bean
  }), /*#__PURE__*/React.createElement("footer", null, /*#__PURE__*/React.createElement("span", null, bean.caffeine === "unspecified" ? "Caffeine unknown" : bean.caffeine === "decaf" ? "Decaf" : "Caffeinated"), /*#__PURE__*/React.createElement("button", {
    className: "btn-delete",
    onClick: remove
  }, confirmDelete ? "Tap again to delete" : "Delete")))), canTime && timer && /*#__PURE__*/React.createElement(BrewTimer, {
    bean: bean,
    editing: timer.editing,
    initial: timer.plan,
    close: () => setTimer(null)
  }));
}
function CoffeeLog() {
  const [drinkFilter, setDrinkFilter] = useState("all");
  const [activeTab, setActiveTab] = useState("espresso");
  const [data, setData] = useState(loadData);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formSaving, setFormSaving] = useState(false);
  const [deleteSaving, setDeleteSaving] = useState(false);
  const [form, setForm] = useState(defaultForm);
  const [detailId, setDetailId] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const [importMsg, setImportMsg] = useState(null); // { type: "success"|"error", text }
  const [showOrigin, setShowOrigin] = useState(false);
  const [showAltitude, setShowAltitude] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [excelBusy, setExcelBusy] = useState(false);
  const [excelMsg, setExcelMsg] = useState(null);
  const [backupAt, setBackupAt] = useState(lastBackupAt);
  const [inboxReady, setInboxReady] = useState(!idbRestorePending);
  const [inbox, setInbox] = useState(null);
  const [saveIssue, setSaveIssue] = useState(null);
  const [saveAttempt, setSaveAttempt] = useState(0);
  const pendingRecoveryReceipts = useRef([]);
  const recoverySavePending = useRef(false);
  const allowReload = useRef(false);
  const settingsSheet = useRef(null),
    formSheet = useRef(null),
    modalOpener = useRef(null);
  const importSequence = useRef(0),
    importView = useRef(data);
  importView.current = data;
  const editorView = useRef(null);
  editorView.current = {
    form,
    showForm,
    detailId
  };
  const primarySaveIssue = operation => ({
    kind: "primary",
    operation,
    text: "Your changes couldn't be saved. Keep this page open and retry saving; your draft is still here."
  });
  const conflictIssue = () => ({
    kind: "conflict",
    text: "Another tab changed this journal. Your edits are still on this page. Reload latest only when you are ready to discard unsaved edits."
  });
  const recoveryIssue = () => ({
    kind: "recovery",
    text: "The recovery copy could not be read. No journal was loaded or replaced. Retry recovery or restore a backup from Settings."
  });
  const saveProblem = (error, operation) => error?.code === "CONFLICT" ? conflictIssue() : error?.code === "RECOVERY" ? recoveryIssue() : error?.code === "BUSY" ? {
    kind: "primary",
    operation,
    text: "Another save is in progress. Your draft is still here. Retry saving."
  } : error?.code === "DRAFT_CHANGED" ? {
    kind: "primary",
    operation,
    text: "Your draft changed while saving. Review it and retry saving."
  } : primarySaveIssue(operation);
  useEffect(() => {
    const changed = event => {
      if (event.key !== STORAGE_KEY && event.key !== null) return;
      let primaryChanged = true;
      try {
        primaryChanged = localStorage.getItem(STORAGE_KEY) !== expectedPrimary;
      } catch {/* An unreadable primary cannot safely dismiss a remote write. */}
      if (primaryChanged) {
        journalConflicted = true;
        setSaveIssue(conflictIssue());
        setInboxReady(false);
      }
    };
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, []);
  useEffect(() => {
    if (!inboxReady) {
      setInbox(null);
      return;
    }
    let active = true;
    const receiver = AssistantInbox.create({
      core: JournalInbox,
      onSaved: next => {
        if (active && !journalConflicted) {
          adoptPrimary();
          setData(normalizeData(next));
        }
      }
    });
    setInbox(receiver);
    return () => {
      active = false;
      receiver.destroy();
    };
  }, [inboxReady]);
  useEffect(() => {
    const restore = event => setData(event.detail);
    window.addEventListener('coffee-auto-restored', restore);
    return () => window.removeEventListener('coffee-auto-restored', restore);
  }, []);
  useEffect(() => {
    let cancelled = false;
    const result = saveData(data, pendingRecoveryReceipts.current);
    if (!result.ok) setSaveIssue(saveProblem(result.error, "notes"));else {
      pendingRecoveryReceipts.current = [];
      if (recoverySavePending.current) {
        recoverySavePending.current = false;
        setInboxReady(true);
      }
      setSaveIssue(null);
      result.mirror.catch(() => {
        if (!cancelled) setSaveIssue(current => current && current.kind !== "mirror" ? current : {
          kind: "mirror",
          text: "Your journal is saved in this browser, but its recovery copy couldn't be updated. Retry saving or download a backup."
        });
      });
    }
    return () => {
      cancelled = true;
    };
  }, [data, saveAttempt]);
  useEffect(() => {
    if (!saveIssue || saveIssue.kind === "mirror") return;
    const warn = event => {
      if (!allowReload.current) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saveIssue?.kind]);

  // If localStorage was empty at boot, try the IndexedDB mirror once,
  // and ask the browser to protect our storage from eviction.
  useEffect(() => {
    let cancelled = false;
    if (bootedFromEmptyStorage) {
      const recoveryPrimary = expectedPrimary;
      const superseded = () => {
        try {
          return !journalConflicted && expectedPrimary !== recoveryPrimary && localStorage.getItem(STORAGE_KEY) === expectedPrimary;
        } catch (error) {
          return false;
        }
      };
      idbGet(STORAGE_KEY).then(saved => {
        idbRestorePending = false;
        if (superseded()) return; // An explicit import/restore wins over startup recovery.
        if (!cancelled && saved !== undefined && saved !== null) {
          if (journalConflicted || localStorage.getItem(STORAGE_KEY) !== expectedPrimary) {
            journalConflicted = true;
            const error = new Error("Another tab changed this journal.");
            error.code = "CONFLICT";
            throw error;
          }
          const collection = readMirror(saved);
          pendingRecoveryReceipts.current = collection.receipts;
          recoverySavePending.current = true;
          setData(collection.data);
        }
      }).catch(error => {
        if (superseded()) return;
        idbRestorePending = false;
        recoveryReadBlocked = error?.code !== "CONFLICT";
        recoverySavePending.current = true;
        if (!cancelled) setSaveIssue(saveProblem(error?.code === "CONFLICT" ? error : {
          code: "RECOVERY"
        }, "notes"));
      }).finally(() => {
        if (!cancelled && !recoverySavePending.current) setInboxReady(true);
      });
    }
    if (navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, []);

  // Escape closes the topmost layer (form modal, settings, detail view)
  useEffect(() => {
    const onKeyDown = e => {
      if (e.key !== "Escape" || document.querySelector("dialog[open]")) return;
      if (showForm) {
        setShowForm(false);
        setEditingId(null);
      } else if (showSettings) setShowSettings(false);else if (detailId) setDetailId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showForm, showSettings, detailId]);

  // Keep custom sheets modal for keyboard users; native child dialogs own
  // their top layer and Escape handling while open.
  useLayoutEffect(() => {
    const sheet = showForm ? formSheet.current : showSettings ? settingsSheet.current : null;
    if (!sheet) return;
    const overlay = sheet.parentElement,
      parent = overlay.parentElement;
    const opener = modalOpener.current || document.activeElement;
    modalOpener.current = null;
    const heading = sheet.querySelector("[data-modal-title]") || sheet;
    const previous = new Map();
    const isolate = () => {
      for (const sibling of parent.children) if (sibling !== overlay) {
        if (!previous.has(sibling)) previous.set(sibling, sibling.inert);
        sibling.inert = true;
      }
    };
    isolate();
    const observer = new MutationObserver(isolate);
    observer.observe(parent, {
      childList: true
    });
    const nativeOpen = () => !!document.querySelector("dialog[open]");
    const controls = () => [...sheet.querySelectorAll('button,input,select,textarea,a[href],summary,[tabindex]')].filter(element => !element.disabled && element.tabIndex >= 0 && element.getClientRects().length && getComputedStyle(element).visibility !== "hidden");
    const focusInside = event => {
      if (!nativeOpen() && !sheet.contains(event.target)) heading.focus({
        preventScroll: true
      });
    };
    const contain = event => {
      if (event.key !== "Tab" || nativeOpen()) return;
      const list = controls(),
        first = list[0],
        last = list[list.length - 1],
        active = document.activeElement;
      if (!first) {
        event.preventDefault();
        heading.focus({
          preventScroll: true
        });
      } else if (event.shiftKey && (active === first || active === heading || !sheet.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !sheet.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("focusin", focusInside, true);
    document.addEventListener("keydown", contain, true);
    heading.focus({
      preventScroll: true
    });
    return () => {
      observer.disconnect();
      document.removeEventListener("focusin", focusInside, true);
      document.removeEventListener("keydown", contain, true);
      for (const [element, inert] of previous) element.inert = inert;
      const closingDetailId = editorView.current.detailId,
        closingFocus = document.activeElement;
      requestAnimationFrame(() => {
        // A later navigation or deliberate focus move owns focus now.
        if (editorView.current.showForm || settingsSheet.current || editorView.current.detailId !== closingDetailId) return;
        if (document.activeElement !== document.body && document.activeElement !== closingFocus) return;
        const card = editingId && [...document.querySelectorAll(".bean-card")].find(element => element.dataset.entryId === String(editingId));
        const target = opener?.isConnected ? opener : card || document.querySelector(".btn-add");
        if (target && !target.closest("[inert]")) target.focus({
          preventScroll: true
        });
      });
    };
  }, [showForm, showSettings]);
  const listPosition = useRef(null);
  useLayoutEffect(() => {
    if (!detailId && listPosition.current && !showForm) {
      const {
        id,
        y
      } = listPosition.current;
      listPosition.current = null;
      const card = [...document.querySelectorAll(".bean-card")].find(node => node.dataset.entryId === String(id));
      if (card) {
        card.focus({
          preventScroll: true
        });
        window.scrollTo(0, y);
      }
    }
  }, [detailId, showForm]);
  const readEntry = id => {
    listPosition.current = {
      id,
      y: window.scrollY
    };
    setDetailId(id);
  };

  // Delete needs a second tap to confirm; re-arm when the context changes
  useEffect(() => {
    setConfirmDelete(false);
  }, [detailId, activeTab]);
  const handleExport = () => {
    exportData(data, recoverySavePending.current ? pendingRecoveryReceipts.current : displayedReceipts);
    setBackupAt(lastBackupAt());
  };
  const handleExcelExport = () => {
    setExcelMsg(null);
    setExcelBusy(true);
    exportToExcel(data).then(() => setBackupAt(lastBackupAt())).catch(() => setExcelMsg({
      type: "error",
      text: "Couldn't load the spreadsheet library. Check your connection and try again."
    })).finally(() => setExcelBusy(false));
  };
  const refreshApp = async () => {
    try {
      if ("serviceWorker" in navigator) {
        const scope = new URL("./", document.baseURI).href;
        const registration = await navigator.serviceWorker.getRegistration(scope);
        if (registration && registration.scope === scope) await registration.update();
      }
      // Installation replaces this app's cache only after the new shell
      // has downloaded successfully. Preserve the healthy offline copy.
    } catch (e) {}
    window.location.reload();
  };
  const handleImportFile = (e, profilesOnly = false) => {
    const file = e.target.files[0];
    if (!file) return;
    const sequence = ++importSequence.current,
      selectedView = importView.current;
    let selectedPrimary;
    try {
      selectedPrimary = localStorage.getItem(STORAGE_KEY);
    } catch {
      setImportMsg({
        type: "error",
        text: "Could not read the current journal. Nothing was imported. Keep your backup file and select it again when browser storage is available."
      });
      e.target.value = "";
      return;
    }
    importData(file, (newData, receipts) => {
      if (sequence !== importSequence.current) return;
      if (localStorage.getItem(STORAGE_KEY) !== selectedPrimary || importView.current !== selectedView) {
        setImportMsg({
          type: "error",
          text: "Your journal changed while the backup was being read. Nothing was imported. Review your changes, then select the backup again if you still want to replace them."
        });
        e.target.value = "";
        return;
      }
      if (profilesOnly) {
        const result = enrichProfiles(selectedView, newData);
        if (result.count) {
          writeJournal(result.data);
          setData(result.data);
        }
        setImportMsg({
          type: "success",
          text: result.count ? "Profiles updated: " + result.count : "No missing details found for matching beans."
        });
        e.target.value = "";
        return;
      }
      try {
        writeJournal(newData, receipts, true);
      } catch (error) {
        setSaveIssue(saveProblem(error, "notes"));
        throw error;
      }
      setData(prev => normalizeData({
        ...newData,
        notes: newData.notes !== undefined ? newData.notes : prev.notes || ""
      }));
      const totalEntries = BREW_METHODS.reduce((sum, method) => sum + newData[method.key].length, 0);
      setImportMsg({
        type: "success",
        text: totalEntries ? `Imported ${totalEntries} ${totalEntries === 1 ? "entry" : "entries"} successfully.` : "Imported backup — it contained no entries yet."
      });
      e.target.value = "";
    }, errMsg => {
      if (sequence !== importSequence.current) return;
      setImportMsg({
        type: "error",
        text: errMsg
      });
      e.target.value = "";
    });
  };
  const beansById = Object.fromEntries((data.beans || []).map(bean => [bean.id, bean]));
  const linkedBeanOptions = (data.beans || []).slice().sort((a, b) => `${a.name} ${a.roaster}`.localeCompare(`${b.name} ${b.roaster}`));
  const currentBeans = (data[activeTab] || []).map(entry => ({
    ...withBeanFacts(entry, beansById),
    timerMethod: activeTab
  }));
  const searchQuery = search.trim().toLowerCase();
  const filteredDrinks = activeTab === "espresso" && drinkFilter !== "all" ? currentBeans.filter(bean => drinkKey(bean) === drinkFilter) : currentBeans;
  const visibleBeans = searchQuery ? filteredDrinks.filter(b => [b.name, b.roaster, b.altitude, b.instructions, drinkName(b), ...Object.values(profileFacts(b)), ...(b.countries || [])].some(v => (v || "").toLowerCase().includes(searchQuery))) : filteredDrinks;
  const grouped = [...new Set([...ROAST_ORDER, ...visibleBeans.map(b => b.roast)])].reduce((acc, roast) => {
    const items = visibleBeans.filter(b => b.roast === roast).sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));
    if (items.length) acc[roast] = items;
    return acc;
  }, {});
  const openAdd = event => {
    modalOpener.current = event?.currentTarget || document.activeElement;
    setForm({
      ...defaultForm,
      drinkStyle: drinkFilter === "all" ? "" : drinkFilter
    });
    setEditingId(null);
    setShowForm(true);
  };
  const openEdit = (bean, event) => {
    modalOpener.current = event?.currentTarget || document.activeElement;
    setForm({
      ...bean
    });
    setEditingId(bean.id);
    setShowForm(true);
    setDetailId(null);
  };
  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
  };

  // Nonblocking coordination for cooperating explicit editors. Other paths
  // retain snapshot guards; this is not an atomic localStorage transaction.
  const commitEditor = async (next, expected, current) => {
    const receipts = pendingRecoveryReceipts.current.slice();
    const action = () => {
      if (!current()) {
        const error = new Error("Draft changed.");
        error.code = "DRAFT_CHANGED";
        throw error;
      }
      return writeJournal(next, receipts, false, expected);
    };
    if (!navigator.locks?.request) return action();
    return navigator.locks.request("coffee-gazette-editor-write", {
      ifAvailable: true
    }, lock => {
      if (!lock) {
        const error = new Error("Another save is in progress.");
        error.code = "BUSY";
        throw error;
      }
      return action();
    });
  };
  const saveTimer = async (bean, plan, isOpen) => {
    const method = bean.timerMethod;
    const rows = data[method];
    const index = rows.findIndex(row => row.id === bean.id);
    const entry = rows[index];
    if (!entry || timerSource(entry) !== timerSource(bean)) throw new Error("This recipe changed. Close the timer and reopen the entry.");
    if (entry.brewTimer && entry.brewTimer.version !== 1) throw new Error("This timer uses a newer format. Update Coffee Gazette before editing it.");
    const manual = {
      ...plan,
      source: timerSource(entry)
    };
    const updated = {
      ...entry,
      brewTimer: {
        ...entry.brewTimer,
        version: 1,
        manual
      }
    };
    const next = {
      ...data,
      [method]: rows.map((row, i) => i === index ? updated : row)
    };
    try {
      await commitEditor(next, expectedPrimary, () => isOpen() && importView.current === data);
    } catch (error) {
      throw new Error(error.code === "CONFLICT" || error.code === "DRAFT_CHANGED" ? "The journal changed. Your timer was not saved. Reopen the latest entry before trying again." : "Could not save this timer. Check storage and try again. Your values are still here.");
    }
    setData(next);
  };
  const saveForm = async () => {
    if (formSaving || !form.name.trim()) return;
    const draft = form,
      expected = expectedPrimary;
    const next = (() => {
      const prev = data;
      const beanId = form.beanId || makeBeanId();
      const beanFacts = {
        id: beanId,
        name: form.name.trim(),
        roaster: form.roaster.trim(),
        countries: form.countries || [],
        altitude: form.altitude || "",
        ...profileFacts(form)
      };
      const beans = prev.beans && prev.beans.some(bean => bean.id === beanId) ? prev.beans.map(bean => bean.id === beanId ? {
        ...bean,
        ...beanFacts
      } : bean) : [...(prev.beans || []), beanFacts];
      const entry = {
        ...(editingId ? (prev[activeTab] || []).find(entry => entry.id === editingId) : {}),
        id: editingId || makeEntryId(),
        beanId,
        roast: form.roast,
        ...(activeTab === "espresso" && form.drinkStyle !== undefined ? {
          drinkStyle: form.drinkStyle
        } : {}),
        rating: form.rating,
        caffeine: form.caffeine,
        instructions: form.instructions
      };
      const list = [...(prev[activeTab] || [])];
      if (editingId) {
        const idx = list.findIndex(b => b.id === editingId);
        if (idx !== -1) list[idx] = entry;
      } else {
        list.push(entry);
      }
      return normalizeData({
        ...prev,
        beans,
        [activeTab]: list
      });
    })();
    setFormSaving(true);
    try {
      await commitEditor(next, expected, () => editorView.current.showForm && editorView.current.form === draft);
    } catch (error) {
      if (editorView.current.showForm) setSaveIssue(saveProblem(error, "form"));
      return;
    } finally {
      setFormSaving(false);
    }
    setData(next);
    if (drinkFilter !== "all") setDrinkFilter(drinkKey(form));
    closeForm();
  };
  const deleteBean = async id => {
    if (deleteSaving) return;
    const expected = expectedPrimary;
    const next = normalizeData({
      ...data,
      [activeTab]: (data[activeTab] || []).filter(b => b.id !== id)
    });
    const removed = data[activeTab].find(row => row.id === id);
    if (removed && !BREW_METHODS.some(({
      key
    }) => next[key].some(row => row.beanId === removed.beanId))) {
      next.beans = next.beans.filter(bean => bean.id !== removed.beanId);
    }
    setDeleteSaving(true);
    try {
      await commitEditor(next, expected, () => editorView.current.detailId === id);
    } catch (error) {
      if (editorView.current.detailId === id) setSaveIssue(saveProblem(error, "delete"));
      return;
    } finally {
      setDeleteSaving(false);
    }
    setData(next);
    setDetailId(null);
  };
  const detailBean = currentBeans.find(b => b.id === detailId);
  const totalEntryCount = BREW_METHODS.reduce((sum, method) => sum + (data[method.key] || []).length, 0);
  const backupAgeDays = backupAt ? Math.floor((Date.now() - backupAt) / 86400000) : null;
  const backupText = backupAt === null ? "No backup downloaded yet" : backupAgeDays === 0 ? "Last backup: today" : `Last backup: ${backupAgeDays} ${backupAgeDays === 1 ? "day" : "days"} ago`;
  const backupWarn = totalEntryCount > 0 && (backupAt === null || backupAgeDays > 30);
  const switchTab = tab => {
    setActiveTab(tab);
    setDrinkFilter("all");
    setDetailId(null);
    setShowOrigin(false);
    setShowAltitude(false);
    setSearch("");
  };
  const handleLinkedBeanChange = beanId => {
    if (!beanId) {
      setForm({
        ...form,
        beanId: ""
      });
      return;
    }
    const bean = beansById[beanId];
    if (!bean) return;
    setForm({
      ...form,
      beanId,
      ...profileFacts(bean, true),
      name: bean.name || "",
      roaster: bean.roaster || "",
      countries: bean.countries || [],
      altitude: bean.altitude || ""
    });
  };
  const retrySave = () => {
    if (saveIssue?.kind === "conflict" || saveIssue?.kind === "recovery") {
      if (window.confirm("Reload this page? Unsaved edits on this page will be discarded.")) {
        allowReload.current = true;
        window.location.reload();
      }
    } else if (showForm) saveForm();else if (saveIssue?.operation === "delete" && detailId) deleteBean(detailId);else setSaveAttempt(value => value + 1);
  };
  const saveFeedback = () => saveIssue && /*#__PURE__*/React.createElement("div", {
    role: "alert",
    style: {
      padding: "12px 16px",
      background: "#FFF5F5",
      color: "#8B0000",
      borderBottom: "2px solid currentColor"
    }
  }, /*#__PURE__*/React.createElement("p", null, saveIssue.text), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn-cancel",
    onClick: retrySave
  }, saveIssue.kind === "conflict" ? "Reload latest" : saveIssue.kind === "recovery" ? "Retry recovery" : "Retry saving"));
  return /*#__PURE__*/React.createElement(SaveTimer.Provider, {
    value: saveTimer
  }, /*#__PURE__*/React.createElement("div", {
    className: detailBean ? "app reading" : "app"
  }, !showForm && saveFeedback(), /*#__PURE__*/React.createElement("div", {
    className: "masthead"
  }, /*#__PURE__*/React.createElement("div", {
    className: "masthead-overline"
  }, "Daily Record"), /*#__PURE__*/React.createElement("div", {
    className: "masthead-row"
  }, /*#__PURE__*/React.createElement("div", {
    className: "masthead-title"
  }, "The Coffee Gazette"), !showOrigin && !showAltitude && /*#__PURE__*/React.createElement("button", {
    className: "btn-add",
    "aria-label": "+ Log New Bean",
    onClick: openAdd
  }, "+ Add"), /*#__PURE__*/React.createElement("button", {
    className: "btn-settings",
    "aria-label": "Settings, export, and import",
    onClick: event => {
      modalOpener.current = event.currentTarget;
      setShowSettings(true);
      setImportMsg(null);
      setExcelMsg(null);
      setBackupAt(lastBackupAt());
    },
    title: "Settings / Export / Import"
  }, "\u2699")), /*#__PURE__*/React.createElement("div", {
    className: "masthead-sub"
  }, formatDate(), " \xB7 BREW LOG \xB7 EST. 2021")), /*#__PURE__*/React.createElement("div", {
    className: "tab-bar"
  }, BREW_METHODS.map(method => /*#__PURE__*/React.createElement("button", {
    key: method.key,
    className: `tab-btn ${activeTab === method.key ? "active" : ""}`,
    onClick: () => switchTab(method.key)
  }, method.icon, " ", method.label))), showOrigin && (() => {
    const allBeans = collectAllBeans(data, beansById);

    // Build country → beans map; beans with no countries go under "Unspecified"
    const countryMap = {};
    allBeans.forEach(bean => {
      const cs = bean.countries && bean.countries.length > 0 ? bean.countries : ["Unspecified"];
      cs.forEach(c => {
        if (!countryMap[c]) countryMap[c] = [];
        countryMap[c].push(bean);
      });
    });

    // Sort countries alphabetically, Unspecified last
    const sortedCountries = Object.keys(countryMap).sort((a, b) => {
      if (a === "Unspecified") return 1;
      if (b === "Unspecified") return -1;
      return a.localeCompare(b);
    });
    const totalCountries = sortedCountries.filter(c => c !== "Unspecified").length;
    return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
      className: "origin-close-bar"
    }, /*#__PURE__*/React.createElement("button", {
      className: "btn-origin-close",
      onClick: () => setShowOrigin(false)
    }, "\u2190 Back to ", methodLabel(activeTab))), /*#__PURE__*/React.createElement("div", {
      className: "origin-summary-bar"
    }, /*#__PURE__*/React.createElement("span", {
      className: "origin-summary-text"
    }, totalCountries, " ORIGINS \xB7 ", allBeans.length, " TOTAL ENTRIES"), /*#__PURE__*/React.createElement("span", {
      className: "origin-summary-text"
    }, "ALL METHODS")), allBeans.length === 0 ? /*#__PURE__*/React.createElement("div", {
      className: "empty-state"
    }, /*#__PURE__*/React.createElement("div", {
      className: "empty-state-title"
    }, "No beans logged yet."), /*#__PURE__*/React.createElement("div", {
      className: "empty-state-sub"
    }, "Add entries in any brew method tab.")) : sortedCountries.map(country => {
      const beans = countryMap[country].sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));
      const rated = beans.filter(b => typeof b.rating === "number");
      const avg = rated.length ? rated.reduce((s, b) => s + b.rating, 0) / rated.length : null;
      return /*#__PURE__*/React.createElement("div", {
        key: country
      }, /*#__PURE__*/React.createElement("div", {
        className: "origin-country-header"
      }, /*#__PURE__*/React.createElement("div", {
        className: "origin-country-name"
      }, country), /*#__PURE__*/React.createElement("div", {
        className: "origin-country-meta"
      }, "AVG ", ratingText(avg), " \xB7 ", beans.length, " ", beans.length === 1 ? "BEAN" : "BEANS")), beans.map(bean => /*#__PURE__*/React.createElement(AllBeansCard, {
        key: bean.id + country,
        bean: bean,
        extraTags: /*#__PURE__*/React.createElement("span", {
          className: bean.caffeine === "decaf" ? "decaf-badge" : "caff-badge",
          style: {
            fontSize: "8px"
          }
        }, bean.caffeine === "unspecified" ? "Caffeine unknown" : bean.caffeine === "decaf" ? "Decaf" : "Caff"),
        right: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(BeanRating, {
          rating: bean.rating,
          size: 12
        }), /*#__PURE__*/React.createElement("span", {
          className: "rating-num"
        }, ratingText(bean.rating)))
      })));
    }));
  })(), showAltitude && (() => {
    const allBeans = collectAllBeans(data, beansById);

    // Split into beans with parsed MASL and those without; sort numeric desc
    const withAlt = [];
    const withoutAlt = [];
    allBeans.forEach(b => {
      const v = parseMASL(b.altitude);
      if (v != null) withAlt.push({
        bean: b,
        masl: v
      });else withoutAlt.push(b);
    });
    withAlt.sort((a, b) => b.masl - a.masl);
    return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
      className: "origin-close-bar"
    }, /*#__PURE__*/React.createElement("button", {
      className: "btn-origin-close",
      onClick: () => setShowAltitude(false)
    }, "\u2190 Back to ", methodLabel(activeTab))), /*#__PURE__*/React.createElement("div", {
      className: "origin-summary-bar"
    }, /*#__PURE__*/React.createElement("span", {
      className: "origin-summary-text"
    }, withAlt.length, " WITH ALTITUDE \xB7 ", allBeans.length, " TOTAL ENTRIES"), /*#__PURE__*/React.createElement("span", {
      className: "origin-summary-text"
    }, "HIGH \u2192 LOW")), allBeans.length === 0 ? /*#__PURE__*/React.createElement("div", {
      className: "empty-state"
    }, /*#__PURE__*/React.createElement("div", {
      className: "empty-state-title"
    }, "No beans logged yet."), /*#__PURE__*/React.createElement("div", {
      className: "empty-state-sub"
    }, "Add entries in any brew method tab.")) : /*#__PURE__*/React.createElement(React.Fragment, null, withAlt.length > 0 && /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
      className: "origin-country-header"
    }, /*#__PURE__*/React.createElement("div", {
      className: "origin-country-name"
    }, "By Altitude (MASL)"), /*#__PURE__*/React.createElement("div", {
      className: "origin-country-meta"
    }, "HIGH ", withAlt[0].masl, " \xB7 LOW ", withAlt[withAlt.length - 1].masl)), withAlt.map(({
      bean
    }) => /*#__PURE__*/React.createElement(AllBeansCard, {
      key: bean.id + "-alt",
      bean: bean,
      extraTags: (bean.countries || []).slice(0, 2).map(c => /*#__PURE__*/React.createElement("span", {
        key: c,
        className: "origin-method-badge"
      }, c)),
      right: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
        className: "masl-value"
      }, "\u25B2 ", bean.altitude.trim()), /*#__PURE__*/React.createElement("span", {
        className: "rating-num",
        style: {
          color: "#737373"
        }
      }, "MASL"), /*#__PURE__*/React.createElement(BeanRating, {
        rating: bean.rating,
        size: 11
      }))
    }))), withoutAlt.length > 0 && /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
      className: "origin-country-header"
    }, /*#__PURE__*/React.createElement("div", {
      className: "origin-country-name"
    }, "Unspecified"), /*#__PURE__*/React.createElement("div", {
      className: "origin-country-meta"
    }, withoutAlt.length, " ", withoutAlt.length === 1 ? "BEAN" : "BEANS")), withoutAlt.map(bean => /*#__PURE__*/React.createElement(AllBeansCard, {
      key: bean.id + "-noalt",
      bean: bean,
      right: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(BeanRating, {
        rating: bean.rating,
        size: 11
      }), /*#__PURE__*/React.createElement("span", {
        className: "rating-num"
      }, ratingText(bean.rating)))
    })))));
  })(), !showOrigin && !showAltitude && detailBean ? /*#__PURE__*/React.createElement(RecipeSheet, {
    bean: detailBean,
    method: methodLabel(activeTab),
    entries: Object.values(grouped).flat(),
    select: setDetailId,
    back: () => setDetailId(null),
    edit: event => openEdit(detailBean, event),
    remove: () => confirmDelete ? deleteBean(detailBean.id) : setConfirmDelete(true),
    confirmDelete: confirmDelete
  }) : !showOrigin && !showAltitude ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    className: "edition-bar"
  }, /*#__PURE__*/React.createElement("span", {
    className: "edition-text"
  }, visibleBeans.length, " ", visibleBeans.length === 1 ? "ENTRY" : "ENTRIES", " \xB7 BY ROAST & RATING"), /*#__PURE__*/React.createElement("span", {
    className: "edition-text"
  }, methodShortLabel(activeTab))), activeTab === "espresso" && /*#__PURE__*/React.createElement("div", {
    className: "drink-filter",
    role: "group",
    "aria-label": "Espresso drinks"
  }, Object.entries({
    all: "All",
    ...drinks
  }).map(([key, label]) => /*#__PURE__*/React.createElement("button", {
    key: key,
    "aria-pressed": drinkFilter === key,
    onClick: () => setDrinkFilter(key)
  }, label, " ", /*#__PURE__*/React.createElement("span", null, key === "all" ? currentBeans.length : currentBeans.filter(b => drinkKey(b) === key).length)))), currentBeans.length > 0 && /*#__PURE__*/React.createElement("div", {
    className: "search-bar"
  }, /*#__PURE__*/React.createElement("input", {
    className: "search-input",
    type: "search",
    placeholder: "Search name, roaster, origin\u2026",
    "aria-label": "Search beans",
    value: search,
    onChange: e => setSearch(e.target.value)
  }), search && /*#__PURE__*/React.createElement("button", {
    className: "search-clear",
    onClick: () => setSearch(""),
    "aria-label": "Clear search"
  }, "\u2715")), currentBeans.length === 0 ? /*#__PURE__*/React.createElement("div", {
    className: "empty-state"
  }, /*#__PURE__*/React.createElement("div", {
    className: "empty-state-title"
  }, "No beans logged yet."), /*#__PURE__*/React.createElement("div", {
    className: "empty-state-sub"
  }, "Tap \"+ Add\" to record your first brew.")) : visibleBeans.length === 0 ? /*#__PURE__*/React.createElement("div", {
    className: "empty-state"
  }, /*#__PURE__*/React.createElement("div", {
    className: "empty-state-title"
  }, "No matches."), /*#__PURE__*/React.createElement("div", {
    className: "empty-state-sub"
  }, search.trim() ? "Try another search or category." : "Tap + Add to log a drink here.")) : Object.entries(grouped).map(([roast, beans]) => /*#__PURE__*/React.createElement("div", {
    key: roast,
    className: "roast-group"
  }, /*#__PURE__*/React.createElement("div", {
    className: "roast-group-header"
  }, /*#__PURE__*/React.createElement("span", {
    className: `roast-dot ${roast}`
  }), roast.toUpperCase(), " ROAST \xB7 ", beans.length, " ", beans.length === 1 ? "ENTRY" : "ENTRIES"), beans.map(bean => /*#__PURE__*/React.createElement("div", {
    className: "coffee-row",
    key: bean.id
  }, /*#__PURE__*/React.createElement("div", {
    className: "bean-card",
    "data-entry-id": bean.id,
    role: "button",
    tabIndex: 0,
    "aria-label": `${bean.name}${drinkName(bean) ? ", " + drinkName(bean) : ""}${bean.roaster ? `, ${bean.roaster}` : ""} — view details`,
    onClick: () => readEntry(bean.id),
    onKeyDown: e => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        readEntry(bean.id);
      }
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "bean-card-header"
  }, /*#__PURE__*/React.createElement("div", {
    className: "bean-name"
  }, bean.name), /*#__PURE__*/React.createElement("div", {
    className: "rating-display"
  }, /*#__PURE__*/React.createElement("span", {
    className: "rating-num"
  }, ratingText(bean.rating)))), /*#__PURE__*/React.createElement("div", {
    className: "bean-roaster"
  }, [drinkName(bean), bean.roaster, ...(bean.countries || []), bean.altitude && bean.altitude + (/^[\d, –-]+$/.test(bean.altitude) ? "\u00a0m" : ""), bean.caffeine === "decaf" && "Decaf"].filter(Boolean).join(" · ")), typeof bean.tastingNotes === "string" && bean.tastingNotes && /*#__PURE__*/React.createElement("div", {
    className: "taste-line"
  }, bean.tastingNotes)), /*#__PURE__*/React.createElement(TimerShortcut, {
    bean: bean
  }))))), /*#__PURE__*/React.createElement("div", {
    className: "notes-section"
  }, /*#__PURE__*/React.createElement("button", {
    className: "notes-header",
    "aria-expanded": notesOpen,
    onClick: () => setNotesOpen(o => !o)
  }, /*#__PURE__*/React.createElement("span", {
    className: "notes-title"
  }, "\u270E Notes & Bookmarks"), /*#__PURE__*/React.createElement("span", {
    className: "notes-toggle"
  }, notesOpen ? "− Hide" : "+ Show")), notesOpen && /*#__PURE__*/React.createElement("div", {
    className: "notes-body"
  }, /*#__PURE__*/React.createElement("textarea", {
    className: "notes-textarea",
    placeholder: "Places to buy from, shop hours, ratios you want to remember\u2026",
    value: data.notes || "",
    onChange: e => setData(prev => ({
      ...prev,
      notes: e.target.value
    }))
  }), /*#__PURE__*/React.createElement("div", {
    className: "notes-help"
  }, "Saved automatically \xB7 backed up with your data")))) : null, !showOrigin && !showAltitude && !detailBean && /*#__PURE__*/React.createElement("div", {
    className: "origin-bar two-cols"
  }, /*#__PURE__*/React.createElement("button", {
    className: "btn-origin",
    onClick: () => {
      setDetailId(null);
      setShowOrigin(true);
    }
  }, "\u2295 Origin"), /*#__PURE__*/React.createElement("button", {
    className: "btn-origin",
    onClick: () => {
      setDetailId(null);
      setShowAltitude(true);
    }
  }, "\u25B2 Altitude")), showSettings && /*#__PURE__*/React.createElement("div", {
    className: "modal-overlay",
    onClick: e => e.target === e.currentTarget && setShowSettings(false)
  }, /*#__PURE__*/React.createElement("div", {
    ref: settingsSheet,
    className: "modal-sheet",
    role: "dialog",
    "aria-modal": "true",
    "aria-label": "Settings"
  }, /*#__PURE__*/React.createElement("div", {
    className: "modal-header"
  }, /*#__PURE__*/React.createElement("div", {
    className: "modal-title",
    tabIndex: -1,
    "data-modal-title": ""
  }, "Settings"), /*#__PURE__*/React.createElement("button", {
    className: "modal-close",
    "aria-label": "Close settings",
    onClick: () => setShowSettings(false)
  }, "\u2715")), /*#__PURE__*/React.createElement(AssistantEntries, {
    inbox: inbox
  }), /*#__PURE__*/React.createElement("div", {
    className: "settings-section-label"
  }, "Data Transfer"), /*#__PURE__*/React.createElement("div", {
    className: "settings-row"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn-settings-action outline",
    onClick: () => autoBackup.open()
  }, "Auto Backup")), /*#__PURE__*/React.createElement("div", {
    className: "settings-row"
  }, /*#__PURE__*/React.createElement("div", {
    className: "settings-row-title"
  }, "Export All Data"), /*#__PURE__*/React.createElement("div", {
    className: "settings-row-desc"
  }, "Downloads a ", /*#__PURE__*/React.createElement("strong", null, ".json"), " backup of every entry across all brew method tabs. Save it to Files, iCloud, or AirDrop it to your new iPhone \u2014 then import it there."), /*#__PURE__*/React.createElement("div", {
    className: "settings-stat"
  }, totalEntryCount, " total entries \xB7 ", BREW_METHODS.map(method => `${(data[method.key] || []).length} ${method.label.toLowerCase()}`).join(" · ")), /*#__PURE__*/React.createElement("div", {
    className: `settings-stat${backupWarn ? " backup-warn" : ""}`
  }, backupWarn ? "⚠ " : "", backupText), /*#__PURE__*/React.createElement("button", {
    className: "btn-settings-action",
    onClick: handleExport
  }, "\u2193 Download Backup")), /*#__PURE__*/React.createElement("div", {
    className: "settings-row"
  }, /*#__PURE__*/React.createElement("div", {
    className: "settings-row-title"
  }, "Export to Excel"), /*#__PURE__*/React.createElement("div", {
    className: "settings-row-desc"
  }, "Downloads a ", /*#__PURE__*/React.createElement("strong", null, ".xlsx"), " spreadsheet with one all-beans sheet and a sheet for each brew method. Opens in Numbers, Excel, or Google Sheets."), /*#__PURE__*/React.createElement("button", {
    className: "btn-settings-action outline",
    onClick: handleExcelExport,
    disabled: excelBusy
  }, excelBusy ? "Preparing…" : "↓ Download Spreadsheet"), excelMsg && /*#__PURE__*/React.createElement("div", {
    className: `import-msg ${excelMsg.type}`
  }, excelMsg.text)), /*#__PURE__*/React.createElement("div", {
    className: "settings-row"
  }, /*#__PURE__*/React.createElement("div", {
    className: "settings-row-title"
  }, "Import from Backup"), /*#__PURE__*/React.createElement("div", {
    className: "settings-row-desc"
  }, "Load a previously exported ", /*#__PURE__*/React.createElement("strong", null, ".json"), " file. This will ", /*#__PURE__*/React.createElement("em", null, "replace"), " all current entries with the backup \u2014 use on a new device after exporting from your old one."), /*#__PURE__*/React.createElement("input", {
    type: "file",
    accept: ".json,application/json",
    className: "import-file-input",
    id: "import-file",
    onChange: handleImportFile
  }), /*#__PURE__*/React.createElement("button", {
    className: "btn-settings-action outline",
    onClick: () => {
      setImportMsg(null);
      document.getElementById("import-file").click();
    }
  }, "\u2191 Choose Backup File"), /*#__PURE__*/React.createElement("div", {
    className: "settings-row-desc"
  }, "Fill blank bean details from a matching backup. Keeps all local recipes and ratings."), /*#__PURE__*/React.createElement("input", {
    type: "file",
    accept: ".json,application/json",
    className: "import-file-input",
    id: "profile-file",
    onChange: event => handleImportFile(event, true)
  }), /*#__PURE__*/React.createElement("button", {
    className: "btn-settings-action outline",
    onClick: () => {
      setImportMsg(null);
      document.getElementById("profile-file").click();
    }
  }, "Fill missing profiles"), importMsg && /*#__PURE__*/React.createElement("div", {
    className: `import-msg ${importMsg.type}`
  }, importMsg.text)), /*#__PURE__*/React.createElement("div", {
    className: "settings-section-label"
  }, "App"), /*#__PURE__*/React.createElement("div", {
    className: "settings-row"
  }, /*#__PURE__*/React.createElement("div", {
    className: "settings-row-title"
  }, "Refresh App"), /*#__PURE__*/React.createElement("div", {
    className: "settings-row-desc"
  }, "Coffee Gazette v4.6.0"), /*#__PURE__*/React.createElement("div", {
    className: "settings-row-desc"
  }, "Fetches the latest version of the app from GitHub. Your saved entries won't be affected \u2014 they live in your browser's local storage."), /*#__PURE__*/React.createElement("button", {
    className: "btn-settings-action outline",
    onClick: refreshApp
  }, "\u21BA Reload from GitHub")), /*#__PURE__*/React.createElement("div", {
    className: "settings-section-label"
  }, "How to move to a new iPhone"), /*#__PURE__*/React.createElement("div", {
    className: "settings-row"
  }, /*#__PURE__*/React.createElement("div", {
    className: "settings-row-desc",
    style: {
      fontStyle: "normal",
      lineHeight: "1.7"
    }
  }, "1. Tap ", /*#__PURE__*/React.createElement("strong", null, "Download Backup"), " above and save the file to iCloud Drive or Files.", /*#__PURE__*/React.createElement("br", null), "2. On your new iPhone, open this app in Safari and add it to your Home Screen.", /*#__PURE__*/React.createElement("br", null), "3. Open the app, tap \u2699, choose ", /*#__PURE__*/React.createElement("strong", null, "Choose Backup File"), ", and select your saved file.")), /*#__PURE__*/React.createElement("div", {
    className: "form-actions",
    style: {
      gridTemplateColumns: "1fr"
    }
  }, /*#__PURE__*/React.createElement("button", {
    className: "btn-cancel",
    onClick: () => setShowSettings(false)
  }, "Close")))), showForm && /*#__PURE__*/React.createElement("div", {
    className: "modal-overlay",
    onClick: e => e.target === e.currentTarget && closeForm()
  }, /*#__PURE__*/React.createElement("div", {
    ref: formSheet,
    className: "modal-sheet",
    role: "dialog",
    "aria-modal": "true",
    "aria-busy": formSaving,
    "aria-label": editingId ? "Edit entry" : "New entry"
  }, /*#__PURE__*/React.createElement("div", {
    className: "modal-header"
  }, /*#__PURE__*/React.createElement("div", {
    className: "modal-title",
    tabIndex: -1,
    "data-modal-title": ""
  }, editingId ? "Edit Entry" : `New ${methodLabel(activeTab)}`), /*#__PURE__*/React.createElement("button", {
    className: "modal-close",
    "aria-label": "Close form",
    onClick: closeForm
  }, "\u2715")), saveFeedback(), /*#__PURE__*/React.createElement("div", {
    className: "form-body"
  }, activeTab === "espresso" && /*#__PURE__*/React.createElement("div", {
    className: "form-field"
  }, /*#__PURE__*/React.createElement("label", {
    className: "form-label",
    htmlFor: "drink-style"
  }, "Espresso drink"), /*#__PURE__*/React.createElement("select", {
    id: "drink-style",
    className: "linked-bean-select",
    value: form.drinkStyle || "",
    onChange: event => setForm({
      ...form,
      drinkStyle: event.target.value
    })
  }, /*#__PURE__*/React.createElement("option", {
    value: ""
  }, "Unspecified"), Object.entries(drinks).map(([key, label]) => /*#__PURE__*/React.createElement("option", {
    key: key,
    value: key
  }, key === "other" ? "Other" : label)))), linkedBeanOptions.length > 0 && /*#__PURE__*/React.createElement("div", {
    className: "form-field"
  }, /*#__PURE__*/React.createElement("label", {
    className: "form-label",
    htmlFor: "field-linked-bean"
  }, "Use Existing Bean"), /*#__PURE__*/React.createElement("select", {
    id: "field-linked-bean",
    className: "linked-bean-select",
    value: form.beanId || "",
    onChange: e => handleLinkedBeanChange(e.target.value)
  }, /*#__PURE__*/React.createElement("option", {
    value: ""
  }, "New bean / unlinked entry"), linkedBeanOptions.map(bean => /*#__PURE__*/React.createElement("option", {
    key: bean.id,
    value: bean.id
  }, bean.name || "Unnamed Bean", bean.roaster ? ` — ${bean.roaster}` : ""))), /*#__PURE__*/React.createElement("div", {
    className: "linked-bean-help"
  }, "Pulls shared bean info into this entry. Name, roaster, origin, altitude and profile edits update every linked log.")), /*#__PURE__*/React.createElement("div", {
    className: "form-field"
  }, /*#__PURE__*/React.createElement("label", {
    className: "form-label",
    htmlFor: "field-bean-name"
  }, "Bean Name"), /*#__PURE__*/React.createElement("input", {
    id: "field-bean-name",
    className: "form-input",
    placeholder: "e.g. Ethiopia Yirgacheffe",
    value: form.name,
    onChange: e => setForm({
      ...form,
      name: e.target.value
    })
  })), /*#__PURE__*/React.createElement("div", {
    className: "form-field"
  }, /*#__PURE__*/React.createElement("label", {
    className: "form-label",
    htmlFor: "field-roaster"
  }, "Roaster"), /*#__PURE__*/React.createElement("input", {
    id: "field-roaster",
    className: "form-input",
    placeholder: "e.g. Onyx Coffee Lab",
    value: form.roaster,
    onChange: e => setForm({
      ...form,
      roaster: e.target.value
    })
  })), /*#__PURE__*/React.createElement("div", {
    className: "form-field"
  }, /*#__PURE__*/React.createElement("label", {
    className: "form-label"
  }, "Roast Level"), /*#__PURE__*/React.createElement("div", {
    className: "roast-selector"
  }, ROAST_ORDER.map(r => /*#__PURE__*/React.createElement("button", {
    type: "button",
    key: r,
    className: `roast-opt ${form.roast === r ? `selected ${r}` : ""}`,
    "aria-pressed": form.roast === r,
    onClick: () => setForm({
      ...form,
      roast: r
    })
  }, /*#__PURE__*/React.createElement("span", {
    className: `roast-circle ${r}`
  }), r === "unspecified" ? "Unset" : r.toUpperCase())))), /*#__PURE__*/React.createElement("div", {
    className: "form-field"
  }, /*#__PURE__*/React.createElement("label", {
    className: "form-label"
  }, "Caffeine"), /*#__PURE__*/React.createElement("div", {
    className: "toggle-row"
  }, /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: `toggle-opt ${form.caffeine === "caffeine" ? "selected-caff" : ""}`,
    "aria-pressed": form.caffeine === "caffeine",
    onClick: () => setForm({
      ...form,
      caffeine: "caffeine"
    })
  }, "\u25C9 Caffeinated"), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: `toggle-opt ${form.caffeine === "decaf" ? "selected-decaf" : ""}`,
    "aria-pressed": form.caffeine === "decaf",
    onClick: () => setForm({
      ...form,
      caffeine: "decaf"
    })
  }, "\u25CB Decaf"))), /*#__PURE__*/React.createElement("div", {
    className: "form-field"
  }, /*#__PURE__*/React.createElement("label", {
    className: "form-label"
  }, "Country of Origin"), /*#__PURE__*/React.createElement(CountrySelector, {
    selected: form.countries || [],
    onChange: countries => setForm({
      ...form,
      countries
    })
  })), /*#__PURE__*/React.createElement("div", {
    className: "form-field"
  }, /*#__PURE__*/React.createElement("label", {
    className: "form-label",
    htmlFor: "field-altitude"
  }, "Altitude \u2014 MASL"), /*#__PURE__*/React.createElement("input", {
    id: "field-altitude",
    className: "form-input",
    placeholder: "e.g. 1750  or  1500-1800",
    value: form.altitude || "",
    onChange: e => setForm({
      ...form,
      altitude: e.target.value
    })
  })), profileFields.map(([key, label, hint]) => /*#__PURE__*/React.createElement("div", {
    className: "form-field",
    key: key
  }, /*#__PURE__*/React.createElement("label", {
    className: "form-label",
    htmlFor: "field-" + key
  }, label), /*#__PURE__*/React.createElement("input", {
    id: "field-" + key,
    className: "form-input",
    placeholder: hint,
    inputMode: key === "sourceUrl" ? "url" : "text",
    value: form[key] || "",
    onChange: event => setForm({
      ...form,
      [key]: event.target.value
    })
  }))), /*#__PURE__*/React.createElement("div", {
    className: "form-field"
  }, /*#__PURE__*/React.createElement("label", {
    className: "form-label",
    htmlFor: "field-rating"
  }, "Rating \u2014 out of 5"), /*#__PURE__*/React.createElement("div", {
    className: "bean-rating-row",
    style: {
      marginBottom: "10px"
    }
  }, /*#__PURE__*/React.createElement(BeanRating, {
    rating: form.rating,
    size: 22
  }), /*#__PURE__*/React.createElement("span", {
    className: "rating-num-display"
  }, ratingText(form.rating))), /*#__PURE__*/React.createElement("input", {
    id: "field-rating",
    type: "range",
    className: "rating-slider",
    min: 0,
    max: 5,
    step: 0.25,
    value: form.rating ?? 0,
    onChange: e => setForm({
      ...form,
      rating: parseFloat(e.target.value)
    })
  }), /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "btn-cancel",
    onClick: () => setForm({
      ...form,
      rating: null
    })
  }, "Mark unrated"), /*#__PURE__*/React.createElement("div", {
    className: "rating-scale-labels"
  }, /*#__PURE__*/React.createElement("span", {
    className: "rating-scale-label"
  }, "0"), /*#__PURE__*/React.createElement("span", {
    className: "rating-scale-label"
  }, "5"))), /*#__PURE__*/React.createElement("div", {
    className: "form-field"
  }, /*#__PURE__*/React.createElement("label", {
    className: "form-label",
    htmlFor: "field-instructions"
  }, "Brew Instructions"), /*#__PURE__*/React.createElement("textarea", {
    id: "field-instructions",
    className: "form-textarea",
    placeholder: "Grind size, water temp, bloom time, ratios, tasting notes...",
    value: form.instructions,
    onChange: e => setForm({
      ...form,
      instructions: e.target.value
    })
  }), supportsTimer(activeTab) && /*#__PURE__*/React.createElement(TimerPreview, {
    entry: form
  }))), /*#__PURE__*/React.createElement("div", {
    className: "form-actions"
  }, /*#__PURE__*/React.createElement("button", {
    className: "btn-cancel",
    onClick: closeForm
  }, "Cancel"), /*#__PURE__*/React.createElement("button", {
    className: "btn-save",
    disabled: formSaving,
    onClick: saveForm
  }, formSaving ? "Saving…" : editingId ? "Save Changes" : "Log Bean"))))));
}
const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(/*#__PURE__*/React.createElement(CoffeeLog, null));
