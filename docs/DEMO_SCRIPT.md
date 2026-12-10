# District demo script (7 minutes + 3 minutes questions)

The rubric asks the presentation to cover **design process, end-user applications, demonstration, and information on the design**. This script covers all four. Split the speaking parts so every member presents and every member can answer code questions (Team Participation and Coding Explanation are both scored).

The "What to say" column is a guide, not a script to memorize. Say it in your own words.

## Theme connection

**Theme:** develop software that improves how people learn, teach, practice, or develop new skills, addressing an educational or training challenge with an engaging, effective, user-centered solution.

**The problem we picked:** students learn V = IR in class, but most never get to troubleshoot a real circuit. Troubleshooting takes practice, and practicing on live electrical equipment is unsafe and expensive, so schools rarely do it.

**Opening (first 30 seconds), something like:**
> "The theme asks how software can help people practice a skill. We picked electrical troubleshooting. Most students learn Ohm's law, but they never get to find a fault in a real circuit, because live equipment is dangerous. In ORBITAL you fix the power system of a Moon base with a virtual multimeter. The circuit is simulated, so you can make mistakes and try again."

**Which feature answers each word in the theme:**

| Theme word | Show this |
| --- | --- |
| Learn | Understanding checks make the student predict or calculate before the app shows the answer (they work out 24.4 ÷ 0.52 = 47 Ω themselves). Field notes then explain each idea right after the student sees it |
| Practice | Practice mode picks one of five faults at random, so students practice the method instead of memorizing one answer. One is a short circuit that keeps blowing the fuse, which "find the biggest reading" cannot solve |
| Teach | The score lists every rule and the points earned. The results page uses the student's own measurements. A teacher can give a whole class the same fault by sharing its seed number |
| Develop skills | Ranks and saved progress. The score rewards measuring before replacing and turning the power off first |
| Engaging | The 3D room follows the circuit: the lights and the air scrubber come back on only when the repair works |
| Effective | A wrong part fails the way it would in real life: a fuse blows, or the lights stay dim. Guessing costs points, guided runs don't count toward rank, and the results page reports how many questions were right the first time |
| User-centered | We tested it with a teammate, who found the interface confusing, so we redesigned it: one Play button, easy defaults, a Next step card that always says what to click, and arcade-style controls where each color has one job. Also: runs offline in a browser, click-to-move, accessibility settings, three graphics levels |

## Guided walkthrough (use this when a judge takes the mouse)

Learn mode turns on a **guided walkthrough** by default (a checkbox in the briefing). It gives one instruction at a time, outlines what to click, shows a glowing arrow over the power panel, and moves on by itself when each step is done. Someone who has never seen the app can finish the mission in about 3 minutes.

The 17 steps (questions in bold): intro → go to the power panel → read the diagram → measure Point 3 (battery) → **predict the reading across a working fuse** → measure across the habitat fuse → measure across the resistor → measure its current → **calculate its resistance (47 Ω)** → turn off the main breaker → **predict what a 0.1 Ω part would do** → replace the resistor with 1.0 Ω → turn the breaker back on → **predict Point 7** → measure Point 7 → close the panel to see the lights → Finish mission.

Tips:
- Set navigation to **Click to move** in the briefing. Then every step is a click.
- Steps with a button also accept **Enter**.
- **Skip** turns it off at any point. The results page marks guided runs, so a guided score is never mistaken for an unguided one.
- If a judge takes the mouse, let them answer the questions themselves. A wrong answer shows why it is wrong, which demonstrates the teaching better than any slide.

**If a judge asks "does it actually teach, or is it just clicking?":** "We asked ourselves the same thing. Our own test showed someone could click through the walkthrough to a perfect score without understanding anything. So we added questions where you have to predict or calculate before the app shows the answer, made guessing cost more than asking for a hint, and stopped guided runs from counting toward rank. The results page then asks about circuits you have never seen, and one of them is built so the 'pick the biggest number' trick gets it wrong. Practice has no walkthrough, the broken part is random, and one fault is a short circuit that only reasoning can solve." Then show your before-and-after quiz results.

## VR (optional, only if asked or time allows)

VR is off by default and lives on the `vr` branch. To show it on the laptop with no headset: Mission Control → **VR → On** → start the mission → **Enter VR (emulator)** in the status panel. On-screen controls move the virtual headset and controllers. Say: "The same simulation runs in a headset. With no headset, a built-in emulator stands in, and our VR test plays the whole repair using only the virtual controller." Show the wrist screen (bottom left), press **B** for a hint, point at Point 3 and pull the trigger to measure it, then **Exit VR** (bottom centre). Be honest that it has only been tested on the emulator so far.

## Accessibility (worth 20 seconds)

For the "user-centered" part of the theme, open **Accessibility** in Mission Control and turn on **Large** text and **High contrast** while the judges watch. Then mention the rest: the easy-read font, color-blind colors, reduced flashing (important for people with photosensitive epilepsy), read-aloud, screen-reader announcements, and that the whole mission works with the keyboard.

## Setup checklist (before walking in)

- [ ] Laptop **fully charged**. There may be no outlet, and many laptops slow down their graphics on battery. Rehearse on battery and pick the Graphics setting that stays smooth.
- [ ] `npm run demo` already running, browser open at `http://localhost:4173`. No Wi-Fi needed.
- [ ] In Mission Control, click **Clear** under Recent so the profile starts fresh (or keep the history to show rank progress).
- [ ] Plug in a mouse. Looking around with a trackpad is awkward.
- [ ] Close other apps and turn on Do Not Disturb. Make Chrome full screen with **Cmd + Ctrl + F**.
- [ ] Backup: a screen recording of one full run (Cmd + Shift + 5), in case the laptop or projector fails.

