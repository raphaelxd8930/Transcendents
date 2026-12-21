const FADE_IN_MS = 900;
const FADE_OUT_MS = 950;
const FIRST_ROLL_KEY =
  document.body.dataset.rollStorageKey || "aura_first_roll_completed";

const rollGate = document.getElementById("roll-gate");
const rollBtn = document.getElementById("roll-btn");
const overlay = document.getElementById("cutscene-overlay");
const video = document.getElementById("cutscene-video");
const skipBtn = document.getElementById("skip-cutscene");
const replayBtn =
  document.getElementById("replay-cutscene-inline") ||
  document.getElementById("replay-cutscene");
const screenFade = document.getElementById("screen-fade");

const auraToggle = document.getElementById("aura-drawer-toggle");
const auraDrawer = document.getElementById("aura-drawer");
const auraBackdrop = document.getElementById("aura-drawer-backdrop");
const auraClose = document.getElementById("aura-drawer-close");

const statToggle = document.getElementById("stat-toggle");
const statModal = document.getElementById("stat-modal");
const statClose = document.getElementById("stat-modal-close");

const themeAudio = document.getElementById("theme-audio");
const themePlayBtn = document.getElementById("theme-play-btn");
const themeMuteBtn = document.getElementById("theme-mute-btn");
const themeSeek = document.getElementById("theme-seek");
const themeTime = document.getElementById("theme-time");

let isFirstRollLocked = false;
let isTransitioning = false;
let transitionTimer = null;
let lastFocusedEl = null;

const wait = (ms) =>
  new Promise((resolve) => {
    window.clearTimeout(transitionTimer);
    transitionTimer = window.setTimeout(resolve, ms);
  });

const setFade = (active, durationMs) => {
  if (!screenFade) return;
  screenFade.style.transitionDuration = `${durationMs}ms`;
  screenFade.classList.toggle("active", active);
};

const readStorage = (key) => {
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
};

const writeStorage = (key) => {
  try {
    window.localStorage.setItem(key, "1");
  } catch {}
};

async function openCutscene({ requireFullWatch }) {
  if (isTransitioning) return;
  isTransitioning = true;
  try {
    setFade(true, FADE_IN_MS);
    await wait(FADE_IN_MS);

    rollGate?.classList.add("hidden");
    document.body.classList.remove("roll-gate-active");

    isFirstRollLocked = requireFullWatch;
    overlay?.classList.toggle("first-roll-lock", requireFullWatch);
    overlay?.classList.remove("hidden");
    document.body.classList.add("cutscene-active");

    if (video) {
      video.currentTime = 0;
      video.muted = false;
      await video.play().catch(() => {});
    }

    await wait(60);
    setFade(false, FADE_OUT_MS);
    await wait(FADE_OUT_MS);
  } finally {
    isTransitioning = false;
  }
}

async function finishCutscene() {
  if (isTransitioning || !overlay || overlay.classList.contains("hidden"))
    return;
  isTransitioning = true;
  try {
    setFade(true, FADE_IN_MS);
    await wait(FADE_IN_MS);

    overlay.classList.add("hidden");
    overlay.classList.remove("first-roll-lock");
    document.body.classList.remove("cutscene-active");
    video?.pause();

    if (isFirstRollLocked) {
      writeStorage(FIRST_ROLL_KEY);
      isFirstRollLocked = false;
    }

    await wait(80);
    setFade(false, FADE_OUT_MS);
    await wait(FADE_OUT_MS);
  } finally {
    isTransitioning = false;
  }
}

rollBtn?.addEventListener("click", () =>
  openCutscene({ requireFullWatch: !readStorage(FIRST_ROLL_KEY) }),
);
replayBtn?.addEventListener("click", () =>
  openCutscene({ requireFullWatch: false }),
);
skipBtn?.addEventListener(
  "click",
  () => !isFirstRollLocked && finishCutscene(),
);
video?.addEventListener("ended", finishCutscene);

function setDrawerOpen(open) {
  if (!auraDrawer || !auraBackdrop || !auraToggle) return;
  if (open) lastFocusedEl = document.activeElement;
  auraDrawer.classList.toggle("hidden", !open);
  auraBackdrop.classList.toggle("hidden", !open);
  auraDrawer.setAttribute("aria-hidden", String(!open));
  auraToggle.setAttribute("aria-expanded", String(open));
  if (open) auraDrawer.focus({ preventScroll: true });
  else lastFocusedEl?.focus?.();
}

