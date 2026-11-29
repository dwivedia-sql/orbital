# District demo script (7 minutes + 3 minutes questions)

The rubric requires the presentation to cover: **design process, end-user applications, demonstration, information on the design**. This script hits all four. Split the speaking roles so every member presents and every member can answer code questions (Team Participation and Coding Explanation are scored).

## Theme connection

**2027 theme:** develop software that improves how people learn, teach, practice, or develop new skills, addressing an educational or training challenge with an engaging, effective, user-centered solution.

**The challenge ORBITAL addresses:** students can recite V = IR but cannot troubleshoot a real circuit. Troubleshooting is a *practiced skill*, and practicing it on live equipment is unsafe, expensive, and hard to supervise. So most students never practice it at all.

**Opening line (say it in the first 30 seconds):**
> "This year's theme asks how software can improve the way people practice new skills. Troubleshooting is one of the most valuable skills in engineering, and almost nobody gets to practice it, because practicing on real electrical systems is dangerous. ORBITAL gives students a lunar station where faults behave like real faults, so they can practice diagnosis safely, fail, and learn from it."

**Map each judging word to a feature:**

| Theme word | Show this |
| --- | --- |
| Learn | Field notes explain each concept the moment the student observes it (Ohm's law, KVL, parallel paths) |
| Practice | Training mode: four failure modes from seeds, so the skill can be repeated, not memorized |
| Teach | Transparent, deterministic score and a debrief built from the student's own measurements; reproducible seeds let a teacher assign the same scenario to a whole class |
| Develop skills | Ranks, saved progress, and a scoring rule that rewards evidence and safety, not guessing |
| Engaging | Immersive station where the lights and life support physically respond to the student's repair |
| Effective | Real physics: wrong parts fail for real reasons, so success requires understanding |
| User-centered | Desktop-first so it runs on school laptops offline, color only for abnormal states, presentation mode, graphics tiers |

## Guided walkthrough (use this when a judge takes the mouse)

Presentation mode turns on a **guided walkthrough** by default (a checkbox in the briefing). It gives one instruction at a time, outlines exactly what to click, floats a glowing arrow over the power panel, and moves on by itself when the step is done. A judge who has never seen the app can finish the mission in about 3 minutes just by following the outlines.

The 13 steps: welcome → go to the power panel → read the diagram → measure Point 3 (battery) → measure across the habitat fuse → measure across the resistor → measure its current (Ohm’s law gives 47 Ω) → turn off the main breaker → replace the resistor with 1.0 Ω → turn the breaker back on → measure Point 7 → close the panel to see the lights → Finish mission.

Tips:
- Set navigation to **Click to move** in the briefing. Then every step is a click.
- Steps with a button also accept **Enter**.
- **Skip** turns it off at any point. The results page marks guided runs, so the score stays honest.

## Accessibility (worth 20 seconds of your presentation)

For the "user-centered" part of the theme, open **Accessibility** in Mission Control and toggle **Large text** and **High contrast** live. Mention that the easy-read font, color-blind colors, reduced flashing (important for photosensitive epilepsy), read-aloud and screen-reader announcements are built in, and that the whole mission can be played with the keyboard.

## Setup checklist (do this before walking in)

- [ ] Laptop **fully charged**. TSA requires battery power only, and many laptops throttle the GPU on battery. Rehearse on battery and pick the Graphics setting that stays smooth.
- [ ] `npm run demo` already running, browser open at `http://localhost:4173`. No Wi-Fi needed.
- [ ] In Mission Control, click **Clear** on the mission log so the profile starts fresh (or leave history if you want to show rank progression).
- [ ] Plug in a mouse. Trackpad mouse-look is awkward.
- [ ] Close other apps and notifications. Browser fullscreen (`F11`).
- [ ] Backup: screenshots or a screen recording of the full run on a phone, in case the laptop fails.

## Timeline

| Time | Speaker | What to show | What to say |
| --- | --- | --- | --- |
| 0:00 | A | Landing screen | The problem: students memorize V = IR but have never had to *find* a fault. Real troubleshooting is unsafe and expensive to teach with live equipment. ORBITAL lets students practice on systems that genuinely behave like the real thing. Connect to the theme here. |
| 0:40 | A | Click **Enter Simulation** | Mission Control: profile and rank persist locally, Mission 01 is playable, Missions 02 and 03 are clearly marked as in development. |
| 1:00 | B | Select **Presentation**, launch, read the briefing, **Start mission** | Presentation mode always runs the same fault, so the demo is predictable. Training mode draws one of four faults from a seed. |
| 1:20 | B | Look around. Point out the red emergency lighting, stalled scrubber fan, comms screens still running | The room is driven by the simulation. The lights are dark because the solver says the lighting load is receiving about 1 W. |
| 1:45 | B | Walk to the left wall, aim at the power panel, press `E` | The power panel: a live ladder schematic. The dashes show conventional current; their speed is proportional to amps. |
| 1:55 | C | Hover an underlined term in the meter help; click **Hint** once | User-centered design: learners aged 14+ get plain-English definitions on hover, and hints that teach the method without giving away the answer (each costs 2 points, so they stay honest). |
| 2:00 | C | Click **Point 3** | 27.94 V. The supply is healthy. (Field note explains why it is not exactly 28.0 V: battery internal resistance.) |
| 2:20 | C | Click the **habitat fuse**, then the **resistor** | The fuse drops about 5 mV: a healthy conductor drops almost nothing. the resistor drops **24.38 V**. Every volt lost there is a volt the habitat never receives. |
| 2:50 | C | Switch meter to **A (amps)**, click the **resistor** | 518.7 mA. The field note does the Ohm's law: 24.4 V ÷ 0.519 A = **47 Ω**, against a rated 1.0 Ω. That is the diagnosis, found by measurement, not by guessing. |
| 3:20 | C | Click **Replace…** with the main breaker still closed | Blocked and logged as a safety violation. ORBITAL teaches lockout/tagout. (Optional: skip this to keep a perfect score.) |
| 3:35 | B | Select the **main breaker**, **Turn off power (open the main breaker)** | Everything downstream de-energizes. A LOCKED tag appears on the schematic. |
| 3:50 | B | Optional: switch to **Ω**, click the **resistor** | About 29 Ω, not 47 Ω. The ohmmeter sees parallel paths through the rest of the circuit. That is real physics, from the Thevenin calculation. |
| 4:10 | B | **the resistor → Replace… → 1.0 Ω → Install**, then turn the **main breaker** back on | The solver re-evaluates. All loads nominal. |
| 4:30 | B | Meter to **V (volts)**, click **Point 7** | 24.18 V on the habitat bus: verification with a live reading. |
| 4:45 | A | Press `Esc`, look at the room | The lights come back on and the scrubber spins up because the solver says the loads now receive 48.7 W and 36.5 W. |
| 5:00 | A | Open the panel, **Finish mission** | Debrief: transparent score, each rule visible. The "why it worked" section uses the student's own numbers. |
| 5:30 | C | Talk over the debrief, or flip to the code | Design: Modified Nodal Analysis, the method SPICE uses. 57 unit tests check it against textbook values, plus a 25-check end-to-end test. Physics is separate from the 3D and UI. |
| 6:15 | A | Mission Control roadmap | Next: Thermal Control, Failure Lab sandbox, WebXR. Close with the value statement and the theme. |
| 7:00 | | Stop | |

## If something goes wrong

- **Choppy frame rate:** press `F` to see the FPS. Resolution already adapts automatically; if it is still under ~45 FPS, `Esc` → Graphics → Balanced or Performance.
- **Mouse stuck or released:** click the 3D view to recapture it. `Esc` always opens the menu.
- **Lost in the room:** `Esc` → **Go to power panel**.
- **Judge isn't a gamer:** `Esc` → Navigation → **Click to move**. They click the power panel and walk there automatically.
- **Need to start over:** `Esc` → **Reset mission** (restarts with the fault back in place).
- **Panel shortcut:** in presentation mode, `P` opens the power panel from anywhere.
- **Browser crashed:** reopen `http://localhost:4173/#demo`. It goes straight to the briefing.

## Wrong turns that still demo well

If a judge wants to try it, let them. The simulation handles mistakes honestly:

- Installing the **0.1 Ω** resistor: loads go **overvoltage** (too little series resistance).
- Installing the **10 Ω** resistor: loads stay starved.
- Putting a **2 A** fuse in the habitat fuse: it **blows** the moment power returns (about 3.5 A flows).
- Putting a **15 A** fuse in the habitat fuse: everything runs, but protection review fails because the wiring is rated for 6 A.
- Replacing the **lighting array** first: nothing changes, and the debrief deducts for it.
