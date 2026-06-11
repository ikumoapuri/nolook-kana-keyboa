const textOut = document.querySelector("#textOut");
const statusEl = document.querySelector("#status");
const keys = Array.from(document.querySelectorAll(".key"));
const modeButtons = Array.from(document.querySelectorAll(".mode"));
const installTip = document.querySelector("#installTip");
const shareBtn = document.querySelector("#shareBtn");
const STORAGE_KEY = "nolook-kana-draft";
const MODE_KEY = "nolook-kana-mode";
const TIP_KEY = "nolook-kana-install-tip-closed";

let mode = "kana";
let active = new Map();
let pendingConsonant = null;
let pendingDakuten = false;
let pendingSmall = false;
let repeatTimer = null;
let saveTimer = null;

const kanaMap = {
  "": { a: "あ", i: "い", u: "う", e: "え", o: "お", nn: "ん" },
  k: { a: "か", i: "き", u: "く", e: "け", o: "こ" },
  s: { a: "さ", i: "し", u: "す", e: "せ", o: "そ" },
  t: { a: "た", i: "ち", u: "つ", e: "て", o: "と" },
  n: { a: "な", i: "に", u: "ぬ", e: "ね", o: "の" },
  h: { a: "は", i: "ひ", u: "ふ", e: "へ", o: "ほ" },
  m: { a: "ま", i: "み", u: "む", e: "め", o: "も" },
  y: { a: "や", i: "い", u: "ゆ", e: "え", o: "よ" },
  r: { a: "ら", i: "り", u: "る", e: "れ", o: "ろ" }
};

const latinMap = {
  "": { a: "a", i: "i", u: "u", e: "e", o: "o", nn: "n" },
  k: { a: "ka", i: "ki", u: "ku", e: "ke", o: "ko" },
  s: { a: "sa", i: "shi", u: "su", e: "se", o: "so" },
  t: { a: "ta", i: "chi", u: "tsu", e: "te", o: "to" },
  n: { a: "na", i: "ni", u: "nu", e: "ne", o: "no" },
  h: { a: "ha", i: "hi", u: "fu", e: "he", o: "ho" },
  m: { a: "ma", i: "mi", u: "mu", e: "me", o: "mo" },
  y: { a: "ya", i: "yi", u: "yu", e: "ye", o: "yo" },
  r: { a: "ra", i: "ri", u: "ru", e: "re", o: "ro" }
};

const dakutenMap = {
  か: "が", き: "ぎ", く: "ぐ", け: "げ", こ: "ご",
  さ: "ざ", し: "じ", す: "ず", せ: "ぜ", そ: "ぞ",
  た: "だ", ち: "ぢ", つ: "づ", て: "で", と: "ど",
  は: "ば", ひ: "び", ふ: "ぶ", へ: "べ", ほ: "ぼ"
};

const smallMap = {
  あ: "ぁ", い: "ぃ", う: "ぅ", え: "ぇ", お: "ぉ",
  や: "ゃ", ゆ: "ゅ", よ: "ょ", つ: "っ"
};

function vibrate(pattern) {
  if ("vibrate" in navigator) navigator.vibrate(pattern);
}

function setStatus(message) {
  statusEl.textContent = message;
}

function scheduleSave() {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    localStorage.setItem(STORAGE_KEY, textOut.value);
    setStatus(textOut.value ? "自動保存済み" : "準備OK");
  }, 350);
}

function insertText(value) {
  const start = textOut.selectionStart;
  const end = textOut.selectionEnd;
  const before = textOut.value.slice(0, start);
  const after = textOut.value.slice(end);
  textOut.value = before + value + after;
  const next = start + value.length;
  textOut.setSelectionRange(next, next);
  textOut.focus({ preventScroll: true });
  scheduleSave();
}

function removeText() {
  const start = textOut.selectionStart;
  const end = textOut.selectionEnd;
  if (start !== end) {
    textOut.value = textOut.value.slice(0, start) + textOut.value.slice(end);
    textOut.setSelectionRange(start, start);
    scheduleSave();
    return;
  }
  if (start > 0) {
    textOut.value = textOut.value.slice(0, start - 1) + textOut.value.slice(start);
    textOut.setSelectionRange(start - 1, start - 1);
    scheduleSave();
  }
}

function transformKana(char) {
  if (pendingDakuten && dakutenMap[char]) char = dakutenMap[char];
  if (pendingSmall && smallMap[char]) char = smallMap[char];
  pendingDakuten = false;
  pendingSmall = false;
  updateCommandState();
  return char;
}

function compose(consonant, vowel) {
  const table = mode === "kana" ? kanaMap : latinMap;
  let value = table[consonant]?.[vowel] ?? table[""][vowel] ?? "";
  if (mode === "kana") value = transformKana(value);
  insertText(value);
  pendingConsonant = null;
  markPending();
  setStatus(`${labelFor(consonant)} + ${vowel.toUpperCase()} = ${value}`);
  vibrate([18, 18, 22]);
}

function labelFor(consonant) {
  return consonant ? consonant.toUpperCase() : "Ø";
}

function updateCommandState() {
  document.querySelector('[data-value="dakuten"]').classList.toggle("is-pending", pendingDakuten);
  document.querySelector('[data-value="small"]').classList.toggle("is-pending", pendingSmall);
}

function markPending() {
  keys.filter((key) => key.dataset.kind === "consonant").forEach((key) => {
    key.classList.toggle(
      "is-pending",
      key.dataset.value === pendingConsonant
    );
  });
}

