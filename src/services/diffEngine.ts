import type { CompactGraphState, GraphDiff, ProviderSettings, NodeType } from '../types/flowchart.ts';

const SYSTEM_PROMPT = `You are an expert flowchart design engine.
Your task is to incrementally expand an editable, beautiful flowchart based on a new spoken or typed sentence chunk and the current graph state.

OUTPUT FORMAT:
You must respond with ONLY a valid JSON object (no markdown, no backticks, no text before or after).
Schema:
{
  "summary": "Brief 3-5 word summary of change",
  "new_nodes": [
    { "id": "unique_id", "label": "Short, professional title-cased label (3-6 words)", "type": "process" | "decision" | "terminal" }
  ],
  "new_edges": [
    { "source": "source_id", "target": "target_id", "label": "Yes | No | optional condition" }
  ],
  "updates": [
    { "id": "existing_id", "label": "updated label", "type": "process" | "decision" | "terminal" }
  ],
  "deleted_node_ids": [],
  "deleted_edge_ids": []
}

GUIDELINES:
- Convert sentences into concise, action-oriented flowchart labels (e.g. "Send Verification OTP", "Validate Password", "Order Placed").
- Use "decision" for conditional branches and label outgoing edges "Yes" and "No".
- Use "terminal" for start triggers and terminal completions (e.g. "Start", "Success", "Failed", "Process Complete").
- Connect logically to the most recent relevant node.`;

const FEW_SHOT_EXAMPLES = `
EXAMPLE 1:
Input Chunk: "First the user submits their login form"
Current State: {"nodes":[],"edges":[]}
Diff Output:
{
  "summary": "Added login submission step",
  "new_nodes": [
    {"id": "n1", "label": "Submit Login Form", "type": "process"}
  ],
  "new_edges": [],
  "updates": []
}

EXAMPLE 2:
Input Chunk: "Then we check if password is valid, if yes redirect to dashboard, otherwise show error"
Current State: {"nodes":[{"id":"n1","label":"Submit Login Form","type":"process"}],"edges":[]}
Diff Output:
{
  "summary": "Added password verification branch",
  "new_nodes": [
    {"id": "n2", "label": "Password Valid?", "type": "decision"},
    {"id": "n3", "label": "Redirect to Dashboard", "type": "process"},
    {"id": "n4", "label": "Show Error Alert", "type": "process"}
  ],
  "new_edges": [
    {"source": "n1", "target": "n2"},
    {"source": "n2", "target": "n3", "label": "Yes"},
    {"source": "n2", "target": "n4", "label": "No"}
  ],
  "updates": []
}
`;

/**
 * Clean & Title-case labels into professional flowchart terminology
 */
export function formatFlowchartLabel(raw: string): string {
  let clean = raw
    .trim()
    .replace(/^[,.\s\-–—:]+|[,.\s\-–—:]+$/g, '')
    // remove common filler openings
    .replace(/^(first|firstly|then|next|after that|afterwards|and then|finally|lastly|now|please|we|user|system)\s+/i, '')
    .replace(/^(the\s+user\s+can|user\s+will|we\s+need\s+to|make\s+sure\s+to|start\s+by)\s+/i, '')
    .trim();

  if (!clean) return 'Process Step';

  // Capitalize first letter of each significant word
  const words = clean.split(/\s+/);
  if (words.length > 7) {
    // condense overly long sentences
    clean = words.slice(0, 6).join(' ') + '...';
  } else {
    clean = words
      .map((w, idx) => {
        const lower = w.toLowerCase();
        if (idx > 0 && ['to', 'of', 'in', 'on', 'for', 'and', 'the', 'a', 'an'].includes(lower)) {
          return lower;
        }
        return w.charAt(0).toUpperCase() + w.slice(1);
      })
      .join(' ');
  }

  return clean;
}

/**
 * Robust JSON extraction & repair
 */
