// A deterministic toy model. Every number here is a story assumption, not a measurement.

export const UNCERTAIN = 0.75;
export const FORK_WEEKS = 26;
const BASE_MOOD = 0.2;
const clamp = (value, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, value));

const PEOPLE = [
  { id: 'sarah', name: 'Sarah', team: 'a', role: 'lead', title: 'team lead', threshold: 0.5 },
  { id: 'lena', name: 'Lena', team: 'a', role: 'coordinator', title: 'coordinator', threshold: 0.78 },
  { id: 'marcus', name: 'Marcus', team: 'a', role: 'member', title: 'migration engineer', threshold: 0.6 },
  { id: 'priya', name: 'Priya', team: 'a', role: 'member', title: 'reliability engineer', threshold: 0.6 },
  { id: 'jonah', name: 'Jonah', team: 'a', role: 'member', title: 'on-call engineer', threshold: 0.5 },
  { id: 'ines', name: 'Ines', team: 'a', role: 'member', title: 'data engineer', threshold: 0.6 },
  { id: 'kai', name: 'Kai', team: 'a', role: 'member', title: 'architect', threshold: 0.55 },
  { id: 'tom', name: 'Tom', team: 'a', role: 'member', title: 'product engineer', threshold: 0.55 },
  { id: 'amara', name: 'Amara', team: 'b', role: 'lead', title: 'team lead', threshold: 0.5 },
  { id: 'elif', name: 'Elif', team: 'b', role: 'coordinator', title: 'coordinator', threshold: 0.7 },
  { id: 'noor', name: 'Noor', team: 'b', role: 'member', title: 'payments engineer', threshold: 0.6 },
  { id: 'felix', name: 'Felix', team: 'b', role: 'member', title: 'payments engineer', threshold: 0.6 },
  { id: 'ravi', name: 'Ravi', team: 'b', role: 'member', title: 'SRE', threshold: 0.6 },
  { id: 'sam', name: 'Sam', team: 'b', role: 'member', title: 'QA engineer', threshold: 0.55 },
];

export const TEAM_NAMES = { a: 'Platform', b: 'Payments' };

// Influence is task-specific: who moves whom on a risk is not who moves whom on a proposal.
const CONCERN_EDGES = [
  // Platform routes nearly every concern through Lena.
  ['marcus', 'lena', 0.48], ['priya', 'lena', 0.42], ['ines', 'lena', 0.42],
  ['kai', 'lena', 0.4], ['tom', 'lena', 0.4], ['jonah', 'lena', 0.4],
  ['lena', 'sarah', 0.6], ['lena', 'jonah', 0.55], ['jonah', 'priya', 0.18], ['sarah', 'lena', 0.12],
  // Payments has direct routes to Amara as well as through Elif.
  ['noor', 'amara', 0.3], ['felix', 'amara', 0.3], ['ravi', 'amara', 0.3], ['sam', 'amara', 0.3],
  ['noor', 'elif', 0.4], ['felix', 'elif', 0.4], ['ravi', 'elif', 0.4], ['sam', 'elif', 0.4],
  ['elif', 'amara', 0.55], ['amara', 'elif', 0.15], ['noor', 'felix', 0.2], ['felix', 'noor', 0.2],
  // Weak ties between the teams.
  ['lena', 'elif', 0.25], ['elif', 'lena', 0.25], ['jonah', 'ravi', 0.2], ['ravi', 'jonah', 0.2],
];

const PILE = ['kai', 'tom', 'jonah', 'ines', 'marcus', 'lena'];
const PROPOSAL_EDGES = [
  ...PILE.flatMap(from => PILE.filter(to => to !== from).map(to => [from, to, 0.3])),
  ...PILE.map(to => ['sarah', to, 0.25]),
  ['kai', 'sarah', 0.5],
  // Priya hears the pitch directly: feedforward inhibition arrives before the room has agreed.
  ['kai', 'priya', 0.6],
  ...['tom', 'jonah', 'ines'].map(from => [from, 'priya', 0.2]),
  ...PILE.map(to => ['priya', to, -0.4]),
];

export const MOMENTS = Object.freeze([
  { key: 'thursday', label: 'Concern', week: 0 },
  { key: 'dismissal', label: 'Dismissal', week: 0 },
  { key: 'week2', label: 'Pile-on', week: 2 },
  { key: 'week6', label: 'Silence', week: 6 },
]);

