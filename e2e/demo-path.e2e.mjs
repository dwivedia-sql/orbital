/**
 * End-to-end test of the district demonstration path.
 *
 * Run the dev server first (`npm run dev`), then `npm run test:e2e`.
 * Dev builds expose the stores on window.__orbital so the test can stand
 * in for pointer-locked mouse movement, which headless browsers cannot do.
 * Everything else goes through the real UI: buttons, schematic, meter.
 */
import { chromium } from 'playwright';

const APP_URL = process.env.ORBITAL_URL ?? 'http://localhost:5173/';
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
// Reduced motion (which the app honors) keeps fades from stalling Playwright's
// "element is stable" check when software rendering runs at a few frames per second.
const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' });
const errors = [];
const external = new Set();
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('request', (r) => {
  const host = new URL(r.url()).hostname;
  if (!['localhost', '127.0.0.1'].includes(host) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) external.add(host);
});
const store = (fn, arg) => page.evaluate(fn, arg);
const digits = async () => page.getByTestId('meter-digits').innerText();

/**
 * Finish a mission by clicking only what the walkthrough outlines. At each
 * question this player guesses: it always picks the first answer still
 * available. onQuestion sees each question before it is answered; onStep
 * runs before every other step.
 */
async function followWalkthrough({ onQuestion = async () => {}, onStep = async () => {} } = {}) {
  let clicks = 0;
  let sawFeedback = false;
  for (; clicks < 80; clicks++) {
    if ((await store(() => window.__orbital.useApp.getState().screen)) === 'debrief') break;
    // A walkthrough that is off has nothing to follow; the checks after this report it.
    if ((await store(() => window.__orbital.useMission.getState().walkthroughStep)) === null) break;
    if (await page.locator('.tour-options').isVisible().catch(() => false)) {
      await onQuestion(await page.locator('.tour .tour-text').innerText());
      await page.locator('.tour-option:not([disabled])').first().click();
      await page.waitForTimeout(300);
      if (!sawFeedback) sawFeedback = await page.locator('.tour-feedback').isVisible().catch(() => false);
      continue;
    }
    await onStep();
    const next = page.locator('.tour-next');
    if (await next.isVisible().catch(() => false)) {
      await next.click();
      continue;
    }
    const target = await page.locator('.tour-spot').getAttribute('data-target', { timeout: 15000 }).catch(() => null);
    if (!target) {
      await page.waitForTimeout(1000); // walking to the panel, or waiting for the next step
      continue;
    }
    await page.locator(`[data-tour="${target}"]`).click({ timeout: 15000 });
    if (target.startsWith('goto-')) {
      // Walking takes a while under software rendering; wait to arrive instead of clicking again.
      await page.waitForFunction(() => window.__orbital.useApp.getState().overlay !== null, null, { timeout: 180000 });
    }
    await page.waitForTimeout(400);
  }
  return { clicks, sawFeedback };
}

