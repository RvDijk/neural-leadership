import { TEAM_NAMES, voices } from '../model.js';

export const SVG_NS = 'http://www.w3.org/2000/svg';
const PERSON_ORDER = ['lena', 'marcus', 'priya', 'jonah', 'ines', 'kai', 'tom', 'elif', 'noor', 'felix', 'ravi', 'sam'];

export function svgElement(tag, attributes = {}) {
  const element = document.createElementNS(SVG_NS, tag);
  Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
  return element;
}

// Each team sits in its own circle with its lead at the centre, so moving a person visibly moves them.
export function layout(snapshot, { teams = ['a', 'b'], width = 640, height = 340, radius = 108 } = {}) {
  const positions = {};
  teams.forEach((team, t) => {
    const cx = teams.length === 1 ? width / 2 : width * (t === 0 ? 0.26 : 0.74);
    const cy = height / 2;
    const members = snapshot.nodes.filter(node => node.team === team);
    const lead = members.find(node => node.role === 'lead');
    if (lead) positions[lead.id] = [cx, cy];
    const ring = members.filter(node => node.role !== 'lead')
      .sort((a, b) => PERSON_ORDER.indexOf(a.id) - PERSON_ORDER.indexOf(b.id));
    ring.forEach((node, i) => {
      const angle = -Math.PI / 2 + (i / ring.length) * Math.PI * 2;
      positions[node.id] = [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius];
    });
  });
  return positions;
}

export function moodFill(mood) {
  const amount = Math.round(Math.min(1, Math.abs(mood - 0.2) / 0.5) * 70);
  return mood >= 0.2 ? 'var(--bg-2)' : `color-mix(in srgb, var(--warn) ${amount}%, var(--bg-2))`;
}

let markerCount = 0;

export function renderGraph(snapshot, {
  task = 'concern', teams = ['a', 'b'], width = 640, height = 340, radius = 108,
  meters = false, mood = false, silence = false, labels = true, compact = false, absent = [],
} = {}) {
  const positions = layout(snapshot, { teams, width, height, radius });
  const shown = new Set(Object.keys(positions));
  const markerId = `arrow-${++markerCount}`;
  const svg = svgElement('svg', {
    viewBox: `0 0 ${width} ${height}`, class: `model-graph${compact ? ' is-compact' : ''}`, role: 'img',
    'aria-label': 'Influence network. Solid arrows support a response; dashed red arrows suppress it.',
  });
  const defs = svgElement('defs');
  const marker = svgElement('marker', {
    id: markerId, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 5, markerHeight: 5, orient: 'auto-start-reverse',
  });
  marker.appendChild(svgElement('path', { d: 'M 0 0 L 10 5 L 0 10 z', fill: 'context-stroke' }));
  defs.appendChild(marker);
  svg.appendChild(defs);

  if (teams.length > 1) {
    teams.forEach(team => {
      const lead = snapshot.nodes.find(node => node.team === team && node.role === 'lead');
      const [cx, cy] = positions[lead.id];
      svg.appendChild(svgElement('circle', { cx, cy, r: radius + 30, class: 'model-team' }));
      const name = svgElement('text', { x: cx, y: cy - radius - 38, class: 'model-team__label' });
      name.textContent = TEAM_NAMES[team];
      svg.appendChild(name);
    });
  }

  const nodeRadius = compact ? 9 : 13;
  snapshot.edges.filter(edge => edge.task === task && shown.has(edge.from) && shown.has(edge.to)
    && Math.abs(edge.w) >= 0.04).forEach(edge => {
    const [x1, y1] = positions[edge.from];
    const [x2, y2] = positions[edge.to];
    const length = Math.hypot(x2 - x1, y2 - y1) || 1;
    const dx = (x2 - x1) / length;
    const dy = (y2 - y1) / length;
    const gap = nodeRadius + 3;
    // Reciprocal arrows occupy separate lanes.
    const line = svgElement('line', {
      x1: x1 + dx * gap - dy * 3, y1: y1 + dy * gap + dx * 3,
      x2: x2 - dx * (gap + 3) - dy * 3, y2: y2 - dy * (gap + 3) + dx * 3,
      class: `model-edge${edge.w < 0 ? ' is-negative' : ''}${absent.includes(edge.from) || absent.includes(edge.to) ? ' is-absent' : ''}`,
      'stroke-width': 0.6 + Math.abs(edge.w) * 2.4,
      'stroke-opacity': Math.min(0.9, 0.25 + Math.abs(edge.w)),
      'marker-end': `url(#${markerId})`, 'data-edge': edge.id,
    });
    const title = svgElement('title');
    title.textContent = `${edge.from} → ${edge.to}: ${edge.w.toFixed(2)} (${task} influence, not trust)`;
    line.appendChild(title);
    svg.appendChild(line);
  });

  (snapshot.frictions || []).filter(f => shown.has(f.a) && shown.has(f.b)).forEach(friction => {
    const [x1, y1] = positions[friction.a];
    const [x2, y2] = positions[friction.b];
    const path = svgElement('path', {
      d: zigzag(x1, y1, x2, y2), class: 'model-friction',
      'stroke-opacity': Math.min(1, 0.3 + friction.intensity),
    });
    const title = svgElement('title');
    title.textContent = `Friction between ${friction.a} and ${friction.b}: ${friction.intensity.toFixed(2)}`;
    path.appendChild(title);
    svg.appendChild(path);
  });

  snapshot.nodes.filter(node => shown.has(node.id)).forEach(node => {
    const [x, y] = positions[node.id];
    const quiet = silence && node.role !== 'lead' && !voices(snapshot, node.id);
    const gone = absent.includes(node.id);
    const group = svgElement('g', {
      class: `model-node${node.active ? ' is-active' : ''}${node.role === 'lead' ? ' is-lead' : ''}${quiet ? ' is-silent' : ''}${gone ? ' is-absent' : ''}`,
      'data-node': node.id, 'data-active': String(Boolean(node.active)),
    });
    const circle = svgElement('circle', { cx: x, cy: y, r: node.role === 'lead' ? nodeRadius + 2 : nodeRadius });
    if (mood) circle.style.fill = moodFill(node.mood);
    const title = svgElement('title');
    title.textContent = `${node.name}, ${node.title}${meters ? `: input ${node.input.toFixed(2)}` : ''}${mood ? ` · mood ${node.mood.toFixed(2)}` : ''}${quiet ? ' · would not raise an uncertain concern' : ''}`;
    group.append(title, circle);
    if (labels) {
      const label = svgElement('text', { x, y: y + nodeRadius + (compact ? 10 : 14), class: 'model-node__label' });
      label.textContent = node.name;
      group.appendChild(label);
    }
    if (meters) {
      const meter = svgElement('text', { x, y: y + nodeRadius + 26, class: 'model-node__meter' });
      meter.textContent = node.input.toFixed(2);
      group.appendChild(meter);
    }
    svg.appendChild(group);
  });
  return svg;
}

function zigzag(x1, y1, x2, y2) {
  const length = Math.hypot(x2 - x1, y2 - y1);
  const dx = (x2 - x1) / length;
  const dy = (y2 - y1) / length;
  const segments = Math.max(4, Math.round(length / 12));
  let d = `M ${x1 + dx * 16} ${y1 + dy * 16}`;
  for (let i = 1; i < segments; i++) {
    const t = 16 + (length - 32) * (i / segments);
    const side = i % 2 ? 4 : -4;
    d += ` L ${x1 + dx * t - dy * side} ${y1 + dy * t + dx * side}`;
  }
  return `${d} L ${x2 - dx * 16} ${y2 - dy * 16}`;
}
