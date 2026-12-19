// FocusLock website: release details, the "open this on your phone" hint, and the live download counter.
//
// The counter is one Cloud Firestore document, stats/downloads = { count, updatedAt }.
// Every open page listens to it, so the number changes for everyone the moment someone downloads.
// A browser adds 1 the first time it taps a Download button (remembered in localStorage),
// so the number is roughly "people who downloaded", not "taps on the button".
// firestore.rules only lets a visitor add exactly 1.

const FIREBASE_SDK = "https://www.gstatic.com/firebasejs/13.5.1";
// When the page is opened from this computer (localhost) or from the Android emulator (10.0.2.2),
// the counter uses the local Firestore emulator instead of the real one. See README.md.
const LOCAL_HOSTS = ["localhost", "127.0.0.1", "10.0.2.2"];
const COUNTED_KEY = "focuslock.download-counted";

let countDownload = null; // set once Firebase has loaded
let countPending = false; // a download tap that came before Firebase was ready

showDesktopHint();
loadRelease();
listenForDownloadTaps();
startCounter();

function showDesktopHint() {
  if (!/Android/i.test(navigator.userAgent)) {
    document.querySelector("[data-desktop-hint]")?.classList.add("show");
  }
}

/** Version, size and checksum come from downloads/latest.json, written by tool/release_website.sh. */
async function loadRelease() {
  try {
    const res = await fetch("downloads/latest.json", { cache: "no-store" });
    if (!res.ok) return;
    const r = await res.json();
    for (const el of document.querySelectorAll("[data-release-meta]")) {
      el.textContent = `Version ${r.version} · ${r.sizeMB} MB · Android ${r.minAndroid} or newer`;
    }
    if (r.file) {
      for (const a of document.querySelectorAll("[data-download]")) a.href = r.file;
    }
    if (r.sha256) {
      document.querySelector("[data-sha]").textContent = r.sha256;
      document.querySelector("[data-checksum]").hidden = false;
    }
  } catch (e) {
    console.warn("Couldn't load release details", e);
  }
}

function listenForDownloadTaps() {
  for (const a of document.querySelectorAll("[data-download]")) {
    a.addEventListener("click", () => {
      if (countDownload) send();
      else countPending = true; // counted as soon as Firebase has loaded
    });
  }
}

function send() {
  if (readFlag()) return; // this browser has already been counted
  writeFlag(true); // set first, so quick double taps count once
  countDownload().catch((e) => {
    console.warn("Couldn't count the download", e);
    writeFlag(false); // let the next tap try again
  });
}

async function startCounter() {
  try {
    const [{ initializeApp }, fs, { firebaseConfig }] = await Promise.all([
      import(`${FIREBASE_SDK}/firebase-app.js`),
      import(`${FIREBASE_SDK}/firebase-firestore.js`),
      import("./firebase-config.js"),
    ]);
    const local = LOCAL_HOSTS.includes(location.hostname);
    const app = initializeApp(local ? { ...firebaseConfig, projectId: "demo-focuslock" } : firebaseConfig);
    const db = fs.getFirestore(app);
    if (local) fs.connectFirestoreEmulator(db, location.hostname, 8080);

    const ref = fs.doc(db, "stats", "downloads");
    fs.onSnapshot(
      ref,
      (snap) => showCount(snap.exists() ? Number(snap.get("count")) || 0 : 0),
      (e) => console.warn("Download counter unavailable", e),
    );
    countDownload = () =>
      fs.setDoc(ref, { count: fs.increment(1), updatedAt: fs.serverTimestamp() }, { merge: true });
    if (countPending) send();
  } catch (e) {
    console.warn("Download counter unavailable", e);
  }
}

let shown = 0;

function showCount(n) {
  const box = document.querySelector("[data-counter]");
  const number = box.querySelector("[data-count]");
  const label = box.querySelector(".counter-label");
  box.hidden = false;
  if (n === 0) {
    number.hidden = true;
    label.innerHTML = "Be one of the first<br>to download";
    return;
  }
  number.hidden = false;
  label.innerHTML = n === 1 ? "download<br>and counting" : "downloads<br>and counting";

  const from = shown;
  shown = n;
  const fmt = (v) => v.toLocaleString("en");
  if (from === n || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    number.textContent = fmt(n);
    return;
  }
  const start = performance.now();
  const duration = 900;
  const tick = (t) => {
    const p = Math.min(1, (t - start) / duration);
    const eased = 1 - Math.pow(1 - p, 3);
    number.textContent = fmt(Math.round(from + (n - from) * eased));
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function readFlag() {
  try {
    return localStorage.getItem(COUNTED_KEY) !== null;
  } catch {
    return false;
  }
}

function writeFlag(on) {
  try {
    if (on) localStorage.setItem(COUNTED_KEY, new Date().toISOString());
    else localStorage.removeItem(COUNTED_KEY);
  } catch {
    // Storage blocked (some private modes): the tap is still counted, just not remembered.
  }
}