export function extractAndParseJSON(rawText: string): GraphDiff {
  let cleaned = rawText.trim();

  // Strip markdown ```json ... ```
  const markdownMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (markdownMatch && markdownMatch[1]) {
    cleaned = markdownMatch[1].trim();
  }

  const startIdx = cleaned.indexOf('{');
  const endIdx = cleaned.lastIndexOf('}');
  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    cleaned = cleaned.substring(startIdx, endIdx + 1);
  }

  cleaned = cleaned.replace(/,\s*([}\]])/g, '$1');

  try {
    const parsed = JSON.parse(cleaned);
    return {
      summary: parsed.summary || 'Applied graph updates',
      new_nodes: Array.isArray(parsed.new_nodes) ? parsed.new_nodes : [],
      new_edges: Array.isArray(parsed.new_edges) ? parsed.new_edges : [],
      updates: Array.isArray(parsed.updates) ? parsed.updates : [],
      deleted_node_ids: Array.isArray(parsed.deleted_node_ids) ? parsed.deleted_node_ids : [],
      deleted_edge_ids: Array.isArray(parsed.deleted_edge_ids) ? parsed.deleted_edge_ids : [],
    };
  } catch {
    throw new Error(`Failed to parse LLM JSON response: ${rawText.slice(0, 150)}...`);
  }
}

/**
 * Where the next spoken step should attach.
 *
 * Normally that is the newest node. Right after an "if ... otherwise ..." sentence the newest
 * node is the "No" branch, but people carry on describing the main path, so use "Yes" instead.
 */
export function findContinuationNodeId(state: CompactGraphState): string | undefined {
  const last = state.nodes[state.nodes.length - 1];
  if (!last) return undefined;
  const noEdge = state.edges.find((e) => e.target === last.id && e.label === 'No');
  if (!noEdge) return last.id;
  const yesEdge = state.edges.find((e) => e.source === noEdge.source && e.label === 'Yes');
  return yesEdge ? yesEdge.target : last.id;
}

/**
 * Intelligent Built-in Offline Semantic Rule Engine
 * Produces crisp, professional flowcharts instantly without requiring any GPU or local LLM setup.
 */
