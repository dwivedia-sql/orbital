# Code tour for the judging interview

Coding Explanation is weighted ×3 (30 of the 60 presentation points). Judges pick a section of code and ask you to explain its purpose and construction. Every team member should be able to walk through the files below without notes. If you can't explain a line, rewrite it until you can.

## 1. `src/simulation/circuit/solver.ts`: the circuit solver

**Purpose.** Given any circuit, compute every node voltage and every element current.

**Construction.**
1. Number every node except ground (ground is the 0 V reference, so it needs no unknown).
2. Build a square matrix. Its size is (number of nodes) + (number of voltage sources).
3. "Stamp" each element. A resistor with conductance g = 1/R between nodes a and b adds +g at [a][a] and [b][b], and −g at [a][b] and [b][a]. Each row of the matrix is Kirchhoff's current law at one node: currents in = currents out, with Ohm's law (I = gV) giving each branch current.
4. Each voltage source adds a row that forces v(a) − v(b) = V, and a column for its unknown current.
5. Solve the linear system. Element currents follow from Ohm's law on each branch.

**Likely questions.**
- *Why not just use series and parallel formulas?* Those only work for simple topologies. MNA solves any arrangement, including ones the student creates by unplugging connectors or opening switches.
- *What is GMIN?* A 1 nS conductance from every node to ground. Without it, a node cut off by an open switch has no equation and the matrix is singular. It also mimics a real voltmeter's huge input resistance, which is why the full supply shows across an open switch.
- *What does `findFloatingNodes` do?* Union-find over conducting elements. A node with no path to ground has no meaningful voltage, so the meter shows `----`.

## 2. `src/simulation/circuit/linearSolve.ts`: Gaussian elimination

**Purpose.** Solve A·x = b.

**Construction.** Forward elimination turns the matrix upper-triangular, then back-substitution solves from the last row up.

**Likely questions.**
- *What is partial pivoting and why do you need it?* Before eliminating each column, swap in the row with the largest value in that column. Our matrices mix 1e-9 (GMIN) with 333 (a closed switch, 1/0.003 Ω). Dividing by a tiny pivot amplifies rounding error until the answer is garbage.
- *Complexity?* O(n³). With about 12 nodes that is roughly 2,000 operations: microseconds.

## 3. `src/simulation/circuit/protection.ts` and `measurements.ts`

**Fuses.** Solve, find every fuse carrying more than its rating, blow only the most overloaded one, solve again, repeat. *Why one at a time?* The most overloaded fuse clears fastest in reality, and once it opens the others may no longer be overloaded. The test "blows only the most overloaded fuse" proves this.

**Ohmmeter.** Replace every voltage source with 0 V, inject 1 mA between the probes, measure the voltage it creates, divide: R = V / I. That is the Thevenin resistance, so it includes parallel paths. *Why does the resistor (`R_LIM` in the code) read 29 Ω instead of 47 Ω?* Current can also flow from Point 6 back through the habitat switch, the radio and ground, then up through the habitat equipment to Point 7. 47 Ω in parallel with that roughly 77 Ω path is about 29 Ω.

## 4. `src/missions/engine/scoring.ts`: deterministic scoring

**Purpose.** Turn the mission record into a transparent 100-point score.

**Construction.** Pure function of the record: measurements, interventions, safety violations, whether the station is restored. Same record, same score, every time. Each `ScoreLine` carries its rule text, which the debrief displays. Every mission uses the same rubric; a mission only supplies what proves its fix worked (`verifies`).

**Likely questions.**
- *How do you know the student actually diagnosed it?* `isolatesSlot` checks for a reading with probes on both terminals of the faulty part (or two node readings bracketing it), taken before they serviced it.
- *What counts as unnecessary?* `classifyIntervention`: replacing a healthy, correctly fitted part, or fitting any non-specified part. Repairing your own earlier mistake (a fuse you blew) is not penalized twice.

## 5. `src/state/missionStore.ts`: the single path for change

**Purpose.** The only code allowed to change the station.

**Construction.** Every action (toggle a switch, install a part) builds a new configuration and calls `commit`, which re-solves the circuit, records blown fuses, emits field notes, updates the restored timestamp, and re-reads the multimeter. The meter logs a reading only when the probe placement or the value changes.

