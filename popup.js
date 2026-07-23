const intervalValueEl = document.getElementById("intervalValue");
const intervalUnitEl = document.getElementById("intervalUnit");
const startBtn = document.getElementById("startBtn");
const stopBtn = document.getElementById("stopBtn");
const statusEl = document.getElementById("status");
const statusDot = document.getElementById("statusDot");

const UNIT_TO_MS = { sec: 1000, min: 60000, hour: 3600000 };

function setUiRunning(running) {
  startBtn.disabled = running;
  stopBtn.disabled = !running;
  intervalValueEl.disabled = running;
  intervalUnitEl.disabled = running;
  statusDot.classList.toggle("on", running);
}

function refreshStatusText(state) {
  if (!state.isRunning) {
    statusEl.textContent =
      "Idle. Set interval and press Start on your Power BI tab.";
    return;
  }
  const next = state.lastRunAt
    ? new Date(state.lastRunAt + state.intervalMs)
    : new Date(Date.now() + state.intervalMs);
  statusEl.textContent =
    `Running. Refreshing every ${intervalValueEl.value} ${intervalUnitEl.value}. ` +
    `Next click ~${next.toLocaleTimeString()}`;
}

// Load saved state on popup open
chrome.storage.local.get(
  ["intervalValue", "intervalUnit", "isRunning", "intervalMs", "lastRunAt"],
  (state) => {
    if (state.intervalValue) intervalValueEl.value = state.intervalValue;
    if (state.intervalUnit) intervalUnitEl.value = state.intervalUnit;
    setUiRunning(!!state.isRunning);
    refreshStatusText(state);
  },
);

startBtn.addEventListener("click", async () => {
  const intervalValue = Number(intervalValueEl.value);
  const intervalUnit = intervalUnitEl.value;

  if (!intervalValue || intervalValue <= 0) {
    statusEl.textContent = "Enter a valid interval.";
    return;
  }

  const intervalMs = intervalValue * UNIT_TO_MS[intervalUnit];

  const [activeTab] = await chrome.tabs.query({
    active: true,
    currentWindow: true,
  });
  if (
    !activeTab ||
    !activeTab.url ||
    !activeTab.url.includes("app.powerbi.com")
  ) {
    statusEl.textContent =
      "Open your Power BI dashboard tab first, then press Start.";
    return;
  }

  const state = {
    intervalValue,
    intervalUnit,
    intervalMs,
    isRunning: true,
    tabId: activeTab.id,
    lastRunAt: Date.now(),
  };

  chrome.storage.local.set(state, () => {
    chrome.runtime.sendMessage({ type: "START_REFRESH" });
    setUiRunning(true);
    refreshStatusText(state);
  });
});

stopBtn.addEventListener("click", () => {
  chrome.storage.local.set({ isRunning: false }, () => {
    chrome.runtime.sendMessage({ type: "STOP_REFRESH" });
    setUiRunning(false);
    statusEl.textContent = "Stopped.";
  });
});