try {
  // Landing
  await page.goto(APP_URL, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  check('landing page has one obvious start button', await page.getByRole('button', { name: /Play Mission 1/ }).isEnabled());
  check('new players get Learn mode and click-to-move by default',
    await store(() => { const a = window.__orbital.useApp.getState(); return a.presentation && a.navMode === 'click'; }));

  // Mission control and profile persistence
  await page.getByRole('button', { name: /Mission menu/ }).click();
  // Software rendering in headless browsers is slow; Performance keeps frames flowing.
  await page.getByRole('radio', { name: 'Performance' }).click();
  check('graphics quality switches from the UI', await store(() => window.__orbital.useApp.getState().quality === 'performance'));
  const callsign = page.getByRole('textbox');
  await callsign.fill('ARTEMIS');
  await callsign.press('Enter');
  check('mission 03 and the platform are locked previews', (await page.getByText('In development').count()) >= 2);

  // Practice launch shows a reproducible seed
  await page.getByRole('radio', { name: /^Practice/ }).click();
  await page.getByRole('button', { name: /Play Mission 1/ }).click();
  await page.getByRole('button', { name: /Start mission/ }).waitFor({ timeout: 60000 });
  check('practice briefing shows its seed', await page.getByText(/Practice · seed \d+/).isVisible());
  check('practice briefing offers no walkthrough', (await page.getByRole('checkbox').count()) === 0);
  await page.getByRole('button', { name: /Start mission/ }).click();

  // Pause menu: abort back to mission control, then run the presentation scenario
  await store(() => window.__orbital.useApp.getState().openOverlay('pause'));
  await page.getByRole('button', { name: /Quit to Mission Control/ }).click();
  await page.getByRole('radio', { name: /^Learn/ }).click();
  await page.getByRole('button', { name: /Play Mission 1/ }).click();
  await page.getByRole('button', { name: /Start mission/ }).waitFor({ timeout: 60000 });
  check('learn briefing offers the walkthrough, on by default', await page.getByRole('checkbox').isChecked());
  await page.getByRole('checkbox').uncheck(); // this run tests the unguided path
  await page.getByRole('button', { name: /Start mission/ }).click();
  check('learn mode uses the fixed R-LIM scenario', await store(() => window.__orbital.useMission.getState().scenario.id === 'rlim-drift'));
  check('the room shows the next step, how to do it, and a Take me there button',
    (await page.locator('.hud-next-what').innerText()) === 'Open the power panel' &&
    /glowing arrow/.test(await page.locator('.hud-next-how').innerText()) &&
    await page.getByRole('button', { name: 'Take me there' }).isVisible());

  // Click to move: choose it in the pause menu, then walk via the destinations bar.
  // The window is behind the central console, so this exercises A* routing.
  await store(() => window.__orbital.useApp.getState().openOverlay('pause'));
  await page.getByRole('button', { name: 'Click to move' }).click();
  await page.getByRole('button', { name: 'Resume' }).click();
  await page.locator('.hud-destinations').getByRole('button', { name: 'Window' }).click();
  const arrived = await page
    .waitForFunction(() => {
      const a = window.__orbital.useApp.getState();
      return a.overlay === 'inspect' && a.inspectId === 'window';
    }, null, { timeout: 30000 })
    .then(() => true, () => false);
  check('click to move walks around the console and opens the window', arrived);
  await page.keyboard.press('Escape');
  await store(() => window.__orbital.useApp.getState().setNavMode('free'));

  // Interaction: walk to the PDU, target it, press E
  await store(() => { const a = window.__orbital.useApp.getState(); a.respawn('pdu'); a.setPointerLocked(true); });
  // Software rendering in CI is slow; wait for the raycast rather than a fixed delay.
  const targeted = await page
    .waitForFunction(() => window.__orbital.useApp.getState().focus?.id === 'pdu', null, { timeout: 10000 })
    .then(() => true, () => false);
  check('crosshair targets the PDU', targeted);
  await page.keyboard.press('KeyE');
  check('E opens the electrical panel', await store(() => window.__orbital.useApp.getState().overlay === 'panel'));
  check('the panel shows the next step with the exact clicks',
    /Click Point 3 on the diagram/.test(await page.locator('.next-bar').innerText()));

  // Learning aids: a hint (never naming the part) and the glossary
  await page.getByRole('button', { name: /^Hint/ }).click();
  const hintText = await page.locator('.panel-overlay .hint-card').innerText();
  check('hint button gives a method nudge', /Point 3|battery/i.test(hintText) && !/resistor/i.test(hintText), hintText.split('\n')[1]);
  await page.locator('.note .term, .dmm-help .term').first().hover();
  check('hovering a term shows its definition', await page.locator('.term-tip').isVisible());
  await page.getByRole('button', { name: 'Glossary' }).click();
  await page.getByPlaceholder(/Search/).fill('ohm');
  check('glossary search finds Ohm’s law', await page.locator('.glossary-list dt', { hasText: 'Ohm’s law' }).isVisible());
  await page.keyboard.press('Escape');
  check('Esc closes the glossary but keeps the panel open',
    !(await page.locator('.glossary').isVisible()) && (await store(() => window.__orbital.useApp.getState().overlay === 'panel')));

  // Diagnose
  await page.getByRole('button', { name: 'Point 3', exact: true }).click();
  const bus = parseFloat(await digits());
  const announced = await page.locator('[data-announce="reading"]').innerText();
  check('screen readers hear the reading', /Point 3 to Ground: 27\.9\d volts/.test(announced), announced);
  // Keyboard only: focus a test point and press Enter.
  await page.getByRole('button', { name: 'Point 5', exact: true }).focus();
  await page.keyboard.press('Enter');
  check('test points work from the keyboard', (await store(() => window.__orbital.useMission.getState().meter.red)) === 'tp5');
  check('main bus ≈ 27.9 V', bus > 27.5 && bus < 28.1, `${bus}`);
  await page.getByRole('button', { name: 'Dropping resistor' }).click();
  const drop = parseFloat(await digits());
  check('R-LIM drops ≈ 24.4 V', drop > 24 && drop < 25, `${drop}`);
  await page.getByRole('radio', { name: /A\s*AMPS/ }).click();
  await page.getByRole('button', { name: 'Dropping resistor' }).click();
  check('clamp ≈ 519 mA', /^51\d/.test(await digits()));

  // Safety: service on a live panel is refused
  await page.getByRole('button', { name: 'Replace…' }).click();
  check('live service refused', await store(() => window.__orbital.useMission.getState().safetyViolations === 1));

  // Lock out, replace, re-energize, verify
  await page.getByRole('button', { name: 'Main breaker' }).click();
  await page.getByRole('button', { name: /Turn off power/ }).click();
  await page.getByRole('button', { name: 'Dropping resistor' }).click();
  await page.getByRole('button', { name: 'Replace…' }).click();
  await page.locator('.spares-list li', { hasText: 'Wirewound resistor 1.0 Ω' }).getByRole('button', { name: 'Install' }).click();
  await page.getByRole('button', { name: 'Main breaker' }).click();
  await page.getByRole('button', { name: /Turn power back on/ }).click();
  check('solver confirms restoration', await store(() => window.__orbital.useMission.getState().snapshot.status.restored));
  await page.getByRole('radio', { name: /V\s*VOLTS/ }).click();
  await page.getByRole('button', { name: 'Point 7', exact: true }).click();
  const hab = parseFloat(await digits());
  check('verification: habitat bus ≈ 24.2 V', hab > 23.8 && hab < 24.6, `${hab}`);

  // Presenter controls: reset mission returns the station to its faulted state
  await page.locator('.panel-actions').getByRole('button', { name: /^Close/ }).click();
  await store(() => window.__orbital.useApp.getState().openOverlay('pause'));
  await page.getByRole('button', { name: 'Reset mission' }).click();
  const reset = await store(() => { const m = window.__orbital.useMission.getState(); return { restored: m.snapshot.status.restored, n: m.measurements.length, phase: m.phase }; });
  check('reset mission restores the fault and clears the log', !reset.restored && reset.n === 0 && reset.phase === 'active', JSON.stringify(reset));

  // Quick repair through the store, then submit through the UI
  await store(() => {
    const m = window.__orbital.useMission.getState();
    m.toggleSwitch('CB1'); m.requestService('R_LIM'); m.installPart('R_LIM', 'res-1r0'); m.toggleSwitch('CB1');
    window.__orbital.useApp.getState().openOverlay('panel');
  });
  await page.getByRole('button', { name: 'Finish mission' }).click();
  check('debrief appears', await page.getByText('Mission complete').isVisible());
  const report = await store(() => window.__orbital.useMission.getState().report);
  const line = (id) => report.lines.find((l) => l.id === id).earned;
  // 40 restoration + 20 diagnosis + 0 evidence + 0 verification + 15 efficiency
  // After reset no hints were used, so: 40 + 20 + 0 + 0 + 15
  check('guess-and-swap repair earns no evidence or verification credit',
    report.total === 75 && line('evidence') === 0 && line('verification') === 0, `${report.total}`);

  // Progress persisted
  await page.getByRole('button', { name: 'Mission Control' }).click();
  check('rank updated from saved progress (best 75 → Power Systems Engineer)', await page.getByText('Power Systems Engineer').isVisible());
  check('callsign persisted', (await page.getByRole('textbox').inputValue()) === 'ARTEMIS');

  // Guided walkthrough: finish the mission by clicking only what the walkthrough outlines.
  // At each question this player guesses: it always picks the first answer still available.
  await page.getByRole('radio', { name: /^Learn/ }).click();
  await page.getByRole('button', { name: /Play Mission 1/ }).click();
  await page.getByRole('radio', { name: /Click to move/ }).click({ timeout: 60000 });
  await page.getByRole('button', { name: /Start mission/ }).click();
  const explanations = page.locator('.log-section', { hasText: 'Explanations' });
  let ohmsHiddenBefore = null;
  let ohmsShownAfter = null;
  const { clicks, sawFeedback } = await followWalkthrough({
    onQuestion: async (prompt) => {
      if (/R = V ÷ I/.test(prompt) && ohmsHiddenBefore === null) {
        ohmsHiddenBefore = !(await explanations.innerText()).includes('47.0 Ω');
      }
    },
    onStep: async () => {
      if (ohmsHiddenBefore !== null && ohmsShownAfter === null) {
        ohmsShownAfter = (await explanations.innerText()).includes('47.0 Ω');
      }
    },
  });
  const guided = await store(() => window.__orbital.useMission.getState());
  const missed = Object.values(guided.checkFirstTry).filter((ok) => !ok).length;
  check('walkthrough alone gets a player to the results page',
    (await store(() => window.__orbital.useApp.getState().screen)) === 'debrief' && guided.guided, `${clicks} clicks`);
  check('a wrong answer explains why and lets the player try again', sawFeedback);
  check('the Ohm’s law answer stays hidden until the player works it out', ohmsHiddenBefore === true && ohmsShownAfter === true);
  check('guessing costs 3 points per question missed on the first try',
    missed === 3 && guided.report?.total === 100 - 3 * missed, `${guided.report?.total} with ${missed} missed`);
  check('results page marks the run as guided', await page.getByText(/Guided walkthrough/).isVisible());
  check('results page shows the understanding checks', await page.getByText(/Understanding checks: 1 of 4 right the first time/).isVisible());

  // New-circuit questions: fall for the "biggest reading" trap once, then answer correctly.
  const transfer = page.locator('.transfer');
  await transfer.scrollIntoViewIfNeeded();
  await transfer.getByRole('button', { name: 'The fuse' }).click();
  await transfer.getByRole('button', { name: 'The fan' }).click();
  const trapExplained = /supposed to use voltage/.test(await transfer.locator('.transfer-feedback').nth(1).innerText());
  await transfer.getByRole('button', { name: 'The connector' }).click();
  await transfer.getByRole('button', { name: 'In lamp B’s own branch' }).click();
  check('new-circuit questions catch the biggest-reading shortcut and explain why', trapExplained);
  check('new-circuit questions report first-try results',
    (await page.getByTestId('transfer-summary').innerText()) === '2 of 3 right the first time');

  // Accessibility settings apply to the whole page and survive a reload.
  await page.getByRole('button', { name: 'Mission Control' }).click();
  check('walkthrough runs do not count toward best score or rank',
    /75/.test(await page.locator('.mc-stat', { hasText: 'Best' }).innerText()) && await page.getByText('Power Systems Engineer').isVisible());

  // Mission 02: pick it from Mission Control, then let its walkthrough guide a guessing player.
  await page.getByRole('tab', { name: /Thermal Control/ }).click();
  check('the mission picker switches the card to Mission 02',
    await page.getByRole('heading', { name: /thermal control/i }).isVisible() && await page.getByRole('button', { name: /Play Mission 2/ }).isVisible());
  await page.getByRole('radio', { name: /^Learn/ }).click();
  await page.getByRole('button', { name: /Play Mission 2/ }).click();
  await page.getByRole('button', { name: /Start mission/ }).waitFor({ timeout: 60000 });
  check('mission 02 has its own briefing, with the walkthrough on',
    await page.getByText(/Mission 02 · Briefing/).isVisible() && await page.getByRole('checkbox').isChecked());
  await page.getByRole('button', { name: /Start mission/ }).click();
  check('mission 02 Learn uses the corroded sensor plug', await store(() => {
    const m = window.__orbital.useMission.getState();
    return m.missionId === 'thermal-control' && m.scenario.id === 'j4-corrosion';
  }));
  const compare = (await page.locator('.hud-compare').innerText()).replace(/\s+/g, ' ');
  check('the HUD shows the room thermometer and the thermostat disagree', /30\.0 °C/.test(compare) && /17\.6 °C/.test(compare), compare);
  let thermostatBefore = null;
  // A confused player: skips the walkthrough by accident, and unplugs the pump just before turning the power on.
  const mistake = { skipped: false, crashed: null, resumed: null, unplugged: false, unplugText: '' };
  const m2 = await followWalkthrough({
    onStep: async () => {
      if (thermostatBefore === null && (await page.locator('.sch-controller').count()) > 0) {
        thermostatBefore = await page.locator('.sch-controller').first().textContent();
      }
      const title = await page.locator('.tour-title').first().textContent({ timeout: 2000 }).catch(() => '');
      if (!mistake.skipped && title === 'Check the battery') {
        mistake.skipped = true;
        const before = await store(() => window.__orbital.useMission.getState().walkthroughStep);
        await page.locator('.tour').getByRole('button', { name: 'Skip' }).click();
        const resume = page.locator('.next-bar').getByRole('button', { name: /walkthrough back on/i });
        await resume.waitFor({ timeout: 15000 }).catch(() => {});
        mistake.crashed = (await page.locator('.fatal').count()) > 0;
        await resume.click({ timeout: 5000 }).catch(() => {});
        await page.waitForTimeout(400);
        mistake.resumed = (await store(() => window.__orbital.useMission.getState().walkthroughStep)) === before;
      }
      if (!mistake.unplugged && title === 'Turn the power back on') {
        mistake.unplugged = true;
        await page.locator('[data-tour="part-J3"]').click();
        await page.getByRole('button', { name: 'Unplug' }).click();
        await page.waitForTimeout(400);
        mistake.unplugText = await page.locator('.tour-text').first().textContent();
      }
    },
  });
  const m2state = await store(() => {
    const m = window.__orbital.useMission.getState();
    return { total: m.report?.total, missed: Object.values(m.checkFirstTry).filter((ok) => !ok).length, temp: m.snapshot.status.sensors.TEMP };
  });
  check('skipping the walkthrough in the panel does not crash, and one click brings it back',
    mistake.crashed === false && mistake.resumed === true, JSON.stringify({ crashed: mistake.crashed, resumed: mistake.resumed }));
  check('the walkthrough points at a plug unplugged by mistake, then carries on', /pump plug is unplugged/i.test(mistake.unplugText),
    mistake.unplugText);
  check('the panel diagram shows what the thermostat believes', /17\.6 °C/.test(thermostatBefore ?? ''), thermostatBefore ?? 'never seen');
  check('the mission 02 walkthrough alone reaches the results page',
    (await store(() => window.__orbital.useApp.getState().screen)) === 'debrief', `${m2.clicks} clicks`);
  check('after the repair the thermostat agrees with the room', m2state.temp?.accurate === true && m2state.temp.value > 24,
    `${m2state.temp?.value?.toFixed(1)} vs ${m2state.temp?.truth?.toFixed(1)}`);
  check('a guessing player misses 3 of 4 mission 02 questions (91)', m2state.missed === 3 && m2state.total === 91,
    `${m2state.total} with ${m2state.missed} missed`);
  check('mission 02 results name the mission and show the sensor before and after',
    await page.getByText('Cooling restored').isVisible() &&
    /Mission 2 · Learn · Guided walkthrough/.test(await page.locator('.debrief-meta').innerText()) &&
    await page.locator('.explain').getByText('Thermostat', { exact: true }).isVisible());
  await page.getByRole('button', { name: 'Mission Control' }).click();
  check('a guided mission 02 run leaves its best score empty',
    /--/.test(await page.locator('.mc-stat', { hasText: 'Best' }).innerText()));
  await page.getByRole('tab', { name: /Power Failure/ }).click();
  await page.getByRole('button', { name: /Accessibility/ }).first().click();
  check('accessibility panel opens with focus inside it', await page.evaluate(() => !!document.activeElement?.closest('.a11y-panel')));
  await page.getByRole('radio', { name: 'Large', exact: true }).click();
  for (const name of ['High contrast', 'Easy-read font', 'Color-blind friendly colors', 'Reduce motion and flashing']) {
    const sw = page.getByRole('switch', { name });
    if ((await sw.getAttribute('aria-checked')) !== 'true') await sw.click();
  }
  await page.keyboard.press('Escape');
  await page.reload({ waitUntil: 'networkidle' });
  const attrs = await page.evaluate(() => ({ ...document.documentElement.dataset }));
  check('settings apply to the page and survive a reload',
    attrs.text === 'large' && attrs.contrast === 'high' && attrs.font === 'readable' && attrs.colors === 'safe' && attrs.motion === 'reduced',
    JSON.stringify(attrs));

  check('no external network requests (offline-safe)', external.size === 0, [...external].join(', '));
  check('no runtime errors', errors.length === 0, errors.slice(0, 2).join(' | '));
} catch (e) {
  const waitingFor = e.message
    .split('\n')
    .filter((l) => /waiting for|intercept|not visible|not stable|not enabled|outside/.test(l))
    .slice(-3)
    .join(' / ');
  check('test completed without crashing', false, `${e.message.split('\n')[0]} ${waitingFor.replace(/\x1b\[[0-9;]*m/g, '').trim()}`);
} finally {
  await browser.close();
}

for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  (${r.detail})` : ''}`);
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