auraToggle?.addEventListener("click", () =>
  setDrawerOpen(auraToggle.getAttribute("aria-expanded") !== "true"),
);
auraBackdrop?.addEventListener("click", () => setDrawerOpen(false));
auraClose?.addEventListener("click", () => setDrawerOpen(false));
auraDrawer
  ?.querySelectorAll("a")
  .forEach((a) => a.addEventListener("click", () => setDrawerOpen(false)));

function setStatModalOpen(open) {
  if (!statModal || !statToggle) return;
  if (open) lastFocusedEl = document.activeElement;
  statModal.classList.toggle("hidden", !open);
  statModal.setAttribute("aria-hidden", String(!open));
  statToggle.setAttribute("aria-expanded", String(open));
  if (!open) lastFocusedEl?.focus?.();
}

statToggle?.addEventListener("click", () => setStatModalOpen(true));
statClose?.addEventListener("click", () => setStatModalOpen(false));
statModal?.addEventListener(
  "click",
  (e) => e.target === statModal && setStatModalOpen(false),
);

document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (statModal && !statModal.classList.contains("hidden"))
    return setStatModalOpen(false);
  if (auraDrawer && !auraDrawer.classList.contains("hidden"))
    return setDrawerOpen(false);
  if (overlay && !overlay.classList.contains("hidden") && !isFirstRollLocked)
    finishCutscene();
});

if (themeAudio && themePlayBtn && themeMuteBtn && themeSeek && themeTime) {
  let isScrubbing = false;
  const fmt = (s) =>
    !Number.isFinite(s) || s < 0
      ? "0:00"
      : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

  const syncAudioUI = () => {
    const duration = Number.isFinite(themeAudio.duration)
      ? themeAudio.duration
      : 0;
    themePlayBtn.textContent = themeAudio.paused ? "Play" : "Pause";
    themeMuteBtn.textContent = themeAudio.muted ? "Unmute" : "Mute";
    themeSeek.max = String(duration);
    if (!isScrubbing) themeSeek.value = String(themeAudio.currentTime || 0);
    themeTime.textContent = `${fmt(isScrubbing ? Number(themeSeek.value) : themeAudio.currentTime)} / ${fmt(duration)}`;
  };

  [
    "loadedmetadata",
    "durationchange",
    "timeupdate",
    "play",
    "pause",
    "volumechange",
  ].forEach((ev) => themeAudio.addEventListener(ev, syncAudioUI));
  themeAudio.addEventListener("error", () => {
    themeTime.textContent = themeAudio.error
      ? `Error ${themeAudio.error.code}`
      : "Audio load error";
    themePlayBtn.disabled = true;
  });

  themePlayBtn.addEventListener("click", async () => {
    themePlayBtn.disabled = false;
    if (!themeAudio.paused) return themeAudio.pause();
    if (themeAudio.readyState === 0) themeAudio.load();
    await themeAudio.play().catch(() => {
      themeTime.textContent = "Playback blocked";
    });
  });

  themeMuteBtn.addEventListener("click", () => {
    themeAudio.muted = !themeAudio.muted;
    syncAudioUI();
  });
  themeSeek.addEventListener("pointerdown", () => {
    isScrubbing = true;
  });
  themeSeek.addEventListener("input", syncAudioUI);
  themeSeek.addEventListener("change", () => {
    themeAudio.currentTime = Number(themeSeek.value);
    isScrubbing = false;
    syncAudioUI();
  });
  themeSeek.addEventListener("pointerup", () => {
    isScrubbing = false;
  });
  syncAudioUI();
}

const skillTabs = [...document.querySelectorAll("[data-skill-tab]")];
const skillPanels = [...document.querySelectorAll("[data-skill-panel]")];

skillTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    const target = tab.dataset.skillTab;
    skillTabs.forEach((btn) => {
      const active = btn === tab;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    skillPanels.forEach((panel) => {
      const active = panel.dataset.skillPanel === target;
      panel.classList.toggle("is-active", active);
      panel.hidden = !active;
      if (!active) panel.querySelector("video")?.pause();
    });
  });
});