export function parseChunkWithBuiltinEngine(
  chunk: string,
  currentState: CompactGraphState
): GraphDiff {
  const text = chunk.trim();
  const lower = text.toLowerCase();

  let nextIdCounter = currentState.nodes.length + 1;
  const generateId = () => {
    let id = `n${nextIdCounter}`;
    while (currentState.nodes.some((n) => n.id === id)) {
      nextIdCounter++;
      id = `n${nextIdCounter}`;
    }
    nextIdCounter++;
    return id;
  };

  const lastNode = currentState.nodes[currentState.nodes.length - 1];
  let lastNodeId = findContinuationNodeId(currentState);

  const newNodes: GraphDiff['new_nodes'] = [];
  const newEdges: GraphDiff['new_edges'] = [];
  const updates: GraphDiff['updates'] = [];

  // Check for rename / correction pattern: e.g. "actually rename last step to ..."
  if (/^(actually|rename|change|update)\b/i.test(lower)) {
    if (lastNode) {
      const cleanLabel = text
        .replace(/^(actually|rename|change|update)(\s+the)?(\s+last\s+step|\s+step|\s+node)?(\s+to)?/i, '')
        .trim();
      if (cleanLabel) {
        const formatted = formatFlowchartLabel(cleanLabel);
        updates.push({
          id: lastNode.id,
          label: formatted,
        });
        return {
          summary: `Updated step to "${formatted}"`,
          new_nodes: [],
          new_edges: [],
          updates,
        };
      }
    }
  }

  // Check for compound pattern: [Prior Step] -> [IF Condition -> THEN Action -> ELSE Action]
  // e.g. "Customer submits order, then check if in stock, if yes charge card, otherwise cancel"
  const compoundIfRegex = /^(.*?)(?:,\s*then\s+|\s+then\s+)?\b(?:check\s+if|verify\s+if|if)\s+([^,]+?)(?:,\s*then|\s+then|\?)\s+([^,]+?)(?:,\s*(?:otherwise|else)\s+(.+)|$)/i;
  const compoundMatch = text.match(compoundIfRegex);

  if (compoundMatch) {
    const priorPart = compoundMatch[1]?.trim();
    const conditionPart = compoundMatch[2]?.trim();
    const thenPart = compoundMatch[3]?.trim();
    const elsePart = compoundMatch[4]?.trim();

    // If there is a prior step described before the if check
    if (priorPart && priorPart.length > 3 && !/^(check|if|verify)\b/i.test(priorPart)) {
      const priorId = generateId();
      newNodes.push({
        id: priorId,
        label: formatFlowchartLabel(priorPart),
        type: 'process',
      });
      if (lastNodeId) {
        newEdges.push({ source: lastNodeId, target: priorId });
      }
      lastNodeId = priorId;
    }

    // Decision Node
    const decisionId = generateId();
    let decisionLabel = formatFlowchartLabel(conditionPart);
    if (!decisionLabel.endsWith('?')) decisionLabel += '?';

    newNodes.push({
      id: decisionId,
      label: decisionLabel,
      type: 'decision',
    });

    if (lastNodeId) {
      newEdges.push({ source: lastNodeId, target: decisionId });
    }

    // THEN Branch (Yes)
    const thenId = generateId();
    const isThenTerminal = isTerminalLabel(thenPart);
    newNodes.push({
      id: thenId,
      label: formatFlowchartLabel(thenPart),
      type: isThenTerminal ? 'terminal' : 'process',
    });
    newEdges.push({
      source: decisionId,
      target: thenId,
      label: 'Yes',
      condition: 'Yes',
    });

    // ELSE Branch (No)
    if (elsePart) {
      const elseId = generateId();
      const isElseTerminal = isTerminalLabel(elsePart);
      newNodes.push({
        id: elseId,
        label: formatFlowchartLabel(elsePart),
        type: isElseTerminal ? 'terminal' : 'process',
      });
      newEdges.push({
        source: decisionId,
        target: elseId,
        label: 'No',
        condition: 'No',
      });
    }

    return {
      summary: `Created decision "${decisionLabel}" with branches`,
      new_nodes: newNodes,
      new_edges: newEdges,
      updates: [],
    };
  }

  // Standalone simple decision check: e.g. "Check if user is verified" or "Is stock available?"
  if (/^(check if|verify if|is |does |are |can )\b/i.test(lower) || text.endsWith('?')) {
    const decisionId = generateId();
    let decisionLabel = formatFlowchartLabel(text);
    if (!decisionLabel.endsWith('?')) decisionLabel += '?';

    newNodes.push({
      id: decisionId,
      label: decisionLabel,
      type: 'decision',
    });

    if (lastNodeId) {
      newEdges.push({ source: lastNodeId, target: decisionId });
    }

    return {
      summary: `Added decision check "${decisionLabel}"`,
      new_nodes: newNodes,
      new_edges: newEdges,
      updates: [],
    };
  }

  // Multi-step sequential breakdown
  // Splits on natural boundaries: "and then", "then", "after that", "followed by", "next"
  const rawParts = text
    .split(/\b(?:and\s+then|then|after\s+that|next|followed\s+by)\b/i)
    .map((s) => s.trim().replace(/^[,.\s\-–—:]+|[,.\s\-–—:]+$/g, ''))
    .filter((s) => s.length > 2);

  const stepsToProcess = rawParts.length > 0 ? rawParts : [text];
  let currentParentId = lastNodeId;

  for (const step of stepsToProcess) {
    const formattedLabel = formatFlowchartLabel(step);
    if (!formattedLabel) continue;

    const isTerminal = isTerminalLabel(step);
    const isStart = currentState.nodes.length === 0 && newNodes.length === 0 && /^(start|begin|incoming|trigger)/i.test(step);
    const stepType: NodeType = isTerminal ? 'terminal' : isStart ? 'terminal' : 'process';

    const nodeId = generateId();
    newNodes.push({
      id: nodeId,
      label: formattedLabel,
      type: stepType,
    });

    if (currentParentId) {
      newEdges.push({
        source: currentParentId,
        target: nodeId,
      });
    }

    currentParentId = nodeId;
  }

  return {
    summary: `Added ${newNodes.length} step${newNodes.length > 1 ? 's' : ''}`,
    new_nodes: newNodes,
    new_edges: newEdges,
    updates: [],
  };
}

