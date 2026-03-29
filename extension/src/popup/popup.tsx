import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'

function Popup() {
  const [setupComplete, setSetupComplete] = useState<boolean | null>(null)
  const [backendUrl, setBackendUrl] = useState('http://localhost:3000')

  useEffect(() => {
    chrome.storage.local.get(['setupComplete', 'backendUrl'], (items) => {
      setSetupComplete(!!items.setupComplete)
      if (items.backendUrl) setBackendUrl(items.backendUrl)
    })
  }, [])

  function openSidebar() {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs[0]
      if (tab?.id) {
        chrome.sidePanel.open({ tabId: tab.id })
        window.close()
      }
    })
  }

  function saveBackendUrl(url: string) {
    chrome.storage.local.set({ backendUrl: url })
    setBackendUrl(url)
  }

  return (
    <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <span style={{ fontSize: 16 }}>✦</span>
        <strong style={{ fontSize: 14 }}>Reflective</strong>
      </div>

      {setupComplete === false && (
        <p style={{ fontSize: 12, color: '#6B6A65', margin: 0 }}>
          Click "Open Reflective" to set up your Notion workspace.
        </p>
      )}

      <button
        onClick={openSidebar}
        style={{
          background: '#7C6FF7',
          color: '#fff',
          border: 'none',
          borderRadius: 8,
          padding: '8px 12px',
          fontSize: 13,
          cursor: 'pointer',
          fontWeight: 500,
        }}
      >
        Open Reflective →
      </button>

      <details style={{ fontSize: 11 }}>
        <summary style={{ cursor: 'pointer', color: '#6B6A65' }}>Advanced</summary>
        <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <label style={{ color: '#6B6A65' }}>Backend URL</label>
          <input
            type="text"
            value={backendUrl}
            onChange={(e) => saveBackendUrl(e.target.value)}
            style={{
              fontSize: 11,
              padding: '4px 6px',
              borderRadius: 4,
              border: '1px solid rgba(107,106,101,0.3)',
              background: '#fff',
            }}
          />
        </div>
      </details>
    </div>
  )
}

const root = document.getElementById('popup-root')
if (root) {
  createRoot(root).render(<Popup />)
}
