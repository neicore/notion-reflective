# Reflective

A Chrome extension + Node.js backend that adds an AI journaling companion to your Notion sidebar.

## Prerequisites

- Node.js 20+
- pnpm (`npm install -g pnpm`)
- A Notion integration token ([create one here](https://www.notion.so/my-integrations))
- An Anthropic API key ([console.anthropic.com](https://console.anthropic.com))

## Setup

```bash
pnpm install
cp .env.example .env
```

Edit `.env`:

```
ANTHROPIC_API_KEY=sk-ant-...
PORT=3000
```

> The Notion token is entered via the extension popup on first launch — you don't need it in `.env`.

## Running locally

**Terminal 1 — start the server:**

```bash
pnpm dev
```

Starts the Express backend at `http://localhost:3000` with file watching.

**Terminal 2 — build the extension:**

```bash
pnpm --filter extension dev
```

Vite builds to `extension/dist/` and watches for changes.

## Load the extension in Chrome

1. Go to `chrome://extensions/`
2. Enable **Developer mode** (top right)
3. Click **Load unpacked**
4. Select `extension/dist/`

## First launch

1. Open any Notion page
2. Click the Reflective icon in your toolbar to open the sidebar
3. Paste your Notion integration token in the popup
4. Click **Set up workspace** — this creates your Journal Entries database, Mood Log, and a starter entry in Notion (~10 seconds)
5. Navigate to a journal entry and click **Analyze this entry**

## Stack

- Chrome Extension (Manifest V3, React + TypeScript, Vite, Tailwind)
- Node.js + Express (TypeScript, tsx)
- Anthropic Claude (`claude-sonnet-4-5`)
- Notion API (`@notionhq/client` v2)
- pnpm workspaces
