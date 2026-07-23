# PowerBI Auto Refresher

Minimal Chrome extension that clicks a Power BI dashboard's refresh button on a repeating interval. No tracking, no external calls — everything runs locally.

## Features

- Click refresh button at a set interval (seconds / minutes / hours)
- Start / Stop from the popup
- Interval persists across browser restarts (`chrome.storage.local`)
- Reliable for long intervals (≥1 min) via `chrome.alarms`; best-effort sub-minute support via a self-healing timer chain

## Install (unpacked / dev mode)

1. Clone this repo: `git clone https://github.com/rahulps1000/powerbi-auto-refresher.git`
2. Open Chrome → `chrome://extensions`
3. Enable **Developer mode** (top right toggle)
4. Click **Load unpacked** → select the cloned folder
5. Pin the extension icon to the toolbar

## Usage

1. Open your Power BI dashboard tab (`https://app.powerbi.com/...`)
2. Click the extension icon
3. Set your interval, press **Start**
4. Keep the dashboard tab open. Press **Stop** anytime.

## How it works

- `content.js` runs on every `app.powerbi.com` page, clicks the refresh button
- `popup.js` saves your interval to `chrome.storage.local` and tells the background worker to start
- `background.js` (a Manifest V3 service worker):
  - Intervals ≥ 60s → native `chrome.alarms` (survives worker sleep, most reliable)
  - Intervals < 60s → a `setTimeout` chain, backed by a 1-minute heartbeat alarm that restarts the chain if Chrome recycles the worker
  - On each tick, it sends a `CLICK_REFRESH` message to the content script on the active tab

## Limitations

- Sub-minute intervals are best-effort — Chrome can suspend the service worker; the heartbeat self-heals but may introduce a few seconds of drift
- Targets a single tab (the one active when you press Start)
- Button ID is hardcoded in `content.js` at build time, not editable from the popup (no button picker UI yet — good first contribution!)

## Contributing

PRs welcome. Ideas: element picker (click-to-select instead of typing an ID), multi-tab support, refresh-success detection instead of blind interval clicking.

## License

MIT
