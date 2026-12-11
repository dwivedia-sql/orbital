# Development assistance record

TSA permits generative AI for Software Development, and the Resources and AI Reflection form asks teams to explain how AI was used and to evaluate it critically. This file is a factual log to support that reflection. **The reflection itself must be written by the team, in the team's own words.**

## v0.1 (district build)

**Tool.** Claude, Anthropic's AI assistant, working in Claude Code (an agentic coding environment that can read files, run commands and execute tests).

**What the team provided.**
- The product concept, name, tagline and educational goals.
- A detailed requirements document: screens, Mission 01 scenario, visual direction, technical stack, testing expectations, presentation mode, execution order and priorities.
- The TSA event guide and rating form.

**What the AI produced in the initial build session.**
- All source code in this repository at the v0.1 commits: the circuit solver, mission logic, state management, 3D station, user interface and styles.
- The unit tests (48) and the end-to-end test (19 checks).
- The README and the documents in `docs/`.
- Design decisions it made within the requirements, including: Modified Nodal Analysis as the solver method, the station circuit topology and component values, the four fault scenarios, the scoring weights, procedural textures instead of downloaded assets, and the ISA-101 color principle for the interface.

**How the output was verified during the session.**
- Unit tests compare the solver against hand-calculable textbook circuits and check every fault scenario and repair outcome.
- The full demo path was driven in a headless browser, with screenshots reviewed at each stage.
- That process caught real defects, which were fixed before delivery: the multimeter measured against a stale black probe after component selection; the verification objective could be satisfied by an irrelevant reading; the debrief listed post-repair readings as diagnostic evidence; the room was too dark to navigate; pointer lock was not released when an overlay opened from some code paths.

## What the team should do next (and record here)

- Review every file until each member can explain it. Coding Explanation is the most heavily weighted interview criterion.
- Independently check the physics: recompute the R-LIM fault readings by hand.
- Decide what to change, and log your own changes below with dates, so the reflection can distinguish AI-generated work from team work.
- Evaluate critically for the reflection: where the AI's choices were right, where they needed correction, what you would have done differently, and the ethical questions (attribution, over-reliance, accuracy of educational content).

## Change log

