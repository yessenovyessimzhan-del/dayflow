import type { NoteItem, TaskItem } from '@/types/planner';

const WIKI_LINK_REGEX = /\[\[([^\]]+)\]\]/g;

/** Extracts [[Wiki Link]] targets (trimmed) from note content. */
export function extractWikiLinks(content: string): string[] {
  const results: string[] = [];
  let match: RegExpExecArray | null = WIKI_LINK_REGEX.exec(content);
  while (match !== null) {
    const raw = match[1]?.trim();
    if (raw) results.push(raw);
    match = WIKI_LINK_REGEX.exec(content);
  }
  WIKI_LINK_REGEX.lastIndex = 0;
  return Array.from(new Set(results));
}

export interface NoteEdge {
  sourceId: string;
  targetId: string;
  kind: 'wiki' | 'manual';
}

/** Resolves all directed links between notes from [[wiki-links]] and explicit linkedNoteIds. */
export function resolveNoteEdges(notes: NoteItem[]): NoteEdge[] {
  const byTitleLower = new Map<string, NoteItem>();
  const byId = new Map<string, NoteItem>();
  notes.forEach((n) => {
    byTitleLower.set(n.title.trim().toLowerCase(), n);
    byId.set(n.id, n);
  });

  const seen = new Set<string>();
  const edges: NoteEdge[] = [];

  notes.forEach((note) => {
    const wikiTitles = extractWikiLinks(note.content);
    wikiTitles.forEach((title) => {
      const target = byTitleLower.get(title.toLowerCase());
      if (target && target.id !== note.id) {
        const key = `${note.id}->${target.id}`;
        if (!seen.has(key)) {
          seen.add(key);
          edges.push({ sourceId: note.id, targetId: target.id, kind: 'wiki' });
        }
      }
    });

    (note.linkedNoteIds ?? []).forEach((targetId) => {
      if (targetId !== note.id && byId.has(targetId)) {
        const key = `${note.id}->${targetId}`;
        if (!seen.has(key)) {
          seen.add(key);
          edges.push({ sourceId: note.id, targetId, kind: 'manual' });
        }
      }
    });
  });

  return edges;
}

export function getNoteConnections(
  noteId: string,
  notes: NoteItem[]
): { outgoing: NoteItem[]; incoming: NoteItem[] } {
  const byId = new Map(notes.map((n) => [n.id, n]));
  const edges = resolveNoteEdges(notes);
  const outgoingIds = new Set<string>();
  const incomingIds = new Set<string>();

  edges.forEach((e) => {
    if (e.sourceId === noteId) outgoingIds.add(e.targetId);
    if (e.targetId === noteId) incomingIds.add(e.sourceId);
  });

  return {
    outgoing: Array.from(outgoingIds)
      .map((id) => byId.get(id))
      .filter((n): n is NoteItem => Boolean(n)),
    incoming: Array.from(incomingIds)
      .map((id) => byId.get(id))
      .filter((n): n is NoteItem => Boolean(n)),
  };
}

export type GraphNodeKind = 'note' | 'tag' | 'task';

export interface GraphNode {
  id: string;
  kind: GraphNodeKind;
  label: string;
  color: string;
  x: number;
  y: number;
  radius: number;
  degree: number;
  note?: NoteItem;
  task?: TaskItem;
  tag?: string;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  kind: 'link' | 'tag' | 'task-tag';
}

export interface ForceGraphResult {
  nodes: GraphNode[];
  edges: GraphEdge[];
  width: number;
  height: number;
  centerX: number;
  centerY: number;
  fitScale: number;
}

function deterministicHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/** Computes a deterministic force-directed layout for Obsidian-style Graph View. */
export function buildKnowledgeGraph(params: {
  notes: NoteItem[];
  tasks: TaskItem[];
  showTags: boolean;
  showTasks: boolean;
  accentColor: string;
  tagColor: string;
  taskColor: string;
}): ForceGraphResult {
  const { notes, tasks, showTags, showTasks, accentColor, tagColor, taskColor } = params;
  const width = 920;
  const height = 920;
  const cx = width / 2;
  const cy = height / 2;

  const nodesMap = new Map<string, GraphNode>();
  const edges: GraphEdge[] = [];
  const edgeKeys = new Set<string>();

  const pushEdge = (source: string, target: string, kind: GraphEdge['kind']) => {
    const a = source < target ? source : target;
    const b = source < target ? target : source;
    const key = `${a}--${b}--${kind}`;
    if (edgeKeys.has(key)) return;
    edgeKeys.add(key);
    edges.push({ id: key, source, target, kind });
  };

  notes.forEach((note, idx) => {
    const angle = (idx / Math.max(1, notes.length)) * Math.PI * 2;
    const jitter = (deterministicHash(note.id) % 70) + 120;
    nodesMap.set(`note:${note.id}`, {
      id: `note:${note.id}`,
      kind: 'note',
      label: note.title,
      color: note.accentColor ?? accentColor,
      x: cx + Math.cos(angle) * jitter,
      y: cy + Math.sin(angle) * jitter,
      radius: note.pinned ? 18 : 14,
      degree: 0,
      note,
    });
  });

  // Direct note-to-note links
  const noteEdges = resolveNoteEdges(notes);
  noteEdges.forEach((edge) => {
    pushEdge(`note:${edge.sourceId}`, `note:${edge.targetId}`, 'link');
  });

  if (showTags) {
    const tagSet = new Set<string>();
    notes.forEach((n) => n.tags.forEach((t) => tagSet.add(t)));
    const tagsList = Array.from(tagSet);
    tagsList.forEach((tag, idx) => {
      const angle = (idx / Math.max(1, tagsList.length)) * Math.PI * 2 + 0.4;
      const dist = 220 + (deterministicHash(tag) % 55);
      nodesMap.set(`tag:${tag}`, {
        id: `tag:${tag}`,
        kind: 'tag',
        label: `#${tag}`,
        color: tagColor,
        x: cx + Math.cos(angle) * dist,
        y: cy + Math.sin(angle) * dist,
        radius: 10,
        degree: 0,
        tag,
      });
    });

    notes.forEach((n) => {
      n.tags.forEach((tag) => {
        pushEdge(`note:${n.id}`, `tag:${tag}`, 'tag');
      });
    });
  } else {
    // Even if tag nodes are hidden, connect notes that share a tag softly
    for (let i = 0; i < notes.length; i += 1) {
      for (let j = i + 1; j < notes.length; j += 1) {
        const shared = notes[i].tags.some((t) => notes[j].tags.includes(t));
        if (shared) {
          pushEdge(`note:${notes[i].id}`, `note:${notes[j].id}`, 'tag');
        }
      }
    }
  }

  if (showTasks) {
    const noteTags = new Set<string>();
    notes.forEach((n) => n.tags.forEach((t) => noteTags.add(t)));

    const relevantTasks = tasks
      .filter((t) => !t.completed && t.tags.some((tag) => noteTags.has(tag)))
      .slice(0, 14);

    relevantTasks.forEach((task, idx) => {
      const angle = (idx / Math.max(1, relevantTasks.length)) * Math.PI * 2 + 0.9;
      nodesMap.set(`task:${task.id}`, {
        id: `task:${task.id}`,
        kind: 'task',
        label: task.title,
        color: taskColor,
        x: cx + Math.cos(angle) * 260,
        y: cy + Math.sin(angle) * 260,
        radius: 9,
        degree: 0,
        task,
      });

      if (showTags) {
        task.tags.forEach((tag) => {
          if (nodesMap.has(`tag:${tag}`)) {
            pushEdge(`task:${task.id}`, `tag:${tag}`, 'task-tag');
          }
        });
      } else {
        notes.forEach((n) => {
          if (n.tags.some((tag) => task.tags.includes(tag))) {
            pushEdge(`task:${task.id}`, `note:${n.id}`, 'task-tag');
          }
        });
      }
    });
  }

  // Degree calculation
  edges.forEach((e) => {
    const src = nodesMap.get(e.source);
    const tgt = nodesMap.get(e.target);
    if (src) src.degree += 1;
    if (tgt) tgt.degree += 1;
  });

  const nodes = Array.from(nodesMap.values());
  nodes.forEach((node) => {
    if (node.kind === 'note') {
      node.radius = Math.min(34, 12 + node.degree * 4 + (node.note?.pinned ? 2 : 0));
    } else if (node.kind === 'tag') {
      node.radius = Math.min(20, 10 + node.degree * 2.2);
    } else {
      node.radius = Math.min(18, 9 + node.degree * 2);
    }
  });

  // Deterministic force-directed relaxation
  const vx = new Float64Array(nodes.length);
  const vy = new Float64Array(nodes.length);
  const indexById = new Map(nodes.map((n, i) => [n.id, i]));

  const iterations = 145;
  const baseRepulsion = 5200;
  const springRest = 128;
  const springK = 0.045;
  const centerGravity = 0.02;

  for (let step = 0; step < iterations; step += 1) {
    // Repulsion between every pair (scaled by node size so large hubs have clear space)
    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        let dx = nodes[i].x - nodes[j].x;
        let dy = nodes[i].y - nodes[j].y;
        let distSq = dx * dx + dy * dy;
        if (distSq < 1) {
          dx = 1;
          dy = 1;
          distSq = 2;
        }
        const dist = Math.sqrt(distSq);
        const sizeFactor = 1 + (nodes[i].radius + nodes[j].radius) / 36;
        const force = (baseRepulsion * sizeFactor) / distSq;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        vx[i] += fx;
        vy[i] += fy;
        vx[j] -= fx;
        vy[j] -= fy;
      }
    }

    // Spring attraction along edges
    for (let e = 0; e < edges.length; e += 1) {
      const si = indexById.get(edges[e].source);
      const ti = indexById.get(edges[e].target);
      if (si === undefined || ti === undefined) continue;
      const dx = nodes[ti].x - nodes[si].x;
      const dy = nodes[ti].y - nodes[si].y;
      const dist = Math.max(1, Math.sqrt(dx * dx + dy * dy));
      const minGap = nodes[si].radius + nodes[ti].radius + 70;
      const rest = Math.max(
        minGap,
        edges[e].kind === 'link' ? springRest * 0.92 : springRest
      );
      const displacement = dist - rest;
      const force = displacement * springK;
      const fx = (dx / dist) * force;
      const fy = (dy / dist) * force;
      vx[si] += fx;
      vy[si] += fy;
      vx[ti] -= fx;
      vy[ti] -= fy;
    }

    // Center pull + damping
    for (let i = 0; i < nodes.length; i += 1) {
      vx[i] = (vx[i] + (cx - nodes[i].x) * centerGravity) * 0.78;
      vy[i] = (vy[i] + (cy - nodes[i].y) * centerGravity) * 0.78;
      nodes[i].x = Math.max(85, Math.min(width - 85, nodes[i].x + vx[i]));
      nodes[i].y = Math.max(85, Math.min(height - 85, nodes[i].y + vy[i]));
    }
  }

  let minX = cx - 120;
  let maxX = cx + 120;
  let minY = cy - 120;
  let maxY = cy + 120;
  if (nodes.length > 0) {
    minX = Math.min(...nodes.map((n) => n.x - n.radius - 45));
    maxX = Math.max(...nodes.map((n) => n.x + n.radius + 45));
    minY = Math.min(...nodes.map((n) => n.y - n.radius - 35));
    maxY = Math.max(...nodes.map((n) => n.y + n.radius + 45));
  }
  const span = Math.max(240, maxX - minX, maxY - minY);
  const fitScale = Math.max(0.58, Math.min(1.15, 340 / span));

  return {
    nodes,
    edges,
    width,
    height,
    centerX: (minX + maxX) / 2,
    centerY: (minY + maxY) / 2,
    fitScale,
  };
}

export function getDefaultCanvasPosition(index: number): { x: number; y: number } {
  const col = index % 2;
  const row = Math.floor(index / 2);
  return {
    x: 60 + col * 250,
    y: 70 + row * 190,
  };
}
