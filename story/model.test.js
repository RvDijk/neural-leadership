import test from 'node:test';
import assert from 'node:assert/strict';
import {
  capacity, climate, cloneSnapshot, createModel, dismissiveStance, effectiveThreshold, runActivation,
  simulateMove, thursdayTest, voices,
} from './model.js';

const activeIn = (frames, id) => frames.some(frame => frame.nodes.find(node => node.id === id).active);
const committed = frames => frames.at(-1).nodes.filter(node => node.active).length;
const model = createModel();

test('independent findings converge where one alone does not', () => {
  const thursday = model.at('thursday');
  assert.equal(activeIn(runActivation(thursday, { marcus: 0.7 }), 'lena'), false);
  const both = runActivation(thursday, { marcus: 0.7, priya: 0.7 });
  assert.equal(activeIn(both, 'lena'), true);
  assert.equal(activeIn(both, 'sarah'), true);
  assert.ok(both.at(-1).nodes.every(node => !node.active), 'activity fades without learning');
});

test('the first, highest-ranked signal suppresses competing responses; speaking last does not', () => {
  const room = dismissiveStance(model.at('thursday'));
  const first = runActivation(room, { sarah: 0.7, marcus: { value: 0.75, step: 2 }, priya: { value: 0.75, step: 2 } });
  assert.equal(activeIn(first, 'marcus'), false);
  assert.equal(activeIn(first, 'jonah'), false);
  const last = runActivation(room, { marcus: 0.75, priya: 0.75, sarah: { value: 0.7, step: 4 } });
  assert.equal(activeIn(last, 'lena'), true);
  assert.equal(activeIn(last, 'jonah'), true);
});

test('without inhibition a weak pitch runs away; inhibition lets only the supported pitch through', () => {
  const disinhibited = model.at('week2');
  const balanced = cloneSnapshot(disinhibited);
  balanced.edges.filter(edge => edge.task === 'proposal' && edge.from === 'priya').forEach(edge => { edge.w = -0.4; });
  const weak = { kai: 0.9, sarah: 0.9 };
  const strong = { ...weak, jonah: 0.9, ines: 0.9 };
  const run = (snapshot, signals) => runActivation(snapshot, signals, { task: 'proposal', steps: 10 });
  assert.equal(committed(run(disinhibited, weak)), 8);
  assert.equal(committed(run(balanced, weak)), 0);
  assert.equal(committed(run(balanced, strong)), 8);
});

test('the dismissal teaches observers too, and friction leaks into the mood of the whole team', () => {
  const thursday = model.at('thursday');
  const week6 = model.at('week6');
  assert.ok(effectiveThreshold(week6, 'ines') > effectiveThreshold(thursday, 'ines'));
  assert.equal(voices(week6, 'marcus'), false);
  assert.ok(capacity(week6, { team: 'a' }).reached < capacity(thursday, { team: 'a' }).reached);
  assert.equal(capacity(week6, { team: 'b' }).reached, 5);
  assert.ok(week6.nodes.find(node => node.id === 'tom').mood < thursday.nodes.find(node => node.id === 'tom').mood);
  assert.ok(climate(week6, 'a') < climate(week6, 'b'));
});

test('moves trade off differently: no single move wins every measure', () => {
  const start = model.at('week6');
  const end = move => simulateMove(start, move).at(-1);
  const [wait, repair, separate, redistribute, bridge] = ['wait', 'repair', 'separate', 'redistribute', 'bridge'].map(end);
  assert.equal(voices(wait, 'marcus'), false, 'time alone gives silence no new evidence');
  assert.ok(climate(separate) > climate(wait), 'pruning the friction lifts mood');
  assert.equal(thursdayTest(separate), false, 'but the migration knowledge has left the team');
  assert.equal(thursdayTest(repair), true);
  assert.equal(thursdayTest(bridge), true);
  const withoutLena = snapshot => capacity(snapshot, { absent: ['lena'] }).reached;
  assert.ok(withoutLena(redistribute) > withoutLena(repair), 'rotation leaves routes that do not need Lena');
  assert.ok(withoutLena(bridge) <= withoutLena(wait), 'the bridge depends on its broker');
  const dip = simulateMove(start, 'redistribute').slice(1, 6).map(state => capacity(state).reached);
  assert.ok(Math.min(...dip) < capacity(start).reached, 'new teams forget routes before they learn new ones');
});

test('snapshots are independent and invalid input is reported', () => {
  const a = model.at('week6');
  a.nodes[0].threshold = 1;
  assert.notEqual(model.at('week6').nodes[0].threshold, 1);
  assert.throws(() => model.at('missing'), RangeError);
  assert.throws(() => runActivation(a, { outsider: 1 }), RangeError);
  assert.throws(() => runActivation(a, { marcus: NaN }), RangeError);
  assert.throws(() => runActivation(a, { marcus: { value: 0.5, step: 0 } }), RangeError);
  assert.throws(() => runActivation(a, {}, { retention: 1 }), RangeError);
  assert.throws(() => simulateMove(a, 'fire-everyone'), RangeError);
});