| Date | Who | Change | AI used? |
| --- | --- | --- | --- |
| 2026-11-29 | Claude (AI) with team requirements | v0.1 district build | Yes: generated |
| 2026-11-29 | Claude (AI), requested by team | TSA theme connection in README and demo script | Yes: generated |
| 2026-11-29 | Claude (AI), requested by team | Mission Control decluttered; plain-English comments and worked examples in the solver | Yes: generated |
| 2026-11-29 | Claude (AI), requested by team | Smoother 3D (eased mouse look, static shadows, adaptive resolution, FPS readout) | Yes: generated |
| 2026-11-29 | Claude (AI), requested by team | Hint system (2 points per hint) and 28-term glossary | Yes: generated |
| 2026-11-29 | Claude (AI), requested by team | Click-to-move navigation with A* pathfinding, destinations bar, drag-to-look | Yes: generated |
| 2026-11-29 | Claude (AI), requested by team | Plain-language pass on all on-screen text: one name per object, action-first instructions | Yes: generated |
| 2026-11-29 | Claude (AI), requested by team | Guided walkthrough for the presentation scenario; acronyms replaced with plain names on screen | Yes: generated |
| 2026-11-29 | Claude (AI), requested by team | Accessibility settings (text size, contrast, easy-read font, color-blind colors, reduced motion, read aloud, look speed), screen-reader announcements, keyboard support | Yes: generated |
| 2026-11-30 | Claude (AI), requested by team | Startup check that installs missing packages before `npm run demo` or `npm run dev`, after an update failed to build on the demo laptop | Yes: generated |
| 2026-11-30 | Claude (AI), requested by team | Credits file; automatic publishing of the playable version to GitHub Pages; notice on phones and tablets that a keyboard and mouse are needed | Yes: generated |
| 2026-11-30 | Claude (AI), requested by team | Rewrote slogans and promotional wording in plain language (landing page, walkthrough, README, demo script); removed the decorative status footer from the landing page | Yes: generated |
| 2026-11-30 | Claude (AI), requested by team after a teammate's usability test | Easier interface: one Play button on the first screen, Learn and Practice modes, click-to-move and Learn as defaults, a Next step card in the room and the power panel, the arrow over the power panel until it is first opened | Yes: generated |
| 2026-11-30 | Claude (AI), requested by team | Walkthrough card moved into the power panel's top row so it no longer covers the explanations (team spotted the problem) | Yes: generated |
| 2026-11-30 | Claude (AI), requested by team | Walkthrough option limited to Learn mode, so Practice matches its "no step-by-step help" label | Yes: generated |
| 2026-12-01 | Claude (AI), requested by team after the team questioned whether ORBITAL teaches or is just clicking | Four understanding checks in the walkthrough (predict, calculate, explain), worked Ohm's law answer hidden until the student calculates it, 3-point cost per question missed on the first try, guided runs excluded from rank and best score | Yes: generated |
| 2026-12-01 | Claude (AI), requested by team | New-circuit transfer questions on the results page (one built to defeat the biggest-reading shortcut); a short-circuit fault in Practice with a safety penalty for replacing a fuse that blows again; Next step instructions rewritten so they give no shortcut that only works for some faults | Yes: generated |
| 2026-12-01 | Claude (AI), requested by team | Arcade-style interface layer for the menus, power panel and room overlay (big press-down buttons, one color per job, checklist steps, pulsing Finish button), in one switchable stylesheet; walkthrough card in the panel made more compact | Yes: generated |
| 2026-12-01 | Claude (AI), requested by team | Power panel top strip simplified to a Power on/off pill and one plain-language pill per piece of equipment (main bus voltage and total current removed from the strip) | Yes: generated |
| 2026-12-01 | Claude (AI), requested by team | Power panel decluttered to the essentials: removed the steps checklist (the Next step bar shows the step number), the diagram legend, the meter's OFF key and the red/black probe buttons; diagram is larger as a result | Yes: generated |
| 2026-12-10 | Claude (AI), requested by team after districts | Optional VR mode on the `vr` branch, off by default, with a built-in headset emulator for laptops without a headset: thumbstick walking with wall collision, snap turning, controller pointing, the power panel rebuilt as 3D cards, a wrist screen, the walkthrough and understanding checks in VR, hint and menu buttons, the score shown in the headset, and a VR end-to-end test (43 checks). Tested on the emulator only, not yet on a real headset | Yes: generated |
| 2026-12-10 | Claude (AI), requested by team | Mission engine on the `missions` branch: Mission 01 moved behind a shared mission definition (circuit, faults, hints, checks, debrief) so a second mission can reuse the solver, meter, scoring, field notes, 3D room and VR; a contract test every mission must pass. Players see no change: all unit, desktop and VR tests pass unchanged. Also cleared a duplicate power panel button from the pause menus | Yes: generated |
| 2026-12-10 | Claude (AI), requested by team | Mission 02, Thermal Control, on the `missions` branch: a thermistor sensor divider, a thermostat with on and off thresholds that switches a pump relay, a cabin that warms on its own, five faults (four fool the thermostat, one starves the pump), its own walkthrough, questions, hints, field notes, new-circuit questions and results story, and a mission picker in Mission Control. The shared engine gained sensors, controllers and a standby state; the solver did not change. Found and fixed while testing: the Ohm's law note ignored currents under 10 mA, and a screen element looped in Mission 01. A walkthrough contract test and Mission 02 browser checks added; 183 unit tests and all desktop and VR browser tests pass | Yes: generated |
| 2026-12-11 | Claude (AI), requested by team | A "confused player" test of Mission 02: every fault played right and wrong through the store, a script that follows the walkthrough while making random mistakes (5 runs at 30 to 50% wrong clicks), random clicks and keys across the whole app, and targeted traps. Fixed what it found: clicking Skip with the power panel open crashed the panel (a React hook placed after an early return, in both missions); a replacement plug stayed unplugged if the old one had been unplugged; hints blamed the repair when a plug was left unplugged; the walkthrough could strand a player who closed the panel, turned the power off, unplugged a plug or fitted a wrong part, and counted 0 V readings taken with the power off; Skip could not be undone; the room's buttons stayed reachable with Tab, invisibly, behind the open panel; one results sentence repeated itself. Added walkthrough recovery, a Turn the walkthrough back on button (desktop and VR), 12 unit tests, 2 browser checks and 1 VR check. A screen audit at four window and text sizes (screenshots plus automatic checks for cut-off text, overlapping text, tiny buttons and things off screen) found and fixed: below 1100 px wide the meter was squeezed to nothing and then drawn over the measurement log; on a short screen the part buttons (Replace, Unplug) were hidden below the part's description, so they now come first and the walkthrough scrolls whatever it points at into view; two step counters showed at once and overlapped below 1370 px; every label is now at least 11 px and most are 12 px (the meter's VOLTS, AMPS and OHMS, the part details, the mode and seed, the mission stats), and large and XL text enlarge the meter labels too; the breaker's LOCKED tag was wider than its box and covered the OPEN label. Reworked the power panel for 720p screens: the meter and part details now run the full height on the right, beside the diagram and the log, and Measure to Ground again moved into the meter's title row, so on a 1280 x 720 screen every part's buttons and details fit without scrolling (checked for all 22 parts in both missions; with a hint open or XL text only the last lines of the description scroll). On screens 900 px tall or more (960 with large text, 1060 with XL) the explanations fill the rest of the right column and the measurement log gets the full width under the diagram, at a readable table width | Yes: generated |
| | | | |