export function cloneSnapshot(snapshot) {
  return structuredClone(snapshot);
}

const edge = (from, to, w, task) => ({ id: `${task}:${from}-${to}`, from, to, w, task });

function initialSnapshot() {
  return {
    week: 0,
    nodes: PEOPLE.map(person => ({
      ...person, base: person.threshold, mood: BASE_MOOD, active: false, input: 0,
    })),
    edges: [
      ...CONCERN_EDGES.map(([from, to, w]) => edge(from, to, w, 'concern')),
      ...PROPOSAL_EDGES.map(([from, to, w]) => edge(from, to, w, 'proposal')),
    ],
    frictions: [],
    style: { sarah: 'supportive', amara: 'supportive' },
    invitations: [],
  };
}

const node = (snapshot, id) => snapshot.nodes.find(item => item.id === id);
const findEdge = (snapshot, from, to, task = 'concern') =>
  snapshot.edges.find(item => item.from === from && item.to === to && item.task === task);
const leadOf = (snapshot, team) => snapshot.nodes.find(item => item.team === team && item.role === 'lead');

function setEdge(snapshot, from, to, w, task = 'concern') {
  const existing = findEdge(snapshot, from, to, task);
  if (existing) existing.w = w;
  else snapshot.edges.push(edge(from, to, w, task));
}

// Sarah's "not now" arrives with rank: it suppresses the competing response directly.
export function dismissiveStance(snapshot) {
  const state = cloneSnapshot(snapshot);
  setEdge(state, 'sarah', 'lena', -0.38);
  setEdge(state, 'sarah', 'marcus', -0.3);
  setEdge(state, 'sarah', 'priya', -0.3);
  return state;
}

function applyDismissal(snapshot) {
  Object.assign(snapshot, dismissiveStance(snapshot));
  node(snapshot, 'marcus').threshold += 0.25;
  node(snapshot, 'priya').threshold += 0.1;
  // Everyone else in the room learns from what happened to Marcus without being addressed.
  ['jonah', 'ines', 'kai', 'tom'].forEach(id => { node(snapshot, id).threshold += 0.05; });
  ['kai', 'tom', 'jonah', 'ines', 'marcus', 'lena'].forEach(id => setEdge(snapshot, 'priya', id, -0.05, 'proposal'));
  snapshot.style.sarah = 'dismissive';
}

function contact(snapshot) {
  const weights = new Map();
  const add = (a, b, w) => {
    const key = a < b ? `${a}|${b}` : `${b}|${a}`;
    weights.set(key, (weights.get(key) || 0) + w);
  };
  snapshot.edges.filter(item => item.task === 'concern')
    .forEach(item => add(item.from, item.to, Math.abs(item.w)));
  snapshot.nodes.forEach((a, i) => snapshot.nodes.slice(i + 1).forEach(b => {
    if (a.team === b.team) add(a.id, b.id, 0.3);
  }));
  return weights;
}

const invitation = (snapshot, id) => snapshot.invitations
  .filter(item => item.id === id && item.until > snapshot.week && !(snapshot.absent || []).includes(item.via))
  .reduce((best, item) => Math.max(best, item.boost), 0);

export function effectiveThreshold(snapshot, id) {
  const person = node(snapshot, id);
  // A low mood raises the cost of speaking; an invitation into a smaller working session lowers it.
  return person.threshold - 0.15 * person.mood - invitation(snapshot, id);
}

export const voices = (snapshot, id) => effectiveThreshold(snapshot, id) <= UNCERTAIN + 1e-9;