**Likely questions.**
- *Why zustand?* Small, typed, and React Three Fiber components can read it every frame with `getState()` without causing React re-renders.
- *How does the short-circuit fault work?* The scenario sets the fan's resistance to 0.2 Ω (`faults.ts`). The first solve already pushes about 22 A through the 5 A habitat fuse, so `solveWithProtection` blows it before the player arrives. When the player later installs a correctly rated fuse and turns the power on, `commit` sees that same fuse blow again right after a `repair` replacement, marks that replacement `blewAgain`, and adds one safety mistake. The explanation of the repair re-solves the shorted circuit with the fuse intact to report the current the short tried to draw.
- *How does the 3D room react?* `InteriorLighting.tsx` reads the lighting load's `powerRatio` (delivered power / rated power) every frame and sets the ceiling light intensity. `Scrubber.tsx` spins the fan from the fan's simulated voltage. Nothing in the scene is scripted.

## 6. `src/controls/pathfinding.ts`: click-to-move

**Purpose.** Walk the player to an object without walking through furniture.

**Construction.** The room is a 56 × 48 grid of 25 cm cells; cells near furniture are marked blocked. A* search finds the shortest route: it always expands the cell with the lowest f = g + h, where g is distance walked so far and h is the straight-line distance left. Then "string pulling" deletes every waypoint that a straight line can skip, leaving only real corners.

**Likely questions.**
- *Why A* and not just a straight line?* The central console sits between the start and the window. A straight line walks through it (a test proves this).
- *Why is A* guaranteed to find the shortest path?* Because the straight-line estimate h never overestimates the true remaining distance.

## 7. `src/vr/`: optional VR mode

**Purpose.** Play the same mission in a VR headset, or in a built-in headset emulator on a laptop. Off by default.

**Construction.** WebXR is the browser standard for headsets; `@react-three/xr` connects it to the 3D scene. VR replaces only input and movement. The controller supplies the interaction ray that the mouse supplies on the desktop (`Interactable.tsx` listens to both), and `locomotion.ts` moves a "rig" that carries the player's head through the room with the thumbsticks, using the same wall collision as the desktop. Everything the desktop shows as a web page is redrawn as 3D cards (`VRPowerPanel.tsx`, `VRWrist.tsx`, `VRTour.tsx`, `VRMenu.tsx`, `VRResults.tsx`). The cards call the same store actions, and the circuit diagram is painted onto a canvas texture from the same layout file as the desktop diagram. Where the controller ray hits the diagram, the hit point's texture coordinates are turned back into diagram coordinates and run through the same `hitTest` function, so both diagrams always agree on what you pointed at.