/** Whole words only: a plain substring check would treat "Send invoice" as an END step. */
export function isTerminalLabel(text: string): boolean {
  return /\b(complet(e|es|ed)|finish(es|ed)?|done|ends?|ended|terminat(e|es|ed)|stops?|stopped|exits?|success|successful|failed|cancel(s|led|ed)?|abort(s|ed)?)\b/i.test(
    text
  );
}

/**
 * Call Local Ollama endpoint
 */
async function callOllama(
  chunk: string,
  currentState: CompactGraphState,
  settings: ProviderSettings
): Promise<GraphDiff> {
  const prompt = `${FEW_SHOT_EXAMPLES}

NOW PROCESS THIS INPUT:
Input Chunk: "${chunk}"
Current State: ${JSON.stringify(currentState)}
Diff Output:`;

  const response = await fetch(`${settings.ollamaUrl}/api/generate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: settings.ollamaModel || 'qwen2.5:7b',
      system: SYSTEM_PROMPT,
      prompt,
      format: 'json',
      stream: false,
      options: {
        temperature: 0.1,
      },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Ollama error (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  const rawResponse = data.response || '';
  return extractAndParseJSON(rawResponse);
}

/**
 * Call Cloud LLM endpoint
 */
async function callCloud(
  chunk: string,
  currentState: CompactGraphState,
  settings: ProviderSettings
): Promise<GraphDiff> {
  if (!settings.cloudApiKey) {
    throw new Error('Cloud API key is not configured in Settings.');
  }

  const endpoint = settings.cloudEndpoint || 'https://api.openai.com/v1/chat/completions';
  const model = settings.cloudModel || 'gpt-4o-mini';

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT + '\n\n' + FEW_SHOT_EXAMPLES },
    {
      role: 'user',
      content: `Input Chunk: "${chunk}"\nCurrent State: ${JSON.stringify(currentState)}\nDiff Output:`,
    },
  ];

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.cloudApiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      response_format: { type: 'json_object' },
      temperature: 0.1,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Cloud API error (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content || '';
  return extractAndParseJSON(content);
}

/**
 * Master dispatch for diff extraction
 */
export async function extractGraphDiff(
  chunk: string,
  currentState: CompactGraphState,
  settings: ProviderSettings
): Promise<GraphDiff> {
  if (!chunk.trim()) {
    return { new_nodes: [], new_edges: [], updates: [] };
  }

  if (settings.provider === 'ollama') {
    try {
      return await callOllama(chunk, currentState, settings);
    } catch (err: unknown) {
      console.warn('Ollama call failed, falling back to smart built-in engine:', err);
      const fallbackResult = parseChunkWithBuiltinEngine(chunk, currentState);
      fallbackResult.summary = `${fallbackResult.summary} (Ollama unavailable, used instant engine)`;
      return fallbackResult;
    }
  }

  if (settings.provider === 'cloud') {
    try {
      return await callCloud(chunk, currentState, settings);
    } catch (err: unknown) {
      console.warn('Cloud API call failed, falling back to smart built-in engine:', err);
      const fallbackResult = parseChunkWithBuiltinEngine(chunk, currentState);
      fallbackResult.summary = `${fallbackResult.summary} (Cloud unavailable, used instant engine)`;
      return fallbackResult;
    }
  }

  // Default: Smart Built-in Offline Engine
  return parseChunkWithBuiltinEngine(chunk, currentState);
}
