const REFRESH_BUTTON_ID = "reportAppBarRefreshBtn";

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "CLICK_REFRESH") {
    const btn = document.getElementById(REFRESH_BUTTON_ID);
    if (btn) {
      btn.click();
      sendResponse({ ok: true });
    } else {
      console.warn(
        `PowerBI Auto Refresher: button #${REFRESH_BUTTON_ID} not found on page.`,
      );
      sendResponse({ ok: false, reason: "not_found" });
    }
  }
  return true; // keep sendResponse alive for async
});
