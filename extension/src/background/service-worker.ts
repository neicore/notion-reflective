// Open the side panel when the extension icon is clicked
chrome.action.onClicked.addListener((tab) => {
  if (tab.id) {
    chrome.sidePanel.open({ tabId: tab.id })
  }
})

// Store the backend URL and any auth tokens on install
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set({ backendUrl: 'http://localhost:3000' })
})

// Notify the sidebar whenever the active tab navigates to a new URL
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.url) {
    chrome.runtime.sendMessage({ type: 'PAGE_CHANGED', url: changeInfo.url }).catch(() => {
      // sidebar may not be open — ignore
    })
  }
})

// Return the current active tab URL (any page, not just Notion)
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'GET_ACTIVE_TAB_URL') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs[0]
      sendResponse({ url: tab?.url ?? null, tabId: tab?.id ?? null })
    })
    return true
  }
})