export function advanceWeek(snapshot) {
  const next = cloneSnapshot(snapshot);
  const moods = new Map(next.nodes.map(item => [item.id, item.mood]));
  next.frictions.forEach(friction => {
    [friction.a, friction.b].forEach(id => moods.set(id, moods.get(id) - 0.4 * friction.intensity));
  });
  const weights = contact(next);
  const neighbours = new Map(next.nodes.map(item => [item.id, []]));
  weights.forEach((w, key) => {
    const [a, b] = key.split('|');
    neighbours.get(a).push([b, w]);
    neighbours.get(b).push([a, w]);
  });
  next.nodes.forEach(person => {
    const own = moods.get(person.id);
    const links = neighbours.get(person.id);
    const total = links.reduce((sum, [, w]) => sum + w, 0);
    const pull = total ? links.reduce((sum, [other, w]) => sum + w * (moods.get(other) - own), 0) / total : 0;
    person.mood = clamp(own + 0.3 * pull + 0.06 * (BASE_MOOD - own), -1, 1);
  });

  // Learning only happens when someone actually speaks; silence never tests the room.
  const spokeIn = new Map();
  next.nodes.filter(person => person.role !== 'lead').forEach(person => {
    if (!voices(snapshot, person.id)) return;
    const style = next.style[leadOf(next, person.team).id];
    const shift = style === 'supportive' ? -0.03 : style === 'dismissive' ? 0.02 : 0;
    spokeIn.set(person.team, shift);
    person.threshold = clamp(person.threshold + shift, person.base, 0.95);
    next.nodes.filter(other => other.team === person.team && other.role === 'member' && other.id !== person.id)
      .forEach(other => { other.threshold = clamp(other.threshold + shift / 10, other.base, 0.95); });
  });
  // The coordinator carries every concern to the lead, so she learns from each outcome directly.
  spokeIn.forEach((shift, team) => {
    const coordinator = next.nodes.find(item => item.team === team && item.role === 'coordinator');
    if (coordinator && !voices(snapshot, coordinator.id)) {
      coordinator.threshold = clamp(coordinator.threshold + shift, coordinator.base, 0.95);
    }
  });

  next.edges.forEach(item => {
    if (item.growTo !== undefined) item.w = Math.min(item.growTo, item.w + 0.03);
    if (item.fadeTo !== undefined) item.w = Math.max(item.fadeTo, item.w * 0.88);
  });
  next.frictions = next.frictions
    .map(friction => ({ ...friction, intensity: friction.intensity * friction.decay }))
    .filter(friction => friction.intensity > 0.02);
  next.week += 1;
  return next;
}

export function createModel({ friction = true } = {}) {
  const thursday = initialSnapshot();
  const dismissal = cloneSnapshot(thursday);
  applyDismissal(dismissal);
  const weeks = [dismissal];
  for (let week = 1; week <= 6; week++) {
    let state = weeks[week - 1];
    if (week === 1 && friction) {
      state = cloneSnapshot(state);
      // At the retro, Priya says Marcus should have brought proof. He hears a colleague taking Sarah's side.
      state.frictions.push({ a: 'marcus', b: 'priya', intensity: 0.8, decay: 0.93 });
    }
    if (week === 3) {
      state = cloneSnapshot(state);
      state.style.sarah = 'neutral';
    }
    weeks.push(advanceWeek(state));
  }
  const moments = { thursday, dismissal, week2: weeks[2], week6: weeks[6] };
  return {
    at(moment = 'thursday') {
      if (Number.isInteger(moment) && moment >= 0 && moment <= 6) return cloneSnapshot(weeks[moment]);
      if (!(moment in moments)) throw new RangeError(`Unknown timeline moment: ${moment}`);
      return cloneSnapshot(moments[moment]);
    },
    weeks: () => weeks.map(cloneSnapshot),
  };
}

function normalizeSignals(snapshot, signals) {
  const ids = new Set(snapshot.nodes.map(item => item.id));
  if (!signals || typeof signals !== 'object' || Array.isArray(signals)) {
    throw new TypeError('Signals must map people to input strengths.');
  }
  return Object.entries(signals).map(([id, spec]) => {
    if (!ids.has(id)) throw new RangeError(`Unknown signal recipient: ${id}`);
    const { value, step = 1 } = typeof spec === 'number' ? { value: spec } : spec;
    if (!Number.isFinite(value) || value < 0 || value > 1) {
      throw new RangeError('Input strengths must be finite numbers between 0 and 1.');
    }
    if (!Number.isInteger(step) || step < 1) throw new RangeError('Signal steps must be positive integers.');
    return { id, value, step };
  });
}

function validateRun(steps, retention) {
  if (!Number.isInteger(steps) || steps < 1 || steps > 40) {
    throw new RangeError('Steps must be an integer between 1 and 40.');
  }
  if (!Number.isFinite(retention) || retention < 0 || retention >= 1) {
    throw new RangeError('Retention must be a finite number from 0 up to, but not including, 1.');
  }
}

