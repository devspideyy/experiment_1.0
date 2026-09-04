# Speech → Live Editable Flowchart — Architecture & Build Plan

## 1. Overview

This project converts live spoken (or typed) process descriptions into an auto-generated, editable flowchart in real time. A user talks through a workflow ("first the user logs in, then if they're new we send a verification email..."), and the system incrementally builds a node-and-edge diagram on screen as they speak, rather than waiting for a full transcript and generating everything at once.

The core technical bet is an **incremental diff pipeline**: each new sentence is sent to an LLM along with the *current graph state*, and the model returns a small patch (add node, add edge, mark as decision branch) rather than regenerating the whole graph from scratch. This keeps the diagram feeling "alive" instead of jumping or flickering, and is the main thing that separates this from a naive "record everything, summarize into one diagram at the end" build.

Because similar shipped products exist (SketchPilot, MindMesh, Lucidchart AI), the honest differentiators for this build are: (1) fully local LLM inference for privacy/offline reliability, (2) a lightweight from-scratch implementation buildable in a single hackathon session, and (3) a live demo format that invites the judge to talk at it directly.

## 2. High-Level Architecture

```
┌─────────────┐   audio    ┌──────────────────┐   text chunk   ┌────────────────────┐
│  Microphone  │ ─────────▶│  Speech-to-Text   │──────────────▶│  Sentence Buffer /  │
│  (or typed   │           │  (Web Speech API  │                │  Chunker            │
│   fallback)  │           │   or Whisper)      │                └──────────┬─────────┘
└─────────────┘           └──────────────────┘                            │
                                                                            ▼
                                                              ┌────────────────────────┐
                                                              │  Diff-Extraction LLM   │
                                                              │  (local via Ollama, or │
                                                              │  cloud fallback)        │
                                                              │  Input: chunk + current │
                                                              │  graph state (JSON)     │
                                                              │  Output: graph diff     │
                                                              │  (JSON patch)           │
                                                              └──────────┬─────────────┘
                                                                         │
                                                                         ▼
                                                              ┌────────────────────────┐
                                                              │  Graph State Manager    │
                                                              │  (in-memory JS object:  │
                                                              │  nodes[], edges[])      │
                                                              │  Applies patch, keeps   │
                                                              │  single source of truth │
                                                              └──────────┬─────────────┘
                                                                         │
                                                                         ▼
                                                              ┌────────────────────────┐
                                                              │  Layout Engine          │
                                                              │  (Dagre.js / ELK.js)    │
                                                              │  Computes x/y positions │
                                                              └──────────┬─────────────┘
                                                                         │
                                                                         ▼
                                                              ┌────────────────────────┐
                                                              │  Render Layer           │
                                                              │  (React Flow)           │
                                                              │  Draggable/editable     │
                                                              │  nodes and edges        │
                                                              └────────────────────────┘
```

## 3. Component Breakdown

### 3.1 Speech Input Layer
- **Primary**: Browser `Web Speech API` (`SpeechRecognition`) for zero-setup, streaming, free transcription with interim + final results.
- **Fallback**: A "typed mode" text input box that feeds the exact same downstream pipeline. This is mandatory, not optional — live mic/wifi failure during a demo is the single most common hackathon failure mode.
- Output: a stream of text chunks, split on natural pause boundaries or sentence-final punctuation.

### 3.2 Sentence Buffer / Chunker
- Accumulates interim speech results until a pause or sentence boundary is detected.
- Debounces rapid-fire partial updates so the LLM isn't called on every single word.
- Each finalized chunk is pushed downstream as one unit of work.

### 3.3 Diff-Extraction LLM (the core engine)
- **Input**: the new text chunk + the current graph state (a compact JSON summary of existing node labels/ids and edges).
- **Output**: a strict JSON diff object, e.g.:
  ```json
  {
    "new_nodes": [{"id": "n3", "label": "Send verification email", "type": "process"}],
    "new_edges": [{"from": "n2", "to": "n3", "condition": "if new user"}],
    "updates": []
  }
  ```