## Timeline

| Time | Speaker | What to show | What to say |
| --- | --- | --- | --- |
| 0:00 | A | Landing screen | The problem: students memorize V = IR but have never had to *find* a fault, and schools can't safely let them practice on live equipment. ORBITAL gives them a simulated circuit to practice on. Connect it to the theme. |
| 0:40 | A | Click **Mission menu** | Mission Control. Progress and rank are saved on the computer. Mission 1 is playable; Missions 2 and 3 are marked as in development. New players just click **Play Mission 1** on the first screen. |
| 1:00 | B | Keep **Learn** selected, click **Play Mission 1**, uncheck the walkthrough, **Start mission** | Learn mode always uses the same fault, so the demo goes the same way every time. Practice mode picks one of five faults. Point out the **Next step** card: it always says what to do and how. |
| 1:20 | B | Look around. Point out the red emergency lights, the stopped scrubber fan, and the radio screens that still work | The room follows the simulation. The lights are dark because the lighting circuit is only getting about 1 W. |
| 1:45 | B | Click **Take me there** (or walk to the left wall and press `E` in Free look) | The power panel shows the circuit diagram. The moving dashes show current, and they move faster when more current flows. |
| 1:55 | C | Hover over an underlined word; click **Hint** once | Underlined words show a definition. Hints point to the next step without naming the broken part, and each one costs 2 points. |
| 2:00 | C | Click **Point 3** | 27.94 V, so the battery is fine. The field note explains why it isn't exactly 28 V: the battery has a little internal resistance. |
| 2:20 | C | Click the **habitat fuse**, then the **resistor** | The fuse uses up about 5 millivolts, which is normal for a good part. The resistor uses up **24.38 V**. That voltage never reaches the habitat. |
| 2:50 | C | Switch the meter to **A (amps)**, click the **resistor** | 518.7 mA. Ohm's law: 24.4 V ÷ 0.519 A = **47 Ω**, but it should be 1.0 Ω. That's the broken part, and we found it by measuring. |
| 3:20 | C | Click **Replace…** with the main breaker still on | It's blocked and counted as a safety mistake. You have to turn the power off first, the same rule electricians follow. (Optional: skip this to keep a perfect score.) |
| 3:35 | B | Select the **main breaker**, click **Turn off power** | Everything after the breaker loses power, and a LOCKED tag appears on the diagram. |
| 3:50 | B | Optional: switch to **Ω**, click the **resistor** | About 29 Ω, not 47 Ω. The ohmmeter also measures the other paths through the circuit, like a real one does. |
| 4:10 | B | **Resistor → Replace… → 1.0 Ω → Install**, then turn the **main breaker** back on | The simulator recalculates the circuit. Everything is working again. |
| 4:30 | B | Meter to **V (volts)**, click **Point 7** | 24.18 V on the habitat side. That reading proves the fix worked. |
| 4:45 | A | Press `Esc`, look at the room | The lights and the scrubber come back on, because the simulation now gives them 48.7 W and 36.5 W. |
| 5:00 | A | Open the panel, click **Finish mission** | The results page shows every scoring rule and the understanding checks. "Why the fix worked" uses the student's own numbers. Scroll to **Try it on a new circuit** and answer circuit 2: the fan shows the biggest reading, but the connector is the fault. That shows students learn the method, not the clicks. |
| 5:30 | C | Talk over the results, or show the code | The solver uses Modified Nodal Analysis, the same method as SPICE, the circuit simulator engineers use. 60 unit tests check it against textbook answers, and a 33-check browser test plays the whole mission. The physics code is separate from the 3D and the screens. |
| 6:15 | A | Mission Control, "Coming soon" section | What's next: a cooling mission, a water mission, a circuit sandbox, and VR headsets. End by tying it back to the theme. |
| 7:00 | | Stop | |

## If something goes wrong

- **Choppy 3D:** press `F` to show the frame rate. If it stays under about 45, press `Esc` and set Graphics to Balanced or Performance.
- **Mouse stuck or released:** click the 3D view. `Esc` always opens the menu.
- **Lost in the room:** `Esc` → **Open power panel**, or **Take me there** on the Next step card to walk over.
- **Judge doesn't play games:** `Esc` → Navigation → **Click to move**. They click the power panel and walk there automatically.
- **Need to start over:** `Esc` → **Reset mission** (the fault comes back).
- **Panel shortcut:** in Learn mode, `P` opens the power panel from anywhere. In Click to move, **Take me there** on the Next step card walks you to it.
- **Stuck in VR:** press **Exit VR** at the bottom centre of the screen, or **Y** → **Exit VR** in the headset.
- **Browser crashed:** reopen `http://localhost:4173/#demo`. It goes straight to the briefing.
- **Local server won't start:** open the live site, `https://dwivedia-sql.github.io/orbital/` (needs Wi-Fi).

## Wrong moves that still demo well

If a judge wants to try it, let them. Wrong parts fail the way they would in real life:

- **0.1 Ω** resistor: the equipment gets too much voltage.
- **10 Ω** resistor: the equipment still doesn't get enough.
- **2 A** fuse in the habitat fuse slot: it **blows** as soon as the power comes back (about 3.5 A flows).
- **15 A** fuse in the habitat fuse slot: everything runs, but the safety check fails because the wiring is only rated for 6 A.
- Replacing the **lights** first: nothing changes, and the results page takes points off for it.
- **In Practice, the shorted fan** (if the random pick lands on it): replace only the blown fuse and turn the power on, and it blows again with a safety penalty. Then show the real method: power off, Ω setting, unplug the fan, and it reads almost 0 Ω.
