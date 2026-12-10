import { MOMENTS } from '../model.js';
import { renderGraph } from './graph.js';

export function mountMiniMap(host, model) {
  if (!host) return null;
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'mini-map__toggle';
  toggle.setAttribute('aria-controls', 'mini-map-content');
  const body = document.createElement('div');
  body.className = 'mini-map__body';
  body.id = 'mini-map-content';
  const title = document.createElement('p');
  title.className = 'mini-map__title';
  title.textContent = 'Same 14 people · two teams';
  const graph = document.createElement('div');
  graph.className = 'mini-map__graph';
  const readout = document.createElement('p');
  readout.className = 'mini-map__readout';
  readout.setAttribute('aria-live', 'polite');
  const timelineControls = document.createElement('div');
  timelineControls.className = 'mini-map__timeline';
  MOMENTS.forEach(point => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = point.label;
    button.setAttribute('aria-label', `Show ${point.label} in the team map`);
    button.dataset.key = point.key;
    timelineControls.appendChild(button);
  });
  body.append(title, graph, readout, timelineControls);
  host.replaceChildren(toggle, body);
  host.classList.add('is-collapsed');
  const updateToggle = () => {
    const expanded = !host.classList.contains('is-collapsed');
    toggle.setAttribute('aria-expanded', String(expanded));
    toggle.textContent = expanded ? 'Hide team map' : 'Team map';
  };
  toggle.addEventListener('click', () => {
    host.classList.toggle('is-collapsed');
    updateToggle();
  });
  updateToggle();

  let manualLock = false;
  let shownKey = null;
  function draw(snapshot, label, selectedKey = null) {
    shownKey = selectedKey;
    graph.replaceChildren(renderGraph(snapshot, {
      mood: true, silence: true, compact: true, labels: true, width: 640, height: 320, radius: 100,
    }));
    readout.textContent = label;
    timelineControls.querySelectorAll('button').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.key === selectedKey));
    });
  }
  const drawMoment = key => {
    if (key !== shownKey) draw(model.at(key), MOMENTS.find(point => point.key === key).label, key);
  };

  timelineControls.addEventListener('click', event => {
    const button = event.target.closest('button[data-key]');
    if (!button) return;
    manualLock = true;
    drawMoment(button.dataset.key);
  });
  const sections = [...document.querySelectorAll('.scene[data-time]')];
  const follow = () => {
    if (manualLock) return;
    let best = null;
    let bestHeight = 0;
    sections.forEach(section => {
      const rect = section.getBoundingClientRect();
      const height = Math.min(window.innerHeight, rect.bottom) - Math.max(0, rect.top);
      if (height > bestHeight) { best = section; bestHeight = height; }
    });
    if (best) drawMoment(best.dataset.time);
  };
  window.addEventListener('scroll', () => {
    manualLock = false;
    follow();
  }, { passive: true });
  drawMoment('thursday');
  follow();
  return {
    showSnapshot(snapshot, label) {
      manualLock = true;
      draw(snapshot, label);
    },
  };
}