- **Model choice**:
  - Local: Ollama running Llama 3.1 8B or Qwen2.5 7B (Qwen tends to hold JSON schema more reliably at small size).
  - Cloud fallback: any strong instruction-following model with JSON mode, used only if local inference proves too slow/unreliable during testing.
- Prompting must force strict JSON-only output with no preamble, and should include 2–3 few-shot examples of chunk → diff to stabilize small-model behavior.

### 3.4 Graph State Manager
- A single in-memory JS object (`{ nodes: [], edges: [] }`) acting as the source of truth.
- Applies each incoming diff: merges new nodes/edges, updates existing node labels if the model flags a correction, never silently drops user-made manual edits.
- Emits state changes to the render layer via React state/context.

### 3.5 Layout Engine
- **Dagre.js** (simplest integration with React Flow) auto-computes hierarchical x/y positions whenever new nodes/edges are added, so the user never has to manually arrange anything.
- Re-layout runs only on the affected subgraph region where possible, to avoid the whole diagram jumping around on every update.

### 3.6 Render Layer
- **React Flow** for the canvas: gives draggable nodes, editable labels, and zoom/pan out of the box, which would otherwise consume hours to hand-build in raw SVG/D3.
- Decision points render as diamond nodes; process steps as rectangles; start/end as rounded terminals.
- A subtle "thinking" pulse indicator shows on the last-updated node while waiting on an LLM response, so latency doesn't read as a bug.

## 4. Tech Stack Summary

| Layer | Tool |
|---|---|
| Speech-to-text | Web Speech API (browser native) |
| Frontend framework | React |
| Diagram rendering | React Flow |
| Auto-layout | Dagre.js |
| LLM inference (local) | Ollama + Llama 3.1 8B or Qwen2.5 7B |
| LLM inference (fallback) | Cloud LLM API with JSON mode |
| State management | React state/context (no backend needed for a single-session demo) |

## 5. End-to-End Build Process (Antigravity)

1. **Scaffold the project** in Antigravity: a React app with React Flow and Dagre installed.
2. **Speech capture module**: implement `SpeechRecognition` wrapper with interim/final result handling, plus a typed-mode toggle sharing the same output interface.
3. **Design the diff JSON schema** and hand-write 4–5 test transcript chunks; iterate the LLM prompt against them until output is consistently valid JSON.
4. **Set up Ollama locally**, pull the chosen model ahead of time (not on event wifi), and wire a local inference call matching the same interface as the cloud fallback so switching is a one-line change.
5. **Graph state manager**: implement the patch-apply logic (add/update nodes and edges, ignore duplicates, preserve manual drag positions across re-layouts).
6. **Wire Dagre layout** to recompute positions on state change and feed coordinates into React Flow.
7. **Connect the full pipeline**: speech/typed chunk → LLM call → diff → state update → re-render, with a visible loading indicator during the LLM call.
8. **Add manual editing affordances**: rename a node, delete a node/edge, manually redraw a connection — all via React Flow's built-in interaction handlers.
9. **Stress-test with a live spoken run-through** of a real process, refining prompt/schema for the phrasing patterns that actually come up.
10. **Prepare the offline fallback path**: verify the whole pipeline works with wifi disabled, using only local inference.
11. **Rehearse the demo**: open by speaking a process aloud with no explanation, let the diagram build, then explain the incremental-diff mechanism afterward.

## 6. Risks & Mitigations

- **Local model produces malformed JSON** → strict schema + few-shot prompt + a JSON-repair pass (retry with "your last output was invalid JSON, return only valid JSON") before falling back to cloud.
- **Latency makes the demo feel sluggish** → keep the "thinking" indicator visible and keep chunk size small so partial progress is always visible.
- **Speech recognition mishears technical terms** → typed-mode fallback covers this live if needed.
- **Layout jumps jarringly on updates** → constrain Dagre re-layout to only the newly affected region where feasible, or accept minor repositioning as a known tradeoff and mention it plainly if asked.
