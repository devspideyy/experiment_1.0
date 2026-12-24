<h1 align="center"><img src="docs/banner.svg" width="100%" alt="LiveFlow"></h1>

<p align="center"><b>Talk through a process and watch an editable flowchart build itself, one sentence at a time.</b></p>

<p align="center">
  <a href="https://github.com/devspideyy/experiment_1.0/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/devspideyy/experiment_1.0/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="React 19" src="https://img.shields.io/badge/React-19-149eca">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-6-3178c6">
  <img alt="Runs offline" src="https://img.shields.io/badge/AI-offline%20%7C%20Ollama%20%7C%20cloud-6366f1">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-green"></a>
</p>

![LiveFlow building an order flowchart from four sentences](docs/demo.gif)

## Why

Most "text to diagram" tools redraw the whole chart after every change, so it jumps around and your manual edits are lost. LiveFlow sends each new sentence along with the **current chart** and gets back only a **small change**: add a step, add a branch or rename a box.

## Features

- **Voice or typing.** Speech uses the browser's built-in Web Speech API.
- **Branches from plain language.** "Check if payment is successful, then confirm the order, otherwise show an error" becomes a decision with Yes and No paths.
- **Three engines.** An instant rule-based engine that needs no setup, a local model through Ollama, or any OpenAI-compatible cloud API. If a model call fails, LiveFlow falls back to the rule-based engine.
- **Fully editable.** Drag, rename, connect or delete steps, switch between vertical and horizontal, and export as JSON.
- **Diff log.** See exactly what each sentence changed and how long it took.

## How it works

```mermaid
flowchart LR
  A[Voice or typed sentence] --> B{Engine}
  B --> C[Built-in rules]
  B --> D[Ollama, local]
  B --> E[Cloud model]
  C & D & E --> F["JSON diff<br/>new nodes, edges, updates"]
  F --> G[Patch the current graph]
  G --> H[Dagre layout]
  H --> I[React Flow canvas]
  I -- current graph --> B
```

Models sometimes return messy JSON, so replies are cleaned (markdown fences, trailing commas) and checked before they touch the graph. The design notes are in [ARCHITECTURE.md](ARCHITECTURE.md).

## Run it

Needs Node.js 22.18 or newer.

```bash
npm install
npm run dev       # http://localhost:5173
npm test          # sentence parsing and layout tests
```

It works straight away with the built-in engine. To use a local model, run `ollama pull qwen2.5:7b` and choose **Local Ollama** in the engine menu.

**Try saying:** "Customer places an order", then "Check if payment is successful, then confirm the order, otherwise show payment error", then "Pack the items".

## Project layout

```
src/services/diffEngine.ts     sentence to graph diff (rules, Ollama, cloud)
src/services/layoutEngine.ts   automatic layout and edge routing
src/hooks/                     speech recognition
src/components/                canvas nodes, console, diff log, settings
tests/                         parsing and layout tests
```

## Current limits

- Voice input depends on the browser. It works best in Chrome and Edge, and typing works everywhere.
- The built-in engine understands common English patterns, not free-form speech. Use a model for complex descriptions.
- A cloud API key is saved in your browser's local storage, so don't enter one on a shared computer.

## Author

Built by **Debaditya Majumder** ([@devspideyy](https://github.com/devspideyy)). Licensed under [MIT](LICENSE).
