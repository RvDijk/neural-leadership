You Are a Weight — Decision intelligence field notes
=================================================

Field notes on applied AI, systems, and decision-making in engineering teams.

About
-----
This repository contains a scroll-driven story about how a group becomes able—or unable—to act on a concern. Six scenes follow fourteen people in two teams through evidence convergence, who speaks first, a pile-on without dissent, silence and mood spreading to bystanders, and five leader moves (wait, repair, separate, redistribute, bridge) compared side by side—including what happens when someone is away. A deterministic toy model powers the shared map and interactions; its numbers are illustrative, not measurements or predictions.

Goals
-----
- Record concrete examples from applied AI and engineering leadership
- Surface tradeoffs and constraints relevant to real teams
- Offer lightweight, readable artifacts that can be shared on LinkedIn or Slack

Graph thinking
--------------
The story borrows neural accumulation, thresholds, inhibition, and learning. People are nodes; signed, directed edges represent how an outward response supports or suppresses another response in one particular task—not trust scores. Activation runs synchronously through actual edges, with fading input and reset after a response. Learning is a separate change to the conditions of the next run. Each comparison holds evidence fixed where possible; the ending explores relational repair, not team reorganisation.

View locally
------------
Serve the repository with a simple static server:

```bash
python3 -m http.server 8000
# then open http://localhost:8000/story/
```

Run the model tests with Node.js:

```bash
node --test story/model.test.js
```

License
-------
This project is available under the MIT License — see `LICENSE`.

Contact
-------
Ruben van Dijk — https://www.linkedin.com/in/r-van-dijk-ai/

Notes
-----
- Analytics: the site uses a lightweight local `eventLayer` and GoatCounter.
- The story's numerical dynamics are explicit toy-model assumptions, not empirical findings.
- Tone: content is written as first-person field notes focused on systems, execution, and decision tradeoffs.
