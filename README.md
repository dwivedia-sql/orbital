# ORBITAL

**Understand the System. Master the Mission.**

### ▶ Play it now: [dwivedia-sql.github.io/orbital](https://dwivedia-sql.github.io/orbital/)

No install needed. **For judges, about 5 minutes:**

1. Open the link above on a laptop or desktop in **Chrome or Edge**.
2. Click **Quick demo · Mission 01**, then **Start mission**.
3. Follow the glowing outlines. The guided walkthrough takes you from a broken power system to a full repair and your results.

If the 3D feels slow on your computer, press **Esc** and set **Graphics** to **Performance**.

Everything below explains how it works and how to run it from this code.

ORBITAL is an immersive engineering education platform. Students become the systems engineer of a lunar research station and learn applied physics by diagnosing and repairing simulated failures with virtual instruments. Every reading comes from a live circuit solver, so the only way to fix the station is to understand it.

**TSA theme fit:** troubleshooting is a skill students rarely get to *practice*, because live electrical equipment is unsafe and expensive. ORBITAL makes that practice safe, repeatable and measurable.

Version 0.1 (district build) ships **Mission 01: Power Failure**, which teaches voltage, current, resistance, Ohm's law, continuity and structured troubleshooting.

---

## Run it

Requires Node.js 20 or newer.

```bash
npm install
```

```bash
npm run demo
```

`npm run demo` builds the app and serves it at `http://localhost:4173`. After `npm install`, everything runs offline: fonts, textures and 3D content are bundled or generated in code, and no paid API or cloud service is involved.

### Updating

```bash
git pull && npm run demo
```

`npm run demo` and `npm run dev` first check that every package in `package-lock.json` is installed at the right version. If an update added a package, they install it automatically (this step needs internet). If nothing is missing, the check finishes instantly and stays offline.

For development with hot reload:

```bash
npm run dev
```

**Shortcuts for presenting**

| URL / key | Effect |
| --- | --- |
| `http://localhost:4173/#demo` | Skips straight to the Mission 01 briefing in presentation mode |
| `P` (presentation mode) | Opens the power panel from anywhere in the station |
| `Esc` | Releases the mouse and opens the menu: reset mission, back to start position, walk to the power panel, graphics quality |
| `F` | Shows or hides the frame-rate (FPS) readout |
| `H` | Asks for a hint (also a button in the power panel; each new hint costs 2 points) |

If the demo laptop struggles, set **Graphics → Performance** in Mission Control or the pause menu.

## Controls

Choose a navigation mode in the mission briefing (or switch any time from the `Esc` menu).

**Click to move** (no gaming experience needed): click any object, or a button in the *Go to* bar, and you walk there and it opens. Drag to look around. `H` hint, `Esc` menu.

**Free look:**

| Input | Action |
| --- | --- |
| `W A S D` | Move |
| Mouse | Look |
| `E` or left click | Interact with what the crosshair is on |
| `Shift` | Sprint |
| `Esc` | Release mouse, open menu |

## Mission 01 in one paragraph

Habitat Module B has gone dark and its CO₂ scrubber has stalled, while comms still work. At the power distribution unit the student uses a digital multimeter (voltage, clamp current, resistance) on a live ladder schematic. They discover that a component which *looks* fine is dropping most of the bus voltage, use V and I to compute its resistance, lock out the main breaker, replace the part, re-energize and verify. The solver decides whether the repair worked: a wrong-value resistor overvolts or starves the loads, an undersized fuse blows, and an oversized fuse fails protection review.

---

## Learning aids

- **Guided walkthrough** (presentation mode, on by default): 13 one-action steps that outline exactly what to click and advance automatically when each is done. A glowing marker points to the power panel in the 3D room.
- **Hints** follow the student's progress through the troubleshooting method (verify supply, trace, isolate, lock out, replace, re-energize, verify). They never name the faulty part; a second request while isolating narrows the search to a region of the circuit. Each distinct hint costs 2 points, shown in the debrief.
- **Glossary**: 28 plain-English definitions. Terms are underlined in field notes, the inspector, meter help, the briefing and the debrief; hover for a definition, or open the searchable Glossary panel.

## Accessibility

Open **Accessibility** from the landing page, Mission Control, the mission briefing or the pause menu. Settings are saved on the computer.

| Setting | What it does |
| --- | --- |
| Text size | Normal, Large or Extra large for every reading area |
| High contrast | Brighter text and stronger outlines |
| Easy-read font | Switches to Atkinson Hyperlegible, designed by the Braille Institute so similar letters are easy to tell apart |
| Color-blind friendly colors | Okabe-Ito palette (blue, orange, purple) instead of green, amber and red, including the 3D indicator lights |
| Reduce motion and flashing | Stops flickering lights, blinking indicators, head bob and animations; also follows the computer's own reduced-motion setting |
| Read instructions aloud | Speaks walkthrough steps, hints and explanations with the computer's built-in voice (works offline) |
| Look speed | Slows down or speeds up mouse and drag look |

