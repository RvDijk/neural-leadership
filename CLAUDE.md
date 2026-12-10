# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this project is

A static, no-build scroll-driven interactive story (`story/index.html`) deploying to GitHub Pages from the `story/` directory. There is no package.json or bundler; browser JavaScript uses native ES modules. The pure network model has a Node test suite.

## Running locally

```bash
python3 -m http.server 8000
# open http://localhost:8000/story/
```

There is no build step. Editing any file in `story/` is immediately visible on reload.

## Deployment

Pushing to `main` triggers `.github/workflows/deploy.yml`, which uploads `story/` as a GitHub Pages artifact and deploys it. The root directory is **not** published — only `story/`.

## Architecture

All source lives in `story/`:

| File | Role |
|------|------|
| `index.html` | Six scenes across three movements (Activation, Contagion, Rewiring) and a final sketch |
| `story.js` | Boot module — wires citations, TOC, service worker, analytics, shared model, and scene modules |
| `lib.js` | Shared helpers exported as ESM: `el`, `clamp`, `rng`, `onceVisible`, `lazyBuild`, `SVG` |
| `model.js` | Pure, deterministic 14-person, two-team model: canonical snapshots, signed task-specific activation, mood contagion, friction, vicarious learning, leader moves (`MOVES`, `simulateMove`), and toy metrics (`capacity`, `climate`, `resilience`) |
| `model.test.js` | Node built-in tests for model invariants; run with `node --test story/model.test.js` |
| `scenes/graph.js` | Shared SVG renderer: two-team layout, signed edges, friction, mood fill, silence and absence states |
| `scenes/minimap.js` | Persistent team map; follows the story `MOMENTS` and shows interactive frames and selected futures |
| `scenes/story-views.js` | Scene views (`convergence`, `firstvoice`, `pileon`, `silence`, `fork`, `dropout`) built from copies of model snapshots |
| `scenes/sketch.js` | Small, freeform network sketch for the closing note |
| `attractor.js` | Retained legacy Three.js landscape; not loaded by the current story |
| `sw.js` | Service worker; caches core static assets for offline + fast repeat-visit |
| `emergence-worklet.js` | CSS Houdini paint worklet registered conditionally |
| `style.css`, `sequence.css` | Shared visual system and the restructured story/map styles |
| `banner.png` | OG image (rendered from `banner.svg`) |
| `banner.svg` | Source SVG for `banner.png` |

### Key patterns

**Model isolation**: each story scene starts from `model.at(moment)`. Interactive changes use a copied snapshot, so exploration cannot alter the canonical story or another scene. `runActivation()` returns independent frames and never changes the supplied snapshot. Learning changes thresholds and task-specific influences separately from activation.

**Scene activation**: lightweight SVG story views are built after boot. Activation playback has a manual step scrubber; reduced-motion users get the final frame and can inspect earlier steps manually. The final sketch is lazy-built with `lazyBuild()`.

**Map visibility**: the optional persistent map starts collapsed on all screen sizes so it cannot cover the main scene controls.

**Timeline**: fourteen people in two teams (Platform, led by Sarah; Payments, led by Amara) follow an illustrative sequence: Thursday concern, dismissal, week-2 pile-on, week-6 silence. From week 6, five leader moves (wait, repair, separate, redistribute, bridge) are simulated side by side for 26 weeks. Edge weights are signed task-specific influences, not relationship or trust scores. A lit node means an outward response, not agreement or wellbeing. Numerical thresholds, time steps, and learning rates are toy assumptions, not measurements or predictions.

**Analytics**: `window.eventLayer` records page_view, scroll_depth, and outbound-link events locally; GoatCounter is included for site counts.

### SVG construction convention

Network SVGs are drawn by `renderGraph()` in `scenes/graph.js`, used by both `scenes/story-views.js` and `scenes/minimap.js`.

## Content structure

The sequence has six scenes and final field notes. Each story scene is a `<section class="scene" id="act-N" data-time="...">` with `.scene__copy` and `.scene__stage`. The section's `data-time` (a `MOMENTS` key: `thursday`, `dismissal`, `week2`, `week6`) selects its place in the story map; the stage's `data-time` selects the starting snapshot for its independent comparison. Scenes are linked from a floating `<nav class="toc">`.

The narrative follows Sarah and Marcus through neural/graph metaphors for leadership behaviour. Citations in `[...]` syntax are wired to hover-tooltips and jump to `<footer .bibliography>`. Distinguish research findings from the story's metaphors and toy-model assumptions.

**Analytics**: GoatCounter script placeholder lives at the bottom of `index.html`. Replace `YOUR-SITE` with the account code after signing up at goatcounter.com. The local `window.eventLayer` continues to fire regardless.

## Expert lenses for quality work

When working on this project, adopt the relevant lens for the task. Combining multiple lenses produces the best results.

**Biological and computational neural network theory**
Hebbian plasticity, STDP (spike-timing-dependent plasticity), LTP/LTD, backpropagation, dropout regularisation, attention mechanisms and transformer architecture, emergent computation. Use this to verify that neural analogies are scientifically grounded and not accidentally inverted (e.g. STDP: pre before post strengthens; post before pre weakens — the direction matters for the story's claims).

**Social network analysis and organisational dynamics**
Granovetter (weak ties), Burt (structural holes), Jackson (network position and influence), Cross & Parker (ONA methodology), Pentland (sociometrics). Betweenness, closeness, and eigenvector centrality; cut vertices and bridges; cascade dynamics. Use this to ensure graph-theory claims map accurately to real organisational behaviour and are not over-generalised.

**Dynamic graph theory and network evolution**
Barabási-Albert preferential attachment, Watts-Strogatz small-world networks, temporal graph dynamics, network resilience and robustness. Use this to reason about how the network changes over time — currently underrepresented in the story; a fruitful area for new scenes.

**Scrollytelling and interactive data visualisation**
SVG animation, CSS scroll-driven animations (`animation-timeline: view()`), IntersectionObserver, View Transitions API, Web Audio API, CSS `@property`, Houdini paint worklets. Use this to keep visual metaphors precise: the animation should enact the concept, not merely illustrate it. Every interactive element should reward exploration.

**Narrative structure and literary craft**
Act structure, the role of a recurring character arc (Sarah/Marcus), show-don't-tell, earned emotional resonance, the difference between a reveal and an explanation. Use this to evaluate whether new scenes are genuinely illuminating or are just adding information. The site's intent is to *inspire*, not to teach a framework. A concept earns its place by changing how the reader sees something — not by being interesting in itself.

**Leadership theory and organisational behaviour**
Psychological safety (Edmondson), Lencioni's trust model, Argyris's double-loop learning, Weick's sensemaking, situational leadership. Use this to flag when content risks being read prescriptively ("do X to achieve Y") rather than observationally ("here is a dynamic you might recognise"). The site is field notes, not a playbook.

**Science communication and accessible writing**
When editing copy or writing new acts: prefer concrete specifics over abstractions, narrative before formula, a single precise claim over a cluster of related ones. Avoid hedging language that dilutes the insight ("this *might* suggest that..."). The reader should feel something clicked, not that they've been briefed.
