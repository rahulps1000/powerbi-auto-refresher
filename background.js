const REFRESH_ALARM = "refreshAlarm";
const HEARTBEAT_ALARM = "heartbeatAlarm";
const HEARTBEAT_MIN_INTERVAL = 1; // chrome.alarms minimum granularity, in minutes

let shortIntervalTimer = null; // used only for sub-60s intervals, while worker is alive

async function getState() {
  return chrome.storage.local.get([
    "intervalMs",
    "isRunning",
    "tabId",
    "lastRunAt",
  ]);
}

async function clickRefreshButton() {
  const state = await getState();
  if (!state.isRunning || !state.tabId) return;

  try {
    const tab = await chrome.tabs.get(state.tabId);
    if (!tab || !tab.url || !tab.url.includes("app.powerbi.com")) {
      console.warn(
        "PowerBI Auto Refresher: target tab no longer on app.powerbi.com, stopping.",
      );
      await stopRefresh();
      return;
    }

    await chrome.tabs.sendMessage(state.tabId, { type: "CLICK_REFRESH" });
    await chrome.storage.local.set({ lastRunAt: Date.now() });
  } catch (err) {
    console.error(
      "PowerBI Auto Refresher: failed to click refresh button.",
      err,
    );
  }
}

function clearShortTimer() {
  if (shortIntervalTimer) {
    clearTimeout(shortIntervalTimer);
    shortIntervalTimer = null;
  }
}

function scheduleShortChain(intervalMs) {
  clearShortTimer();
  const tick = async () => {
    await clickRefreshButton();
    const state = await getState();
    if (!state.isRunning) return;
    shortIntervalTimer = setTimeout(tick, intervalMs);
  };
  shortIntervalTimer = setTimeout(tick, intervalMs);
}

async function startRefresh() {
  const state = await getState();
  if (!state.isRunning || !state.intervalMs) return;

  await chrome.alarms.clear(REFRESH_ALARM);
  clearShortTimer();

  if (state.intervalMs >= 60000) {
    // Reliable path: native alarms, survives worker sleep.
    chrome.alarms.create(REFRESH_ALARM, {
      periodInMinutes: state.intervalMs / 60000,
    });
  } else {
    // Sub-minute path: setTimeout chain while worker is alive.
    scheduleShortChain(state.intervalMs);
  }

  // Heartbeat keeps the worker waking up periodically as a safety net,
  // so the short-interval chain (or a missed alarm) can self-heal.
  chrome.alarms.create(HEARTBEAT_ALARM, {
    periodInMinutes: HEARTBEAT_MIN_INTERVAL,
  });
}

async function stopRefresh() {
  await chrome.alarms.clear(REFRESH_ALARM);
  await chrome.alarms.clear(HEARTBEAT_ALARM);
  clearShortTimer();
  await chrome.storage.local.set({ isRunning: false });
}

chrome.runtime.onMessage.addListener((message) => {
  if (message.type === "START_REFRESH") startRefresh();
  if (message.type === "STOP_REFRESH") stopRefresh();
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === REFRESH_ALARM) {
    await clickRefreshButton();
  }
  if (alarm.name === HEARTBEAT_ALARM) {
    const state = await getState();
    if (!state.isRunning) {
      await stopRefresh();
      return;
    }
    // Self-heal: if this is a sub-minute job and the chain died
    // (worker was recycled), restart it.
    if (state.intervalMs < 60000 && !shortIntervalTimer) {
      scheduleShortChain(state.intervalMs);
    }
  }
});

// Resume on browser/worker restart if it was left running.
chrome.runtime.onStartup.addListener(async () => {
  const state = await getState();
  if (state.isRunning) startRefresh();
});