Always on: screen-reader announcements for every measurement and key event, full keyboard control (Tab and Enter, with visible focus outlines), status shown as text as well as color, and **Click to move** navigation for anyone who can't aim with a mouse.

## Architecture

```
src/
├── simulation/circuit/   Pure TypeScript circuit engine (no UI, no 3D)
│   ├── solver.ts         Modified Nodal Analysis DC solver
│   ├── linearSolve.ts    Gaussian elimination with partial pivoting
│   ├── protection.ts     Fuse blowing with deterministic overload cascade
│   └── measurements.ts   Voltmeter, clamp meter, Thevenin ohmmeter
├── missions/powerFailure/  Mission rules (pure, unit tested)
│   ├── station.ts        Netlist, test points, rated parts
│   ├── faults.ts         Four failure modes, seeded selection
│   ├── evaluate.ts       Load operating windows, protection review
│   ├── meter.ts          Multimeter state machine
│   ├── scoring.ts        Deterministic 100-point scoring
│   ├── insights.ts       Contextual "field notes"
│   ├── objectives.ts     Work order derived from state
│   └── debrief.ts        Repair explanation from before/after solutions
├── state/                zustand stores: app navigation, mission, progress
├── scene/                React Three Fiber station (reads state, never writes physics)
├── controls/             Input layer: free look (pointer lock, WASD) and click to move (A* pathfinding)
└── ui/                   Screens, HUD, power panel
```

**Separation of concerns.** Physics and mission rules are plain TypeScript with no React or Three.js imports, so they are unit tested in isolation. The 3D scene and UI subscribe to state; the only way to change the station is through the mission store, which re-solves the circuit after every action.

**One source of truth.** The station is stored as a configuration (installed parts, switch positions, hidden faults). The netlist is derived from it on every change, so the schematic, the 3D room, the meter and the scoring can never disagree.

**WebXR readiness.** Interaction is a ray: it comes from the centre of the camera in free look and from the mouse cursor in click-to-move; in VR it would come from a controller. Locomotion lives only in `controls/DesktopControls.tsx`. A WebXR session can replace those two pieces without touching the scene, simulation or UI.

### The circuit solver

`solveCircuit` builds the Modified Nodal Analysis system used by SPICE:

```
┌ G  B ┐ ┌ v ┐   ┌ i ┐
└ Bᵀ 0 ┘ └ j ┘ = └ e ┘
```

`G` holds conductances (Kirchhoff's current law with Ohm's law per branch), `B` couples voltage sources, `v` are node voltages and `j` source currents. A tiny conductance (GMIN, 1 nS) from every node to ground keeps the matrix solvable when switches isolate parts of the circuit, and also behaves like a real voltmeter's input impedance: the full supply appears across an open switch, exactly as on a bench.

The ohmmeter deactivates sources and injects a 1 mA test current, so it reports the Thevenin resistance between its probes. That includes parallel paths, which is why an in-circuit reading of a 47 Ω resistor shows about 29 Ω until the student isolates it.

## Testing

```bash
npm test
```

60 Vitest tests cover textbook circuits (series, parallel, Kirchhoff's laws, open switches, fuse cascades, Thevenin resistance), every fault scenario and its repair, every wrong-part outcome, the multimeter, and the scoring rules.

```bash
npm run test:e2e
```

The end-to-end test drives the full demonstration path in a headless browser against the dev server (start `npm run dev` first; on a new machine run `npx playwright install chromium` once). It checks the meter readings, safety enforcement, restoration, scoring, presenter reset, progress persistence, and that the app makes no external network requests.

## Scoring (deterministic, shown to the student)

| Criterion | Points | Rule |
| --- | --- | --- |
| System restoration | 40 | Every load inside its operating window, every fuse sized for its wiring |
| Correct diagnosis | 20 | 20 − 8 per healthy component serviced before the faulty one |
| Measurement evidence | 15 | 10 for a reading isolating the fault before servicing it, 5 for current in the faulted path |
| Verification | 10 | A live habitat-side reading after restoration |
| Efficiency & safety | 15 | 15 − 5 per unnecessary or incorrect replacement or safety violation, − 2 per hint |

## Roadmap (planned, not built)

- Mission 02: Thermal Control (heat transfer, temperature regulation, cooling)
- Mission 03: Water Recovery (filtration, fluid flow, resource optimization)
- Full WebXR headset support and VR controller interaction
- Failure Lab sandbox, interconnected station systems
- Engineering analytics and adaptive learning pathways

See `docs/` for the demo script, a code tour for the judging interview, the development assistance record, and credits for the open-source libraries and fonts.
