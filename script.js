const rollGate = document.getElementById("roll-gate");
const rollBtn = document.getElementById("roll-btn");
const overlay = document.getElementById("cutscene-overlay");
const video = document.getElementById("cutscene-video");
const skipBtn = document.getElementById("skip-cutscene");
const replayBtn =
  document.getElementById("replay-cutscene-inline") ||
  document.getElementById("replay-cutscene");
const screenFade = document.getElementById("screen-fade");

const FIRST_ROLL_STORAGE_KEY =
  document.body.dataset.rollStorageKey || "aura_first_roll_completed";
const FADE_IN_MS = 900;
const FADE_OUT_MS = 950;

let isFirstRollLocked = false;
let isTransitioning = false;
let transitionTimer = null;

function wait(ms) {
  return new Promise((resolve) => {
    transitionTimer = window.setTimeout(resolve, ms);
  });
}

function clearTransitionTimer() {
  if (transitionTimer !== null) {
    window.clearTimeout(transitionTimer);
    transitionTimer = null;
  }
}

function setFade(active, durationMs) {
  if (!screenFade) return;
  screenFade.style.transitionDuration = `${durationMs}ms`;
  screenFade.classList.toggle("active", active);
}

function hasCompletedFirstRoll() {
  try {
    return window.localStorage.getItem(FIRST_ROLL_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function markFirstRollCompleted() {
  try {
    window.localStorage.setItem(FIRST_ROLL_STORAGE_KEY, "1");
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

async function openCutscene({ requireFullWatch }) {
  if (isTransitioning) return;
  isTransitioning = true;
  clearTransitionTimer();

  setFade(true, FADE_IN_MS);
  await wait(FADE_IN_MS);

  if (rollGate) rollGate.classList.add("hidden");
  document.body.classList.remove("roll-gate-active");

  isFirstRollLocked = requireFullWatch;
  if (overlay) {
    overlay.classList.toggle("first-roll-lock", requireFullWatch);
    overlay.classList.remove("hidden");
  }
  document.body.classList.add("cutscene-active");

  if (video) {
    video.currentTime = 0;
    video.muted = false;
    video.play().catch(() => {});
  }

  await wait(60);
  setFade(false, FADE_OUT_MS);
  await wait(FADE_OUT_MS);
  isTransitioning = false;
}

async function finishCutscene() {
  if (isTransitioning || !overlay || overlay.classList.contains("hidden")) return;
  isTransitioning = true;
  clearTransitionTimer();

  setFade(true, FADE_IN_MS);
  await wait(FADE_IN_MS);

  overlay.classList.add("hidden");
  overlay.classList.remove("first-roll-lock");
  document.body.classList.remove("cutscene-active");
  if (video) video.pause();

  if (isFirstRollLocked) {
    markFirstRollCompleted();
    isFirstRollLocked = false;
  }

  await wait(80);
  setFade(false, FADE_OUT_MS);
  await wait(FADE_OUT_MS);
  isTransitioning = false;
}

if (rollBtn) {
  rollBtn.addEventListener("click", () => {
    const firstTime = !hasCompletedFirstRoll();
    openCutscene({ requireFullWatch: firstTime });
  });
}

if (replayBtn) {
  replayBtn.addEventListener("click", () => {
    openCutscene({ requireFullWatch: false });
  });
}

if (skipBtn) {
  skipBtn.addEventListener("click", () => {
    if (isFirstRollLocked) return;
    finishCutscene();
  });
}

if (video) {
  video.addEventListener("ended", finishCutscene);
}

/* Expandable Stat Lightbox Modal */
const statToggle = document.getElementById("stat-toggle");
const statModal = document.getElementById("stat-modal");
const statModalClose = document.getElementById("stat-modal-close");

function openStatModal() {
  if (!statModal || !statToggle) return;
  statModal.classList.remove("hidden");
  statToggle.setAttribute("aria-expanded", "true");
}

function closeStatModal() {
  if (!statModal || !statToggle) return;
  statModal.classList.add("hidden");
  statToggle.setAttribute("aria-expanded", "false");
}

if (statToggle && statModal && statModalClose) {
  statToggle.addEventListener("click", openStatModal);
  statModalClose.addEventListener("click", closeStatModal);

  statModal.addEventListener("click", (event) => {
    if (event.target === statModal) {
      closeStatModal();
    }
  });
}

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;

  if (statModal && !statModal.classList.contains("hidden")) {
    closeStatModal();
    return;
  }

  if (overlay && !overlay.classList.contains("hidden") && !isFirstRollLocked) {
    finishCutscene();
  }
});

/* Collapsible Aura Sidebar Drawer */
const auraDrawerToggle = document.getElementById("aura-drawer-toggle");
const auraDrawer = document.getElementById("aura-drawer");
const auraDrawerBackdrop = document.getElementById("aura-drawer-backdrop");
const auraDrawerClose = document.getElementById("aura-drawer-close");

function setAuraDrawerOpen(open) {
  if (!auraDrawer || !auraDrawerBackdrop || !auraDrawerToggle) return;
  auraDrawer.classList.toggle("hidden", !open);
  auraDrawerBackdrop.classList.toggle("hidden", !open);
  auraDrawerToggle.setAttribute("aria-expanded", String(open));
  if (open) {
    auraDrawer.focus({ preventScroll: true });
  }
}

if (auraDrawerToggle && auraDrawer && auraDrawerBackdrop) {
  auraDrawerToggle.addEventListener("click", () => {
    const isOpen = auraDrawerToggle.getAttribute("aria-expanded") === "true";
    setAuraDrawerOpen(!isOpen);
  });

  auraDrawerBackdrop.addEventListener("click", () => setAuraDrawerOpen(false));

  if (auraDrawerClose) {
    auraDrawerClose.addEventListener("click", () => setAuraDrawerOpen(false));
  }

  auraDrawer.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setAuraDrawerOpen(false));
  });
}