**Likely questions.**
- *How do you know it works without a headset?* The emulator (Meta's IWER) pretends to be a Quest 3, and our code cannot tell the difference. The VR end-to-end test plays the whole mission by turning the virtual controller and pulling its trigger, and checks the solver's results (43 checks). What it cannot test is comfort, text size and reach.
- *Why snap turning?* Smooth spinning is the most common cause of VR motion sickness. Turning in 30° jumps avoids it, and walking follows where you look.
- *Why paint the diagram on a canvas instead of building it from 3D shapes?* It reuses the desktop layout exactly, stays sharp, and costs one flat rectangle to draw instead of hundreds of objects.
- *Why is the walkthrough card not stuck to your face?* A card glued to the head is uncomfortable and blocks the view. Ours stays put while you look around and only glides back once you have turned or walked well away.

## 8. `src/missions/thermalControl/station.ts` and `engine/simulate.ts`: sensors and closed-loop control

**Purpose.** Mission 02's thermostat reads the room through a circuit, decides whether the pump should run, and switches a relay in the same circuit. The student's job is to find out why it believes the wrong temperature.

**Construction.**
1. *The sensor.* A thermistor is a resistor whose resistance falls as it warms: 10 kΩ at 25 °C, about 8 kΩ at 30 °C. `thermistorOhms` uses the B-equation, R = 10 kΩ × e^(3950 × (1/T − 1/298.15)), with T in kelvin.
2. *The divider.* The 10 kΩ reference resistor, the sensor plug and the thermistor sit in series across the 28 V bus. Point 7 is the voltage across everything below the reference resistor.
3. *The reading.* `thermostatReading` divides Point 7 by the bus voltage to get the thermistor's share, turns the share back into ohms (R = 10 kΩ × share ÷ (1 − share)), and the ohms back into degrees. It returns null (SENSOR FAULT) when the share is impossible for any real temperature.
4. *The decision.* `thermostat()` closes the relay at 24 °C or above and opens it at 22 °C or below. Between the two it keeps doing what it was doing (hysteresis).
5. *The loop.* `simulateStation` solves the circuit, lets each controller set its relay, and solves again if a relay moved, at most three passes.

**Likely questions.**
- *Why divide by the bus voltage instead of using Point 7 directly?* So a sagging battery does not look like a temperature change. Real thermostats measure ratiometrically for the same reason.
- *Why does a corroded plug make it read cold?* The plug's extra 6 kΩ sits below Point 7, on the thermistor's side. The thermostat assumes everything below Point 7 is thermistor, so it sees 14 kΩ instead of 8 kΩ, and 14 kΩ means about 17.6 °C. A cracked reference resistor (22 kΩ) does the opposite: the share below Point 7 shrinks, so it reads hot and runs the pump nonstop.
- *Why two thresholds?* With one threshold at 23 °C the pump would switch on and off many times a second as the room crossed it. A 2 °C gap means each switch is followed by minutes of steady running.
- *Why at most three passes?* With hysteresis, one change of relay cannot flip it back in the same instant, so the loop settles in one or two passes. The cap is a guard so a bad mission definition can never hang the app.
- *How does the room temperature change?* `tickAir` in `thermalControl/index.ts`: the room drifts toward 30.5 °C with a 400-second time constant, and the pump removes heat in proportion to its power. The store re-solves the circuit only when the room has moved 0.05 °C, so the thermostat follows the room without re-solving every frame.
- *Why does an open thermistor show SENSOR FAULT rather than −40 °C?* With no current, Point 7 sits at the full bus voltage, a share of 1. No real temperature gives that, so the thermostat reports a fault and keeps the pump off, as a safe controller should.

## Architecture questions

- *How did you add VR without breaking the desktop?* Interaction was already a ray (`Interactable.tsx`) and movement lived in one file (`DesktopControls.tsx`). VR supplies a controller ray and its own movement, and the VR code loads only when VR is switched on. The simulation, stores and scoring did not change.
- *How do you add a mission?* We did it for Mission 02. Write a folder under `src/missions/` that fills in `MissionDefinition` (`types.ts`): its circuit, diagram, faults, hints, checks, walkthrough and results story. Add one line to `registry.ts`. The meter, solver, scoring, field notes, 3D room and VR already work with it, and `registry.test.ts` checks the new mission against the same contract as Mission 01 (every fault breaks the station, every fix restores it, every question has exactly one right answer) before anyone plays it. The solver did not change for Mission 02; the shared engine gained sensors, controllers and a standby state, and Mission 01 still passes every test it passed before.
- *How do you test it?* `npm test` runs 183 unit tests against hand-calculable values (for example, 12 V across 6 Ω ‖ 3 Ω gives 2 A and 4 A). `npm run test:e2e` drives the real UI through the demo path, including both missions' guided walkthroughs.
- *Why procedural textures?* No downloads, works offline at the venue, tiny repository, and the room looks identical on every machine.

## Practice drill

Each member, alone, without the code open:
1. Draw the station circuit from memory and mark Points 1 to 9.
2. Predict the reading across the resistor when it has drifted to 47 Ω, then check it in the app.
3. Explain what changes in the matrix when the main breaker (`CB1`) opens. (Answer: its conductance is no longer stamped.)
4. Explain why "replace the lights first, then the resistor" scores 87 when everything else is perfect (diagnosis −8, efficiency −5).
5. Mission 02: predict Point 7 at 30 °C with the sensor plug corroded to 6 kΩ (about 16.4 V), then explain why the thermostat turns that into 17.6 °C and leaves the pump off.
6. Mission 02: explain why burned relay contacts leave the thermostat reading the right temperature while the pump still gets only about 11.5 V.
