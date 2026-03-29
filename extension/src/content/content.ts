// Injected into every Notion page.
// Listens for messages from the sidebar asking for the current page URL.

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'GET_PAGE_URL') {
    sendResponse({ url: window.location.href })
  }
  return true
})