function runCommand(command) {
  if (command === "backspace") {
    removeText();
    setStatus("1文字削除");
    vibrate(28);
  }
  if (command === "space") {
    insertText(" ");
    setStatus("スペース");
    vibrate(18);
  }
  if (command === "dakuten") {
    pendingDakuten = !pendingDakuten;
    setStatus(pendingDakuten ? "次のかなに濁点" : "濁点解除");
    vibrate([18, 20, 18]);
  }
  if (command === "small") {
    pendingSmall = !pendingSmall;
    setStatus(pendingSmall ? "次のかなを小文字化" : "小文字解除");
    vibrate([14, 18, 14]);
  }
  updateCommandState();
}

function handleTap(kind, value) {
  if (kind === "command") {
    runCommand(value);
    return;
  }

  if (kind === "consonant") {
    pendingConsonant = value;
    markPending();
    setStatus(`${labelFor(value)} を保持。母音を押すと入力`);
    vibrate(16);
    return;
  }

  if (kind === "vowel") {
    compose(pendingConsonant ?? "", value);
  }
}

function activeChord() {
  const entries = Array.from(active.values());
  const consonant = entries.find((entry) => entry.kind === "consonant");
  const vowel = entries.find((entry) => entry.kind === "vowel");
  return consonant && vowel ? { consonant, vowel } : null;
}

function maybeChord() {
  const chord = activeChord();
  if (!chord || chord.consonant.used || chord.vowel.used) return;
  chord.consonant.used = true;
  chord.vowel.used = true;
  compose(chord.consonant.value, chord.vowel.value);
}

function keyFromEvent(event) {
  return event.target.closest(".key");
}

keys.forEach((key) => {
  key.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    key.setPointerCapture(event.pointerId);
    key.classList.add("is-down");
    const entry = {
      key,
      kind: key.dataset.kind,
      value: key.dataset.value,
      x: event.clientX,
      y: event.clientY,
      used: false,
      started: performance.now()
    };
    active.set(event.pointerId, entry);
    maybeChord();

    if (entry.kind === "command" && entry.value === "backspace") {
      repeatTimer = window.setTimeout(() => {
        repeatTimer = window.setInterval(removeText, 75);
        vibrate([35, 20, 35]);
      }, 430);
    }
  });

  key.addEventListener("pointermove", (event) => {
    const entry = active.get(event.pointerId);
    if (!entry || entry.used) return;
    const dx = event.clientX - entry.x;
    const dy = event.clientY - entry.y;
    if (Math.abs(dx) < 46 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
    entry.used = true;
    if (dx < 0) {
      removeText();
      setStatus("スワイプ左: 削除");
      vibrate(30);
    } else {
      insertText(" ");
      setStatus("スワイプ右: 空白");
      vibrate(18);
    }
  });

  key.addEventListener("pointerup", finishPointer);
  key.addEventListener("pointercancel", finishPointer);
});

function finishPointer(event) {
  const key = keyFromEvent(event);
  const entry = active.get(event.pointerId);
  if (!entry) return;
  if (key) key.classList.remove("is-down");
  window.clearTimeout(repeatTimer);
  window.clearInterval(repeatTimer);
  repeatTimer = null;

  const held = performance.now() - entry.started;
  if (!entry.used && held > 520 && entry.kind !== "command") {
    setStatus(`${labelFor(entry.value)} の位置を確認`);
    vibrate([45, 30, 45]);
    entry.used = true;
  }

  if (!entry.used) handleTap(entry.kind, entry.value);
  active.delete(event.pointerId);
}

modeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    mode = button.dataset.mode;
    modeButtons.forEach((item) => item.classList.toggle("is-active", item === button));
    localStorage.setItem(MODE_KEY, mode);
    setStatus(mode === "kana" ? "かな入力" : "英字ローマ字入力");
    vibrate(16);
  });
});

document.querySelector("#copyBtn").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(textOut.value);
    setStatus("コピーしました");
  } catch {
    textOut.select();
    setStatus("テキストを選択しました");
  }
});

document.querySelector("#clearBtn").addEventListener("click", () => {
  textOut.value = "";
  localStorage.removeItem(STORAGE_KEY);
  pendingConsonant = null;
  pendingDakuten = false;
  pendingSmall = false;
  markPending();
  updateCommandState();
  setStatus("消去しました");
});

shareBtn.addEventListener("click", async () => {
  const text = textOut.value.trim();
  if (!text) {
    setStatus("共有する文章がありません");
    return;
  }
  if (navigator.share) {
    try {
      await navigator.share({ text });
      setStatus("共有しました");
      return;
    } catch (error) {
      if (error.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    setStatus("共有できないためコピーしました");
  } catch {
    textOut.select();
    setStatus("テキストを選択しました");
  }
});

document.addEventListener("contextmenu", (event) => event.preventDefault());
textOut.addEventListener("focus", () => {
  if (window.visualViewport) {
    setTimeout(() => window.scrollTo(0, 0), 0);
  }
});

textOut.addEventListener("input", scheduleSave);

function restoreState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  const savedMode = localStorage.getItem(MODE_KEY);
  if (saved) {
    textOut.value = saved;
    setStatus("前回の文章を復元しました");
  }
  if (savedMode && savedMode !== mode) {
    mode = savedMode;
    modeButtons.forEach((item) => item.classList.toggle("is-active", item.dataset.mode === mode));
  }
}

function showInstallTip() {
  const isStandalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  if (!installTip || isStandalone || localStorage.getItem(TIP_KEY)) return;
  window.setTimeout(() => {
    installTip.hidden = false;
  }, 900);
}

document.querySelector("#installClose").addEventListener("click", () => {
  localStorage.setItem(TIP_KEY, "1");
  installTip.hidden = true;
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      setStatus("オフライン準備は未完了");
    });
  });
}

restoreState();
showInstallTip();
