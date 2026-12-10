import {
  FORK_WEEKS, MOVES, UNCERTAIN, capacity, climate, cloneSnapshot, createModel, dismissiveStance,
  runActivation, simulateMove, thursdayTest, voices,
} from '../model.js';
import { renderGraph, svgElement } from './graph.js';

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function button(label, action) {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = 'model-button';
  element.dataset.action = action;
  element.textContent = label;
  return element;
}

function part(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

const ACTIVATION_SCENES = {
  convergence: {
    time: 'thursday', teams: ['a'], task: 'concern',
    intro: 'Neither finding alone mobilises the team. Try one, then both.',
    legend: 'Lit = an outward response (raising, escalating, checking). Number = accumulated input this step.',
    runs: {
      one: { label: 'Marcus raises it alone', signals: { marcus: UNCERTAIN }, note: 'One finding reaches Lena and fades below her threshold.' },
      both: { label: 'Priya adds independent evidence', signals: { marcus: UNCERTAIN, priya: UNCERTAIN }, note: 'Two independent findings sum at Lena; she escalates, Sarah holds the release, Jonah checks.' },
    },
    outcome: frames => (frames.some(frame => frame.nodes.find(node => node.id === 'sarah').active)
      ? 'The concern reached Sarah.' : 'The concern did not reach Sarah.'),
  },
  firstvoice: {
    time: 'thursday', teams: ['a'], task: 'concern', snapshot: dismissiveStance,
    intro: 'Same findings, same people. Only the order changes.',
    legend: 'Dashed red arrows subtract. Sarah’s arrows are heavier than anyone else’s: rank is weight.',
    runs: {
      first: {
        label: 'Sarah speaks first', note: 'Her “not now” lands before the findings; Marcus and Priya never cross their thresholds.',
        signals: { sarah: 0.7, marcus: { value: UNCERTAIN, step: 2 }, priya: { value: UNCERTAIN, step: 2 } },
      },
      last: {
        label: 'Sarah asks, then speaks last', note: 'The findings converge before her view arrives. By then she is responding to evidence, not pre-empting it.',
        signals: { marcus: UNCERTAIN, priya: UNCERTAIN, sarah: { value: 0.7, step: 4 } },
      },
    },
    outcome: frames => (frames.some(frame => frame.nodes.find(node => node.id === 'jonah').active)
      ? 'A check is under way.' : 'No one checks the migration.'),
  },
  pileon: {
    time: 'week2', teams: ['a'], task: 'proposal',
    intro: 'Kai pitches a rewrite. Sarah loves it. Pick how strong the pitch is, and whether Priya’s question still lands.',
    legend: 'Lit = committing to the rewrite (Priya lit = asking what it breaks). Arrows are agreement, not concern.',
    toggle: { label: 'Priya’s question lands (inhibition restored)', apply: snapshot => {
      snapshot.edges.filter(edge => edge.task === 'proposal' && edge.from === 'priya').forEach(edge => { edge.w = -0.4; });
    } },
    runs: {
      weak: { label: 'A half-formed pitch', signals: { kai: 0.9, sarah: 0.9 }, note: 'Kai’s idea and Sarah’s enthusiasm, nothing else.' },
      strong: { label: 'Pitch + two prototype results', signals: { kai: 0.9, sarah: 0.9, jonah: 0.9, ines: 0.9 }, note: 'Jonah and Ines each tested part of it independently.' },
    },
    steps: 10,
    outcome: frames => {
      const committed = frames.at(-1).nodes.filter(node => node.active && node.team === 'a').length;
      return committed ? `${committed} of 8 are locked in and still reinforcing each other.` : 'The pitch faded. Nobody committed.';
    },
  },
};

function buildActivation(host, model, miniMap, config) {
  const original = (config.snapshot || (s => s))(model.at(config.time));
  let snapshot = cloneSnapshot(original);
  let frames = [];
  let timer;
  let lastRun = null;
  host.classList.add('model-stage');
  const graph = part('div', 'model-graph-host');
  const legend = part('p', 'model-legend', config.legend);
  const controls = part('div', 'model-controls');
  const stepLabel = part('label', 'model-control');
  const stepReadout = part('span', null, 'Run an example, then scrub through its steps.');
  const step = document.createElement('input');
  Object.assign(step, { type: 'range', min: 0, max: config.steps || 8, value: 0, disabled: true });
  step.setAttribute('aria-label', 'Inspect activation step');
  stepLabel.append(stepReadout, step);
  const note = part('p', 'model-note', config.intro);
  note.setAttribute('aria-live', 'polite');
  host.replaceChildren(graph, legend, controls, stepLabel, note);

  Object.entries(config.runs).forEach(([key, run]) => controls.appendChild(button(run.label, key)));
  let toggle;
  if (config.toggle) {
    const wrap = part('label', 'model-toggle');
    toggle = document.createElement('input');
    toggle.type = 'checkbox';
    wrap.append(toggle, document.createTextNode(` ${config.toggle.label}`));
    controls.appendChild(wrap);
    toggle.addEventListener('change', () => {
      snapshot = cloneSnapshot(original);
      if (toggle.checked) config.toggle.apply(snapshot);
      if (lastRun) run(lastRun); else draw(snapshot);
    });
  }

  const draw = frame => graph.replaceChildren(renderGraph(frame, {
    task: config.task, teams: config.teams, width: 420, height: 360, radius: 125, meters: frames.length > 0,
  }));

  function show(index) {
    const frame = frames[index];
    step.value = String(index);
    const active = frame.nodes.filter(node => node.active).map(node => node.name);
    draw(frame);
    stepReadout.textContent = `Step ${index} / ${frames.length - 1} · ${active.length ? active.join(', ') : 'no outward response'}`;
    if (index === frames.length - 1) note.textContent = `${config.runs[lastRun].note} ${config.outcome(frames)}`;
    miniMap?.showSnapshot(frame, `${host.closest('section').querySelector('.chapter')?.textContent || ''} · step ${index}`);
  }

  function run(key) {
    window.clearTimeout(timer);
    lastRun = key;
    controls.querySelectorAll('button').forEach(item => item.setAttribute('aria-pressed', String(item.dataset.action === key)));
    frames = runActivation(snapshot, config.runs[key].signals, { task: config.task, steps: config.steps || 8 });
    step.disabled = false;
    if (reduceMotion()) { show(frames.length - 1); return; }
    let index = 0;
    show(0);
    const advance = () => {
      show(++index);
      if (index < frames.length - 1) timer = window.setTimeout(advance, 420);
    };
    timer = window.setTimeout(advance, 420);
  }

  controls.addEventListener('click', event => {
    const key = event.target.closest('button[data-action]')?.dataset.action;
    if (key) run(key);
  });
  step.addEventListener('input', () => {
    window.clearTimeout(timer);
    show(Number(step.value));
  });
  draw(snapshot);
}

function metric(label, value, detail) {
  const box = part('div', 'model-metric');
  box.append(part('span', 'model-metric__label', label), part('strong', 'model-metric__value', value));
  if (detail) box.appendChild(part('span', 'model-metric__detail', detail));
  return box;
}

const signed = value => `${value >= 0 ? '+' : '−'}${Math.abs(value).toFixed(2)}`;

function buildSilence(host, model, miniMap) {
  const calm = createModel({ friction: false });
  host.classList.add('model-stage');
  const graph = part('div', 'model-graph-host');
  const legend = part('p', 'model-legend', 'Red fill = lower mood. Hollow ring = would no longer raise an uncertain concern. Zigzag = friction.');
  const metrics = part('div', 'model-metrics');
  const controls = part('div', 'model-controls');
  const weekLabel = part('label', 'model-control');
  const weekReadout = part('span');
  const week = document.createElement('input');
  Object.assign(week, { type: 'range', min: 0, max: 6, value: 6 });
  week.setAttribute('aria-label', 'Weeks since the meeting');
  weekLabel.append(weekReadout, week);
  const wrap = part('label', 'model-toggle');
  const toggle = document.createElement('input');
  toggle.type = 'checkbox';
  wrap.append(toggle, document.createTextNode(' Remove the Marcus–Priya friction (counterfactual)'));
  controls.appendChild(wrap);
  const note = part('p', 'model-note');
  note.setAttribute('aria-live', 'polite');
  host.replaceChildren(graph, legend, metrics, weekLabel, controls, note);

  function update() {
    const w = Number(week.value);
    const snapshot = (toggle.checked ? calm : model).at(w);
    weekReadout.textContent = `Week ${w} after the meeting`;
    graph.replaceChildren(renderGraph(snapshot, { mood: true, silence: true }));
    const cap = capacity(snapshot, { team: 'a' });
    const bystanders = snapshot.nodes.filter(node => ['jonah', 'ines', 'kai', 'tom'].includes(node.id));
    const bystanderMood = bystanders.reduce((sum, node) => sum + node.mood, 0) / bystanders.length;
    metrics.replaceChildren(
      metric('Platform mood', signed(climate(snapshot, 'a')), `Payments ${signed(climate(snapshot, 'b'))}`),
      metric('Bystanders’ mood', signed(bystanderMood), 'Jonah, Ines, Kai, Tom'),
      metric('Concerns that get through', `${cap.reached} / ${cap.total}`, 'Platform, with one teammate’s support'),
    );
    const quiet = snapshot.nodes.filter(node => node.role !== 'lead' && node.team === 'a' && !voices(snapshot, node.id)).map(node => node.name);
    note.textContent = toggle.checked
      ? 'Without the friction, mood holds. Most of the silence stays: it was learned, not felt.'
      : `${quiet.length ? `${quiet.join(', ')} would now keep an uncertain concern to themselves.` : 'Everyone would still speak.'} Nobody spoke to the bystanders, yet their mood has moved and each needs more certainty before speaking.`;
    miniMap?.showSnapshot(snapshot, `Week ${w}${toggle.checked ? ' · no friction' : ''}`);
  }
  week.addEventListener('input', update);
  toggle.addEventListener('change', update);
  update();
}

const MOVE_COPY = {
  wait: 'Do nothing new. Let time pass.',
  repair: 'Sarah names what happened, runs working sessions for a quarter, and mediates between Marcus and Priya.',
  separate: 'Move Marcus to Payments. The friction edge is cut.',
  redistribute: 'Reshuffle both teams: Marcus, Ines and Kai to Payments; Noor, Felix and Sam to Platform.',
  bridge: 'Lena takes Marcus’s and Priya’s concerns 1:1 and carries them to Sarah.',
};

function sparkline(values, { min, max, marker, label }) {
  const width = 140;
  const height = 34;
  const x = i => (i / (values.length - 1)) * width;
  const y = v => height - ((v - min) / (max - min)) * height;
  const svg = svgElement('svg', { viewBox: `0 -2 ${width} ${height + 4}`, class: 'sparkline', role: 'img', 'aria-label': label });
  svg.appendChild(svgElement('polyline', { points: values.map((v, i) => `${x(i)},${y(v)}`).join(' '), class: 'sparkline__line' }));
  svg.appendChild(svgElement('circle', { cx: x(marker), cy: y(values[marker]), r: 2.8, class: 'sparkline__dot' }));
  return svg;
}

let forkCache;
export function forkResults(model) {
  if (forkCache) return forkCache;
  const start = model.at('week6');
  forkCache = MOVES.map(move => {
    const frames = simulateMove(start, move.key);
    return {
      ...move, frames,
      moods: frames.map(frame => climate(frame)),
      reach: frames.map(frame => capacity(frame).reached),
    };
  });
  return forkCache;
}

function buildFork(host, model, miniMap) {
  const results = forkResults(model);
  host.classList.add('model-stage', 'model-stage--wide');
  const weekLabel = part('label', 'model-control');
  const weekReadout = part('span');
  const week = document.createElement('input');
  Object.assign(week, { type: 'range', min: 0, max: FORK_WEEKS, value: FORK_WEEKS });
  week.setAttribute('aria-label', 'Weeks after the leader’s move');
  weekLabel.append(weekReadout, week);
  const grid = part('div', 'fork-grid');
  const legend = part('p', 'model-legend', 'Mood = average across all 14 people. Through = how many of 12 people could get an uncertain concern to a lead. Same model, same start, one change each.');
  host.replaceChildren(weekLabel, grid, legend);
  let selected = 'repair';
  const allMoods = results.flatMap(result => result.moods);
  const range = { min: Math.min(...allMoods) - 0.02, max: Math.max(...allMoods) + 0.02 };

  function update() {
    const w = Number(week.value);
    weekReadout.textContent = w === 0 ? 'Week 6: the moment of the choice' : `${w} weeks after the choice${w >= 26 ? ' (six months)' : ''}`;
    grid.replaceChildren(...results.map(result => {
      const frame = result.frames[w];
      const card = part('button', `fork-card${selected === result.key ? ' is-selected' : ''}`);
      card.type = 'button';
      card.dataset.move = result.key;
      card.setAttribute('aria-pressed', String(selected === result.key));
      const head = part('span', 'fork-card__head');
      head.append(part('strong', null, result.label), part('em', null, result.analogy));
      const marcus = voices(frame, 'marcus');
      const test = thursdayTest(frame);
      const stats = part('span', 'fork-card__stats');
      const moodRow = part('span', 'fork-card__row');
      moodRow.append(part('span', null, `Mood ${signed(result.moods[w])}`), sparkline(result.moods, { ...range, marker: w, label: `${result.label} mood over time` }));
      const reachRow = part('span', 'fork-card__row');
      reachRow.append(part('span', null, `Through ${result.reach[w]}/12`), sparkline(result.reach, { min: 0, max: 12, marker: w, label: `${result.label} concerns that get through over time` }));
      stats.append(moodRow, reachRow);
      const checks = part('span', 'fork-card__checks');
      checks.append(
        part('span', marcus ? 'is-yes' : 'is-no', `${marcus ? '✓' : '✗'} Marcus would speak`),
        part('span', test ? 'is-yes' : 'is-no', `${test ? '✓' : '✗'} Thursday’s finding reaches Sarah`),
      );
      card.append(head, part('span', 'fork-card__copy', MOVE_COPY[result.key]), renderGraph(frame, { mood: true, silence: true, compact: true, labels: false, width: 640, height: 300, radius: 100 }), stats, checks);
      return card;
    }));
    const chosen = results.find(result => result.key === selected);
    miniMap?.showSnapshot(chosen.frames[w], `${chosen.label} · week ${w}`);
  }
  grid.addEventListener('click', event => {
    const card = event.target.closest('[data-move]');
    if (!card) return;
    selected = card.dataset.move;
    update();
  });
  week.addEventListener('input', update);
  update();
}

function buildDropout(host, model, miniMap) {
  const results = forkResults(model).map(result => {
    const end = result.frames.at(-1);
    const people = end.nodes.filter(node => node.role !== 'lead').map(node => node.id);
    const average = people.reduce((sum, id) => sum + capacity(end, { absent: [id] }).reached, 0) / people.length;
    return { ...result, end, average };
  });
  host.classList.add('model-stage');
  const chips = part('div', 'absence-chips');
  chips.setAttribute('role', 'group');
  chips.setAttribute('aria-label', 'Who is away');
  const people = results[0].end.nodes.filter(node => node.role !== 'lead');
  people.forEach(person => {
    const chip = button(person.name, person.id);
    chip.classList.add('absence-chip');
    chips.appendChild(chip);
  });
  const graph = part('div', 'model-graph-host');
  const rows = part('div', 'absence-rows');
  const note = part('p', 'model-note');
  note.setAttribute('aria-live', 'polite');
  host.replaceChildren(part('p', 'model-legend', 'Six months on. Pick who is away this week.'), chips, rows, graph, note);
  let away = 'lena';
  let shown = 'repair';

  function update() {
    chips.querySelectorAll('button').forEach(chip => chip.setAttribute('aria-pressed', String(chip.dataset.action === away)));
    rows.replaceChildren(...results.map(result => {
      const full = capacity(result.end).reached;
      const without = capacity(result.end, { absent: [away] }).reached;
      const row = part('button', `absence-row${shown === result.key ? ' is-selected' : ''}`);
      row.type = 'button';
      row.dataset.move = result.key;
      const bar = part('span', 'absence-row__bar');
      const kept = part('span', 'absence-row__kept');
      kept.style.width = `${(without / 12) * 100}%`;
      const lost = part('span', 'absence-row__lost');
      lost.style.width = `${(Math.max(0, full - without) / 12) * 100}%`;
      bar.append(kept, lost);
      row.append(part('span', 'absence-row__name', result.label), bar,
        part('span', 'absence-row__value', `${without}/12`),
        part('span', 'absence-row__avg', `any one away: ${result.average.toFixed(1)}`));
      return row;
    }));
    const result = results.find(item => item.key === shown);
    const state = cloneSnapshot(result.end);
    state.absent = [away];
    graph.replaceChildren(renderGraph(state, { mood: true, silence: true, absent: [away], compact: true }));
    const name = people.find(person => person.id === away).name;
    const lost = capacity(result.end).reached - capacity(result.end, { absent: [away] }).reached;
    note.textContent = `${result.label}, with ${name} away: ${lost > 0 ? `${lost} fewer ${lost === 1 ? 'person' : 'people'} can get a concern through.` : 'nothing is lost — other routes carry the concern.'}`;
    miniMap?.showSnapshot(state, `${result.label} · ${name} away`);
  }
  host.addEventListener('click', event => {
    const chip = event.target.closest('.absence-chip');
    const row = event.target.closest('[data-move]');
    if (chip) away = chip.dataset.action;
    if (row) shown = row.dataset.move;
    if (chip || row) update();
  });
  update();
}

export function buildStoryViews(model, sharedMap) {
  // Initial renders must not take the minimap away from scroll-following.
  let booted = false;
  const miniMap = sharedMap && { showSnapshot: (...args) => booted && sharedMap.showSnapshot(...args) };
  document.querySelectorAll('[data-model-view]').forEach(host => {
    const view = host.dataset.modelView;
    if (ACTIVATION_SCENES[view]) buildActivation(host, model, miniMap, ACTIVATION_SCENES[view]);
    else if (view === 'silence') buildSilence(host, model, miniMap);
    else if (view === 'fork') buildFork(host, model, miniMap);
    else if (view === 'dropout') buildDropout(host, model, miniMap);
  });
  booted = true;
}