// Array-based core shared by the visual frames and the metrics, so both follow identical rules.
function propagate(snapshot, schedule, { steps, retention, task }) {
  const absent = new Set(snapshot.absent || []);
  const index = new Map(snapshot.nodes.map((item, i) => [item.id, i]));
  // Agreeing with the room carries no interpersonal risk, so a proposal uses each person's untouched threshold.
  const limits = snapshot.nodes.map(item => (task === 'concern' ? effectiveThreshold(snapshot, item.id) : item.base));
  const links = snapshot.edges
    .filter(item => item.task === task && !absent.has(item.from) && !absent.has(item.to))
    .map(item => [index.get(item.from), index.get(item.to), item.w]);
  const count = snapshot.nodes.length;
  let input = new Float64Array(count);
  let active = new Uint8Array(count);
  const history = [{ input, active }];
  for (let step = 1; step <= steps; step++) {
    const incoming = new Float64Array(count);
    links.forEach(([from, to, w]) => { if (active[from]) incoming[to] += w; });
    schedule.forEach(signal => { if (signal.step === step) incoming[index.get(signal.id)] += signal.value; });
    const nextInput = new Float64Array(count);
    const nextActive = new Uint8Array(count);
    snapshot.nodes.forEach((item, i) => {
      if (absent.has(item.id)) return;
      // An active node resets its accumulator; every edge reads only the preceding frame.
      nextInput[i] = clamp((active[i] ? 0 : input[i] * retention) + incoming[i]);
      nextActive[i] = nextInput[i] >= limits[i] - 1e-9 ? 1 : 0;
    });
    input = nextInput;
    active = nextActive;
    history.push({ input, active });
  }
  return history;
}

export function runActivation(snapshot, signals, { steps = 8, retention = 0.25, task = 'concern' } = {}) {
  validateRun(steps, retention);
  const history = propagate(snapshot, normalizeSignals(snapshot, signals), { steps, retention, task });
  return history.map(({ input, active }) => {
    const frame = cloneSnapshot(snapshot);
    frame.nodes.forEach((item, i) => { item.input = input[i]; item.active = Boolean(active[i]); });
    return frame;
  });
}

// Thursday's test: Marcus's and Priya's uncertain migration findings reach Sarah.
export function thursdayTest(snapshot) {
  const frames = runActivation(snapshot, { marcus: UNCERTAIN, priya: UNCERTAIN }, { steps: 6 });
  return frames.some(frame => frame.nodes.find(item => item.id === 'sarah').active);
}

export const reachesDecision = frames => frames.some(frame =>
  frame.nodes.some(item => item.active && item.role === 'lead'));

// How many people could get an uncertain concern to someone who can act, given one corroborating teammate.
export function capacity(snapshot, { team, absent = [] } = {}) {
  const state = cloneSnapshot(snapshot);
  state.absent = [...(state.absent || []), ...absent];
  const present = state.nodes.filter(item => item.role !== 'lead' && !state.absent.includes(item.id));
  const counted = snapshot.nodes.filter(item => item.role !== 'lead' && (!team || item.team === team));
  const cache = new Map();
  const order = new Map(state.nodes.map((item, i) => [item.id, i]));
  const leads = state.nodes.map((item, i) => (item.role === 'lead' ? i : -1)).filter(i => i >= 0);
  const pairReaches = (a, b) => {
    const key = `${a}|${b}`;
    if (!cache.has(key)) {
      const history = propagate(state, [{ id: a, value: UNCERTAIN, step: 1 }, { id: b, value: UNCERTAIN, step: 1 }],
        { steps: 6, retention: 0.25, task: 'concern' });
      const spoke = history.some(({ active }) => active[order.get(a)]);
      cache.set(key, spoke && history.some(({ active }) => leads.some(i => active[i])));
    }
    return cache.get(key);
  };
  const reached = counted.filter(person => present.some(other => other.id !== person.id
    && other.team === person.team && present.some(item => item.id === person.id)
    && pairReaches(person.id, other.id)));
  return { reached: reached.length, total: counted.length, ids: reached.map(item => item.id) };
}

export function climate(snapshot, team) {
  const people = snapshot.nodes.filter(item => !team || item.team === team);
  return people.reduce((sum, item) => sum + item.mood, 0) / people.length;
}

export function resilience(snapshot) {
  const candidates = snapshot.nodes.filter(item => item.role !== 'lead').map(item => item.id);
  return candidates.reduce((sum, id) => sum + capacity(snapshot, { absent: [id] }).reached, 0) / candidates.length;
}

