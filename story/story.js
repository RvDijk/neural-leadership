import { lazyBuild, clamp } from './lib.js';
import { createModel } from './model.js';
import { mountMiniMap } from './scenes/minimap.js';

if ('paintWorklet' in CSS) {
  CSS.paintWorklet.addModule('emergence-worklet.js').catch(() => {});
}

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(error => console.warn('Service worker registration failed:', error));
  });
}

const CITES = {
  dayan2001: 'Dayan & Abbott (2001). Theoretical Neuroscience: Computational and Mathematical Modeling of Neural Systems. MIT Press.',
  hebb1949: 'Hebb, D. O. (1949). The Organization of Behavior. Wiley.',
  'bi-poo1998': 'Bi & Poo (1998). Synaptic modifications in cultured hippocampal neurons: dependence on spike timing, synaptic strength, and postsynaptic cell type. Journal of Neuroscience, 18(24).',
  baumeister2001: 'Baumeister et al. (2001). Bad is stronger than good. Review of General Psychology, 5(4).',
  gottman1999: 'Gottman & Silver (1999). The Seven Principles for Making Marriage Work. The often-quoted ratio is not a universal team threshold.',
  frantz2005: 'Frantz & Bennigson (2005). Better late than early: the influence of timing on apology effectiveness. Journal of Experimental Social Psychology, 41(2).',
  detert2011: 'Detert & Edmondson (2011). Implicit voice theories. Academy of Management Journal, 54(3).',
  edmondson1999: 'Edmondson (1999). Psychological safety and learning behavior in work teams. Administrative Science Quarterly, 44(2).',
  barsade2002: 'Barsade (2002). The ripple effect: emotional contagion and its influence on group behavior. Administrative Science Quarterly, 47(4).',
  sy2005: 'Sy, Côté & Saavedra (2005). The contagious leader. Journal of Applied Psychology, 90(2).',
  granovetter1978: 'Granovetter (1978). Threshold models of collective behavior. American Journal of Sociology, 83(6).',
  centola2007: 'Centola & Macy (2007). Complex contagions and the weakness of long ties. American Journal of Sociology, 113(3).',
  morrison2000: 'Morrison & Milliken (2000). Organizational silence. Academy of Management Review, 25(4).',
  strogatz2018: 'Strogatz (2018). Nonlinear Dynamics and Chaos, 2nd edition. CRC Press.',
  srivastava2014: 'Srivastava et al. (2014). Dropout: a simple way to prevent neural networks from overfitting. Journal of Machine Learning Research, 15.',
  burt2004: 'Burt (2004). Structural holes and good ideas. American Journal of Sociology, 110(2).',
  bengio1994: 'Bengio, Simard & Frasconi (1994). Learning long-term dependencies with gradient descent is difficult. IEEE Transactions on Neural Networks, 5(2).',
  he2016: 'He et al. (2016). Deep residual learning for image recognition. Proceedings of CVPR.',
  vaswani2017: 'Vaswani et al. (2017). Attention is all you need. Advances in Neural Information Processing Systems, 30.',
  ocasio1997: 'Ocasio (1997). Towards an attention-based view of the firm. Strategic Management Journal, 18(S1).',
  simon1947: 'Simon (1947). Administrative Behavior. Macmillan.',
  granovetter1973: 'Granovetter (1973). The strength of weak ties. American Journal of Sociology, 78(6).',
  rajkumar2022: 'Rajkumar et al. (2022). A causal test of the strength of weak ties. Science, 377(6612).',
  hoobler2006: 'Hoobler & Brass (2006). Abusive supervision and family undermining as displaced aggression. Journal of Applied Psychology, 91(5).',
  mawritz2012: 'Mawritz et al. (2012). A trickle-down model of abusive supervision. Personnel Psychology, 65(2).',
  vazire2010: 'Vazire (2010). Who knows what about a person? The self–other knowledge asymmetry model. Journal of Personality and Social Psychology, 98(2).',
  isaacson2011: 'Isaacson & Scanziani (2011). How inhibition shapes cortical activity. Neuron, 72(2).',
  detert2007: 'Detert & Burris (2007). Leadership behavior and employee voice: is the door really open? Academy of Management Journal, 50(4).',
  janis1972: 'Janis (1972). Victims of Groupthink. Houghton Mifflin.',
  bandura1977: 'Bandura (1977). Social Learning Theory. Prentice Hall.',
  felps2006: 'Felps, Mitchell & Byington (2006). How, when, and why bad apples spoil the barrel. Research in Organizational Behavior, 27.',
  lecun1990: 'LeCun, Denker & Solla (1990). Optimal brain damage. NIPS 2. Pruning removes low-importance weights; separating people may remove something needed.',
  huckman2009: 'Huckman, Staats & Upton (2009). Team familiarity, role experience, and performance. Management Science, 55(1).',
  mccloskey1989: 'McCloskey & Cohen (1989). Catastrophic interference in connectionist networks. Psychology of Learning and Motivation, 24.',
};

