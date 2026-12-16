# A&W Malaysia case study: Float Lab

Student concept for an A&W Malaysia business case study. Not affiliated with A&W.

**Float Lab** is a build-your-own Root Beer Float menu. AI recommends a combo from a short taste quiz, checks names customers give their creations, and drafts a launch kit for the monthly "Rakyat's Pick".

## Proposal

[`docs/float-lab-proposal.md`](docs/float-lab-proposal.md): the concept proposal outline, covering business assessment, growth opportunities, the AI solution, commercial assessment and execution plan, with sources.

## Prototype

`float-lab/index.html` is a single-file web page. Open it in a browser to try it, or use the public copy at https://aimxnasyraf.github.io/a-w-case-studies/

- **Build:** taste quiz, Float Matchmaker, four-part builder with a live price, a "Pair it with" step (coney dog, curly fries or waffle) that the AI also suggests, order code and share card
- **Gallery:** combos customers have shared, with likes
- **HQ dashboard:** trending combos, add-on revenue, Rakyat's Pick with launch kit, a "Make it a meal" card with best float-and-side pairings, taste insights by time of day

Opened as a plain file, it uses rule-based fallbacks for the AI steps and keeps orders in the browser. When it runs as a Claude artifact, it calls Claude for the AI steps and saves live orders. Live version: https://claude.ai/artifact/5L9uPD785nW5Zizc96WuWk

Float Lab is stage 1 of a wider plan: the same AI engine later runs a Coney and Fries Lab, a Waffle Lab and a full Meal Matchmaker (see the proposal).

## 3D scene (Vite + React Three Fiber)

`scene/` is a separate Vite app using three.js and React Three Fiber. It renders a frosted root beer mug with glass refraction, condensation, foam and a soft shadow; drag to orbit. All textures are drawn in code (`scene/src/textures.js`), so it uses no photos or logos. On every push to `main`, `.github/workflows/pages.yml` builds it and publishes it with the rest of the site at https://aimxnasyraf.github.io/a-w-case-studies/scene/ (the Float Lab prototype stays where it is).

```bash
npm install
npm run dev      # dev server with hot reload
npm run build    # production build to dist/
npm run preview  # serve the built dist/
```

The mug is in `scene/src/Mug.jsx`; lights, camera and controls are in `scene/src/App.jsx`. Config is in `vite.config.js`.

The float pictures on the Float Lab page (`float-lab/img/`, one per float, boost and crown combo) are rendered from this scene. Toppings are in `scene/src/Toppings.jsx`; add `?f=choc&b=milo&c=cream` to the scene URL to see one. To re-render all 24 after changing the scene, run `npm run dev` and then:

```bash
node scripts/render-floats.mjs http://localhost:5173/
```

The script needs Playwright with Chromium, which isn't a project dependency.

Menu, prices and the 5,000 sample orders on the dashboard are assumptions made for the demo.

## Screenshots

![Customer view](float-lab/screenshots/customer.png)

![HQ dashboard](float-lab/screenshots/hq.png)