/* Custom Theme Audio Player */
const themeAudio = document.getElementById("theme-audio");
const themePlayBtn = document.getElementById("theme-play-btn");
const themeMuteBtn = document.getElementById("theme-mute-btn");
const themeSeek = document.getElementById("theme-seek");
const themeTime = document.getElementById("theme-time");

if (themeAudio && themePlayBtn && themeMuteBtn && themeSeek && themeTime) {
  let isScrubbing = false;

  const formatTime = (seconds) => {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${String(secs).padStart(2, "0")}`;
  };

  const syncAudioUI = () => {
    const paused = themeAudio.paused;
    themePlayBtn.textContent = paused ? "Play" : "Pause";
    themePlayBtn.setAttribute("aria-label", paused ? "Play audio" : "Pause audio");

    themeMuteBtn.textContent = themeAudio.muted ? "Unmute" : "Mute";
    themeMuteBtn.setAttribute("aria-label", themeAudio.muted ? "Unmute audio" : "Mute audio");

    const duration = Number.isFinite(themeAudio.duration) ? themeAudio.duration : 0;
    themeSeek.max = String(duration);

    if (!isScrubbing) {
      themeSeek.value = String(themeAudio.currentTime || 0);
    }
    themeTime.textContent = `${formatTime(themeAudio.currentTime)} / ${formatTime(duration)}`;
  };

  themeAudio.addEventListener("loadedmetadata", syncAudioUI);
  themeAudio.addEventListener("durationchange", syncAudioUI);
  themeAudio.addEventListener("timeupdate", syncAudioUI);
  themeAudio.addEventListener("play", syncAudioUI);
  themeAudio.addEventListener("pause", syncAudioUI);
  themeAudio.addEventListener("volumechange", syncAudioUI);

  themeAudio.addEventListener("error", () => {
    const mediaError = themeAudio.error;
    themeTime.textContent = mediaError ? `Error ${mediaError.code}` : "Audio load error";
    themePlayBtn.disabled = true;
  });

  themePlayBtn.addEventListener("click", async () => {
    themePlayBtn.disabled = false;
    if (themeAudio.paused) {
      try {
        if (themeAudio.readyState === 0) {
          themeAudio.load();
        }
        await themeAudio.play();
      } catch (err) {
        themeTime.textContent = "Playback blocked";
        console.error("Theme audio play() failed:", err);
      }
    } else {
      themeAudio.pause();
    }
  });

  themeMuteBtn.addEventListener("click", () => {
    themeAudio.muted = !themeAudio.muted;
    syncAudioUI();
  });

  themeSeek.addEventListener("pointerdown", () => {
    isScrubbing = true;
  });

  themeSeek.addEventListener("input", () => {
    const duration = Number.isFinite(themeAudio.duration) ? themeAudio.duration : 0;
    themeTime.textContent = `${formatTime(Number(themeSeek.value))} / ${formatTime(duration)}`;
  });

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

/* Ability Tabs (pages that have [data-skill-tab]) */
const skillTabs = Array.from(document.querySelectorAll("[data-skill-tab]"));
const skillPanels = Array.from(document.querySelectorAll("[data-skill-panel]"));

skillTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    const targetId = tab.getAttribute("data-skill-tab");

    skillTabs.forEach((btn) => {
      const active = btn === tab;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });

    skillPanels.forEach((panel) => {
      const active = panel.getAttribute("data-skill-panel") === targetId;
      panel.classList.toggle("is-active", active);
      panel.hidden = !active;

      const vid = panel.querySelector("video");
      if (vid && !active) {
        vid.pause();
      }
    });
  });
});