function wireCitations() {
  const tip = document.getElementById('cite-tooltip');
  document.querySelectorAll('.cite-inline').forEach(cite => {
    const source = CITES[cite.dataset.cite];
    if (!source) return;
    cite.setAttribute('role', 'button');
    cite.setAttribute('tabindex', '0');
    cite.setAttribute('aria-label', `Citation: ${source}. Activate to jump to bibliography entry.`);
    cite.setAttribute('aria-describedby', 'cite-tooltip');
    const show = (x, y) => {
      tip.textContent = source;
      tip.hidden = false;
      const rect = tip.getBoundingClientRect();
      tip.style.left = `${clamp(x + 12, 8, window.innerWidth - rect.width - 8)}px`;
      tip.style.top = `${clamp(y + 12, 8, window.innerHeight - rect.height - 8)}px`;
    };
    cite.addEventListener('mouseenter', event => show(event.clientX, event.clientY));
    cite.addEventListener('mousemove', event => show(event.clientX, event.clientY));
    cite.addEventListener('mouseleave', () => { tip.hidden = true; });
    cite.addEventListener('focus', () => {
      const rect = cite.getBoundingClientRect();
      show(rect.left, rect.bottom);
    });
    cite.addEventListener('blur', () => { tip.hidden = true; });
    const jump = () => {
      const target = document.getElementById(`ref-${cite.dataset.cite}`);
      if (!target) return;
      target.closest('details')?.setAttribute('open', '');
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      target.classList.add('highlight');
      window.setTimeout(() => target.classList.remove('highlight'), 3000);
    };
    cite.addEventListener('click', jump);
    cite.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        jump();
      }
    });
  });
}

function wireTOC() {
  const toggle = document.querySelector('.toc__toggle');
  const list = document.getElementById('toc-list');
  if (!toggle || !list) return;
  toggle.addEventListener('click', () => {
    toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') !== 'true'));
  });
  document.addEventListener('click', event => {
    if (event.target instanceof Element && !event.target.closest('.toc')) {
      toggle.setAttribute('aria-expanded', 'false');
    }
  });
  const links = [...list.querySelectorAll('a')];
  const sections = links.map(link => ({
    link,
    section: document.getElementById(link.getAttribute('href').slice(1)),
  })).filter(item => item.section);
  if (!('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver(entries => {
    const visible = entries.filter(entry => entry.isIntersecting)
      .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
    if (!visible) return;
    links.forEach(link => link.classList.toggle(
      'active',
      link.getAttribute('href') === `#${visible.target.id}`,
    ));
  }, { threshold: [0.2, 0.45, 0.7] });
  sections.forEach(({ section }) => observer.observe(section));
}

const model = createModel();
const miniMap = mountMiniMap(document.getElementById('network-minimap'), model);
import('./scenes/story-views.js').then(({ buildStoryViews }) => {
  buildStoryViews(model, miniMap);
}).catch(error => console.error('Unable to build story scenes:', error));
lazyBuild('#sketch-stage', () => {
  import('./scenes/sketch.js').then(module => module.default())
    .catch(error => console.error('Unable to build the sketch scene:', error));
});

wireCitations();
wireTOC();

const wordCount = (document.body.innerText || '').trim().split(/\s+/).filter(Boolean).length;
const readTime = document.getElementById('read-time');
if (readTime) readTime.textContent = `≈ ${Math.max(1, Math.round(wordCount / 200))} min read`;

function pushEvent(name, props = {}) {
  window.eventLayer = window.eventLayer || {
    events: [],
    push(event) { this.events.push(event); },
  };
  window.eventLayer.push({ name, props, ts: Date.now() });
}

const progressBar = document.getElementById('progress-bar');
if (progressBar) {
  const thresholds = [25, 50, 75, 100];
  const fired = new Set();
  const updateProgress = () => {
    const total = document.documentElement.scrollHeight - window.innerHeight;
    const percent = total > 0 ? Math.min(100, Math.round(window.scrollY / total * 100)) : 100;
    progressBar.style.width = `${percent}%`;
    thresholds.forEach(threshold => {
      if (percent >= threshold && !fired.has(threshold)) {
        fired.add(threshold);
        pushEvent('scroll_depth', { depth: threshold });
      }
    });
  };
  window.addEventListener('scroll', updateProgress, { passive: true });
  updateProgress();
}

document.addEventListener('click', event => {
  if (!(event.target instanceof Element)) return;
  const link = event.target.closest('a');
  if (!link?.href) return;
  const url = new URL(link.href, location.href);
  if (url.hostname !== location.hostname) pushEvent('outbound_link_click', { href: link.href });
});
pushEvent('page_view', { path: location.pathname });