export const MOVES = Object.freeze([
  { key: 'wait', label: 'Wait', analogy: 'decay without new input' },
  { key: 'repair', label: 'Repair in place', analogy: 'relearning on the same weights' },
  { key: 'separate', label: 'Separate them', analogy: 'pruning a connection' },
  { key: 'redistribute', label: 'Redistribute', analogy: 'dropout and forgetting' },
  { key: 'bridge', label: 'Add a bridge', analogy: 'a bypass route' },
]);

function moveTeam(snapshot, id, team) {
  const person = node(snapshot, id);
  person.team = team;
  snapshot.edges.filter(item => item.task === 'concern' && (item.from === id || item.to === id))
    .forEach(item => {
      const other = node(snapshot, item.from === id ? item.to : item.from);
      if (other.team !== team) item.fadeTo = 0.12;
    });
  const lead = leadOf(snapshot, team);
  const coordinator = snapshot.nodes.find(item => item.team === team && item.role === 'coordinator');
  [[id, lead.id, 0.1, 0.3], [id, coordinator.id, 0.1, 0.42]].forEach(([from, to, w, growTo]) => {
    setEdge(snapshot, from, to, w);
    findEdge(snapshot, from, to).growTo = growTo;
  });
}

export function applyMove(snapshot, move) {
  const state = cloneSnapshot(snapshot);
  if (move === 'wait') return state;
  if (move === 'repair') {
    state.style.sarah = 'supportive';
    setEdge(state, 'sarah', 'lena', 0.12);
    setEdge(state, 'sarah', 'marcus', 0);
    setEdge(state, 'sarah', 'priya', 0);
    ['kai', 'tom', 'jonah', 'ines', 'marcus', 'lena'].forEach(id => setEdge(state, 'priya', id, -0.4, 'proposal'));
    // Working sessions for a quarter so people get to test the room again.
    state.nodes.filter(item => item.team === 'a' && item.role !== 'lead')
      .forEach(item => state.invitations.push({ id: item.id, via: 'sarah', until: state.week + 12, boost: 0.05 }));
    // A mediated conversation is uncomfortable first, then the friction fades faster.
    state.frictions = state.frictions.map(friction => ({ ...friction, intensity: friction.intensity + 0.15, decay: 0.8 }));
    return state;
  }
  if (move === 'separate') {
    state.frictions = [];
    moveTeam(state, 'marcus', 'b');
    // Payments onboards a newcomer with working sessions.
    state.invitations.push({ id: 'marcus', via: 'amara', until: state.week + 8, boost: 0.1 });
    return state;
  }
  if (move === 'redistribute') {
    state.frictions = [];
    [['marcus', 'b'], ['ines', 'b'], ['kai', 'b'], ['noor', 'a'], ['felix', 'a'], ['sam', 'a']]
      .forEach(([id, team]) => moveTeam(state, id, team));
    state.nodes.filter(item => item.role !== 'lead').forEach(item => {
      item.threshold = Math.min(0.95, item.threshold + 0.04);
    });
    // Rotation pairs people who have not co-adapted: new direct routes to each lead.
    [['priya', 'sarah'], ['jonah', 'sarah'], ['noor', 'sarah'], ['tom', 'sarah'],
      ['marcus', 'amara'], ['ines', 'amara'], ['kai', 'amara']].forEach(([from, to]) => {
      setEdge(state, from, to, 0.05);
      findEdge(state, from, to).growTo = 0.3;
    });
    state.nodes.filter(item => item.team === 'b' && item.role !== 'lead' && ['marcus', 'ines', 'kai'].includes(item.id))
      .forEach(item => state.invitations.push({ id: item.id, via: 'amara', until: state.week + 8, boost: 0.1 }));
    return state;
  }
  if (move === 'bridge') {
    // Lena takes the quiet people's concerns 1:1, around the room that silenced them.
    ['marcus', 'priya'].forEach(id => state.invitations.push({ id, via: 'lena', until: Infinity, boost: 0.2 }));
    return state;
  }
  throw new RangeError(`Unknown move: ${move}`);
}

export function simulateMove(snapshot, move, weeks = FORK_WEEKS) {
  let state = applyMove(snapshot, move);
  const frames = [state];
  for (let week = 1; week <= weeks; week++) {
    state = advanceWeek(state);
    frames.push(state);
  }
  return frames;
}
