# ORBITAL

### ▶ Play it now: [dwivedia-sql.github.io/orbital](https://dwivedia-sql.github.io/orbital/)

No install needed. **For judges, about 5 minutes:**

1. Open the link above on a laptop or desktop in **Chrome or Edge**.
2. Click **Play Mission 1**, then **Start mission**.
3. Click whatever is outlined. The guided walkthrough shows each step of the repair, then your score.
4. For Mission 02, click **Mission Control**, pick **02 Thermal Control** and play it the same way.

If the 3D feels slow on your computer, press **Esc** and set **Graphics** to **Performance**.

## What it is

ORBITAL is a practice game for electrical troubleshooting. The player is the engineer at a research base on the Moon. Part of the base has lost power, and they use a multimeter, the circuit diagram and spare parts to find the broken part and replace it. A circuit simulator calculates every meter reading and decides whether each repair works.

**Why we built it:** students learn V = IR in class, but most never get to troubleshoot a real circuit, because practicing on live electrical equipment is unsafe and expensive. ORBITAL lets them practice on a simulated circuit as many times as they want, and the score shows what they did well and what to improve.

There are two missions, and they run on the same circuit simulator, meter, scoring and 3D room:

- **Mission 01: Power Failure** covers voltage, current, resistance, Ohm's law, continuity and a step-by-step troubleshooting method.
- **Mission 02: Thermal Control** adds voltage dividers and sensors. The room is too hot, every part has power, and the thermostat is wrong. The player has to work out what the thermostat actually measures before they can find what is fooling it.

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
| `http://localhost:4173/#demo` | Skips straight to the Mission 1 briefing in Learn mode |
| `P` (Learn mode) | Opens the power panel from anywhere in the station |
| `Esc` | Releases the mouse and opens the menu: reset mission, back to start position, walk to the power panel, graphics quality |
| `F` | Shows or hides the frame-rate (FPS) readout |
| `H` | Asks for a hint (also a button in the power panel; each new hint costs 2 points) |

If the demo laptop struggles, set **Graphics → Performance** in Mission Control or the pause menu.

## Modes

| Mode | What it does |
| --- | --- |
| **Learn** (default) | The same fault every time, with the guided walkthrough (and its 4 understanding checks) on by default. Use this for demos and first-time players. |
| **Practice** | One of five faults at random, chosen from a seed number, with no walkthrough. The Next step card still explains the controls. |

In the code, Learn is `'presentation'` and Practice is `'training'`.

## Controls

Choose a navigation mode in the mission briefing (or switch any time from the `Esc` menu). **Click to move** is the default.

**Click to move** (no gaming experience needed): click any object, or a button in the *Go to* bar, and you walk there and it opens. Drag to look around. `H` hint, `Esc` menu.

**Free look:**

| Input | Action |
| --- | --- |
| `W A S D` | Move |
| Mouse | Look |
| `E` or left click | Interact with what the crosshair is on |
| `Shift` | Sprint |
| `Esc` | Release mouse, open menu |

## VR mode (optional)

VR is **off by default**; the desktop game is unchanged. Turn it on with **VR → On** in Mission Control or the `Esc` menu, start the mission, then press **Enter VR** in the status panel.

- **With a headset** (Meta Quest in its browser, or a PC headset in Chrome or Edge), ORBITAL uses it.
- **Without one**, a built-in emulator (Meta's Immersive Web Emulation Runtime) stands in for a Quest 3: on-screen controls move the headset and controllers and press their buttons, so anyone can try VR on a laptop.

| Controller | Action |
| --- | --- |
| Left thumbstick | Walk where you are looking (walls stop you) |
| Right thumbstick | Turn 30° at a time |
| Right trigger | Select whatever the ray points at |
| A | Next step of the walkthrough (like `Enter`) |
| B | Hint (like `H`) |
| Y | Menu (like `Esc`) |

What is in the headset:
- **The power panel** as 3D cards: the same diagram (with moving current dots), meter, part details and spare parts. Point at a test point to measure it, or at a part to select it.
- **A wrist screen** on the left controller: the next step (or walkthrough step), the latest hint, bus voltage, cabin CO₂, each piece of equipment's status, and **Take me there**, which jumps to the power panel.
- **The guided walkthrough and its understanding checks**: the card follows you lazily around the room and moves to the panel's left side once the panel is open. Steps the desktop outlines pulse gold in VR.
- **Your score** appears in the headset with the lights back on. **See full results** leaves VR for the full results page.

Comfort choices: turning snaps instead of spinning smoothly, the sticks stay still while a card is open, cards stay where they appear instead of following your face, and controllers buzz on each press. Fonts and controller models are bundled, so VR works offline, and the VR code loads only when VR is switched on (the desktop download grows by about 3 KB). VR has been tested on the emulator only; comfort, text size and reach still need checking on a real headset.

## Mission 01 in one paragraph

Habitat Module B has gone dark and its CO₂ scrubber has stalled, while comms still work. At the power distribution unit the student uses a digital multimeter (voltage, clamp current, resistance) on a live ladder schematic. They discover that a component which *looks* fine is dropping most of the bus voltage, use V and I to compute its resistance, lock out the main breaker, replace the part, re-energize and verify. The solver decides whether the repair worked: a wrong-value resistor overvolts or starves the loads, an undersized fuse blows, and an oversized fuse fails protection review.

## Mission 02 in one paragraph

The control room is at 30 °C and the coolant pump is on standby, because the thermostat says 17.6 °C. The thermostat never feels the air: it reads one voltage, Point 7, in a divider made of a 10 kΩ reference resistor, a sensor plug and a thermistor (10 kΩ at 25 °C, less when warmer). The student predicts Point 7 for a healthy sensor at 30 °C (28 V × 8 ÷ 18 ≈ 12.4 V), measures 16.4 V instead, reasons that a bigger share of the voltage looks like a colder room, and finds 7 V across a plug that should drop almost nothing. Voltage and current give R = V ÷ I ≈ 6 kΩ of corrosion. After the repair the thermostat reads the true temperature, closes the pump relay, and the room cools until the thermostat switches the pump off at 22 °C. Practice adds an aged thermistor, a cracked reference resistor (the thermostat reads hot and overcools the room), burned relay contacts (the thermostat is right but the pump starves) and a cracked thermistor (SENSOR FAULT).

---

## Learning aids

- **Next step** card and bar: the room and the power panel always show the one thing to do next and exactly what to click. They explain the controls, never which part is broken, and the tracing step names no location, so Practice still tests troubleshooting. A glowing arrow marks the power panel until the player opens it for the first time.
- **Guided walkthrough** (Learn mode, on by default): one-action steps (17 in Mission 01, 18 in Mission 02) that outline exactly what to click and advance automatically when each is done. A glowing marker points to the power panel in the 3D room. It cannot strand a player: if they close the panel, turn the power off, unplug a plug or fit the wrong part mid-step, the card first points at what to put right, then carries on. A Skip by mistake is undone with one click on **Turn the walkthrough back on**.
- **Understanding checks**: 4 of the walkthrough steps are questions the player answers before the app shows the answer: predict the reading across a working fuse, calculate R = V ÷ I from their own readings (the worked answer stays hidden until they do), predict what a 0.1 Ω part would do, and predict the reading after the fix. Mission 02's ask the player to predict Point 7 for a healthy sensor, say what the thermostat believes from the reading they measured, predict what a wrong reference resistor would do, and predict what happens after the fix. Every option explains why it is right or wrong, and the right answer is not always first, so a player who always guesses the first one misses three of four. A question missed on the first try costs 3 points, more than a hint, so asking for help beats guessing. The results page shows how many were right the first time.
- **New-circuit questions** on the results page: three circuits the player has never seen. Mission 01's are a flashlight with an open fuse, a slow fan with a corroded connector and two lamps in parallel; Mission 02's are a greenhouse sensor, a water tank's level sensor and a freezer thermostat stuck at its coldest reading. In Mission 01, the fan question is built so "replace whatever shows the biggest reading" gives the wrong answer: the fan reads 14 V, but a fan is supposed to use voltage and the connector, at 10 V, is the fault. They are not scored, but the page reports how many were right the first time.
- **A short circuit in Practice**: the fan motor shorts and blows the habitat fuse. It looks exactly like the blown-fuse fault, and the broken fan reads 0 V, so the biggest-reading shortcut points at the fuse. Replacing only the fuse blows it again, which counts as a safety mistake (5 points), because a technician must find out why a fuse blew first. The way to find it: power off, Ω setting, unplug the fan to measure it alone (almost 0 Ω instead of 16 Ω).
- **Ranks count only runs without the walkthrough**, because the walkthrough shows every click. The best score in Mission Control follows the same rule.
- **Hints** follow the student's progress through the troubleshooting method (verify supply, trace, isolate, lock out, replace, re-energize, verify). They never name the faulty part; a second request while isolating narrows the search to a region of the circuit. Each distinct hint costs 2 points, shown in the debrief.
- **Glossary**: 28 plain-English definitions. Terms are underlined in field notes, the inspector, meter help, the briefing and the debrief; hover for a definition, or open the searchable Glossary panel.

## Interface style

The menus, the power panel and the room overlay use an arcade style, so people who don't use engineering software can tell at a glance what to press. Buttons are big and press down when clicked. Each color has one job: gold for the main action and the next step, green for power on and finished, red for power off, and blue for whatever you are pointing at. The power panel's top strip shows only what a player needs: a **Power on / Power off** pill and one pill per piece of equipment (Lights, CO₂ fan and Radio in Mission 01, Pump in Mission 02) saying Working, Low voltage, Standby or No power. The panel keeps only the essentials: the Next step bar (with the step number), the diagram (in Mission 02, with a live thermostat box joined to the circuit by dashed signal lines), the meter's V / A / Ω keys, the selected part's details, explanations and the measurement log. **Finish mission** turns green and pulses once everything works. The 3D station is unchanged.

All of it lives in `src/styles/arcade.css`, switched on by `data-ui="arcade"` on the `<html>` tag in `index.html`. Removing that attribute restores the original, calmer control-room look. The color-blind setting swaps the arcade colors for the Okabe-Ito palette, and status is always written in words too.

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
├── missions/             Mission rules (pure, unit tested)
│   ├── types.ts          The contract every mission fills in (MissionDefinition)
│   ├── registry.ts       The playable missions; adding one is a folder plus one line here
│   ├── engine/           Shared by every mission
│   │   ├── simulate.ts   Solve a station, load operating windows, protection review
│   │   ├── meter.ts      Multimeter state machine
│   │   ├── scoring.ts    Deterministic 100-point scoring
│   │   ├── insights.ts   Contextual "field notes" that teach the method
│   │   └── parts.ts      Spare parts catalog
│   ├── powerFailure/     Mission 01: its circuit, faults and teaching content
│   │   ├── station.ts    Netlist, test points, rated parts
│   │   ├── schematic.ts  Its power panel diagram
│   │   ├── faults.ts     Five failure modes (one a short circuit), seeded selection
│   │   ├── objectives.ts Work order derived from state
│   │   ├── hints.ts      Hints that teach the method, never the answer
│   │   └── debrief.ts    Repair explanation from before/after solutions
│   └── thermalControl/   Mission 02: the same files, for a sensor and a thermostat
│       ├── station.ts    Thermistor equation, sensor divider, thermostat, pump relay
│       ├── faults.ts     Five failure modes, each with its starting cabin temperature
│       └── index.ts      Cabin heat model: the room warms on its own, the pump cools it
├── state/                zustand stores: app navigation, mission, progress
├── scene/                React Three Fiber station (reads state, never writes physics)
├── controls/             Input layer: free look (pointer lock, WASD) and click to move (A* pathfinding)
├── ui/                   Screens, HUD, power panel
└── vr/                   Optional VR mode: session, emulator, thumbstick walking, 3D panel, wrist, walkthrough
```

**Separation of concerns.** Physics and mission rules are plain TypeScript with no React or Three.js imports, so they are unit tested in isolation. The 3D scene and UI subscribe to state; the only way to change the station is through the mission store, which re-solves the circuit after every action.

**One source of truth.** The station is stored as a configuration (installed parts, switch positions, hidden faults). The netlist is derived from it on every change, so the schematic, the 3D room, the meter and the scoring can never disagree.

**Missions plug into one contract.** A mission is a folder that fills in `MissionDefinition`: its circuit, diagram, faults, hints, questions and results story. Mission 02 needed no change to the solver. The shared engine learned three general ideas: sensors (a value read from the solved circuit, compared with the truth), controllers (a sensor that opens or closes a relay, with an on and an off threshold so it cannot chatter) and standby (equipment that is off because a controller decided so, not because it lost power). After each change the station is solved, the controllers react, and it is solved again until no relay moves (at most three passes). As the room warms or cools, the circuit is re-solved only when the temperature has moved by 0.05 °C, and the meter's log gains a line only when the circuit itself changes (the relay switching), not every time the temperature drifts.

**VR reuses everything below the screen.** Interaction is a ray: from the centre of the camera in free look, from the mouse in click-to-move, and from the controller in VR. VR swaps only two pieces, input and movement (`vr/VRRoot.tsx`, `vr/locomotion.ts`), and redraws the web-page overlays as 3D cards. The cards read the same stores and call the same actions, and the shared pieces (diagram layout and hit testing, meter display, next-step text, walkthrough steps) live in one place, so a fix on the desktop fixes VR too.

### The circuit solver

`solveCircuit` builds the Modified Nodal Analysis system used by SPICE:

```
┌ G  B ┐ ┌ v ┐   ┌ i ┐
└ Bᵀ 0 ┘ └ j ┘ = └ e ┘
```

`G` holds conductances (Kirchhoff's current law with Ohm's law per branch), `B` couples voltage sources, `v` are node voltages and `j` source currents. A tiny conductance (GMIN, 1 nS) from every node to ground keeps the matrix solvable when switches isolate parts of the circuit, and also behaves like a real voltmeter's input impedance: the full supply appears across an open switch, as it does on a real meter.

The ohmmeter deactivates sources and injects a 1 mA test current, so it reports the Thevenin resistance between its probes. That includes parallel paths, which is why an in-circuit reading of a 47 Ω resistor shows about 29 Ω until the student isolates it.

## Testing

```bash
npm test
```

195 Vitest tests cover textbook circuits (series, parallel, Kirchhoff's laws, open switches, fuse cascades, Thevenin resistance), every fault scenario and its repair in both missions, every wrong-part outcome, the multimeter, the scoring rules, the thermistor equation and the thermostat's on and off thresholds, a contract every mission must pass, a contract every walkthrough must pass (it may only point at parts, test points and questions its own mission has, and it steers a player back after a closed panel, the power off, an unplugged plug or a wrong part), the diagram's hit testing and the VR walking maths.

```bash
npm run test:e2e
```

The end-to-end test drives the full demonstration path in a headless browser against the dev server (start `npm run dev` first; on a new machine run `npx playwright install chromium` once). It checks the meter readings, safety enforcement, restoration, scoring, presenter reset, progress persistence, both missions' guided walkthroughs from start to results (Mission 02's with a skipped walkthrough and an unplugged pump along the way), and that the app makes no external network requests.

```bash
npm run test:e2e:vr
```

The VR test plays the mission in the headset emulator using only the virtual controllers: walking, turning, walls, the wrist screen, the hint and menu buttons, the whole repair by pointing and pulling the trigger, the score in the headset, and a guided walkthrough with an understanding check, and skipping and bringing back the walkthrough (44 checks). It shows that VR works, not how it feels.

## Scoring (deterministic, shown to the student)

| Criterion | Points | Rule |
| --- | --- | --- |
| System restoration | 40 | Every load inside its operating window, every fuse sized for its wiring, every sensor reading true |
| Correct diagnosis | 20 | 20 − 8 per healthy component serviced before the faulty one |
| Measurement evidence | 15 | 10 for a reading isolating the fault before servicing it, 5 for current in the faulted path |
| Verification | 10 | A live reading on the repaired side after restoration (the habitat bus in Mission 01; the sensor or pump in Mission 02) |
| Efficiency & safety | 15 | 15 − 5 per unnecessary or incorrect replacement or safety violation, − 2 per hint, − 3 per walkthrough question missed on the first try |

## Roadmap (planned, not built)

- Mission 03: Water Recovery (filters and fluid flow)
- A sandbox where students build and break their own circuits
- Progress reports for teachers, and hints that adjust to how each student is doing

See `docs/` for the demo script, a code tour for the judging interview, the development assistance record, and credits for the open-source libraries and fonts.
