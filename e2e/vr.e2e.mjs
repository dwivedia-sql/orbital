/**
 * End-to-end test of the optional VR mode, run on the built-in headset emulator.
 *
 * Run the dev server first (`npm run dev`), then `npm run test:e2e:vr`.
 * Dev builds expose the virtual headset on window.__orbitalXR, so this test
 * moves thumbsticks and pulls triggers exactly as the emulator's on-screen
 * controls do. What it cannot test is how VR feels: comfort, text size and
 * reach still need a real headset.
 */
import { chromium } from 'playwright';

const APP_URL = process.env.ORBITAL_URL ?? 'http://localhost:5173/';
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' });
const errors = [];
const external = new Set();
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('request', (r) => {
  const host = new URL(r.url()).hostname;
  if (!['localhost', '127.0.0.1'].includes(host) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) external.add(host);
});
const app = (fn, arg) => page.evaluate(fn, arg);
const pose = () => app(() => ({ ...window.__orbital.playerPose }));
const settle = (ms = 1200) => page.waitForTimeout(ms);
/** Holds a thumbstick for a while, then lets it spring back to the centre. */
const stick = async (hand, x, y, ms) => {
  await app(([h, sx, sy]) => window.__orbitalXR.controllers[h].updateAxes('thumbstick', sx, sy), [hand, x, y]);
  await settle(ms);
  await app((h) => window.__orbitalXR.controllers[h].updateAxes('thumbstick', 0, 0), hand);
  await settle(600);
};
/** A quick trigger pull on the right controller. */
const pull = async () => {
  await app(() => window.__orbitalXR.controllers.right.updateButtonValue('trigger', 1));
  await settle(300);
  await app(() => window.__orbitalXR.controllers.right.updateButtonValue('trigger', 0));
  await settle(900);
};
/**
 * Turns the right controller to point at a spot in the station. WebXR reports
 * where the controller's ray starts (relative to the player's rig), so the
 * aim is exact wherever the player stands or faces.
 */
const aimAt = (point) =>
  app(([x, y, z]) => {
    const { origin, rayStart, THREE } = window.__orbitalVR;
    origin.updateWorldMatrix(true, false);
    const dir = origin.worldToLocal(new THREE.Vector3(x, y, z)).sub(rayStart).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir);
    // The emulator copies its on-screen controller gizmo into the controller
    // every frame, so turn the gizmo (it rides on the headset, which faces straight ahead here).
    window.__orbitalXRDevUI.inputLayer.transformHandles.get('right').quaternion.set(q.x, q.y, q.z, q.w);
  }, point);
/** Points the right controller straight ahead again. */
const aimAhead = () => app(() => window.__orbitalXRDevUI.inputLayer.transformHandles.get('right').quaternion.set(0, 0, 0, 1));
/** Aims at a 3D button by name, then pulls the trigger. */
const press = async (name) => {
  // Cards appear once their text has loaded, so wait for the button first.
  await page
    .waitForFunction((n) => !!window.__orbitalVR?.scene.getObjectByName(`vr-button:${n}`), name, { timeout: 15000 })
    .catch(() => {});
  await settle(300);
  const point = await app((n) => {
    const { scene, THREE } = window.__orbitalVR;
    return scene.getObjectByName(`vr-button:${n}`)?.getWorldPosition(new THREE.Vector3()).toArray() ?? null;
  }, name);
  if (!point) throw new Error(`no VR button named "${name}"`);
  await aimAt(point);
  await settle(400);
  await pull();
};
/** Aims at a spot on the 3D circuit diagram (in the desktop diagram's coordinates), then pulls the trigger. */
const tap = async (dx, dy) => {
  const point = await app(([x, y]) => {
    const { scene, THREE } = window.__orbitalVR;
    const board = scene.getObjectByName('vr-schematic');
    const { width, height } = board.geometry.parameters;
    return board.localToWorld(new THREE.Vector3((x / 1240 - 0.5) * width, (0.5 - y / 520) * height, 0)).toArray();
  }, [dx, dy]);
  await aimAt(point);
  await settle(400);
  await pull();
};
const mission = (fn, arg) => app(fn, arg);
const lastReading = () => mission(() => window.__orbital.useMission.getState().measurements.at(-1) ?? null);
// Where things sit on the diagram (same coordinates as the desktop schematic).
const DIAGRAM = { tp3: [372, 96], tp7: [878, 96], CB1: [185, 96], R_LIM: [795, 96] };
/** A quick press of a face button (a-button, b-button, x-button, y-button). */
const button = async (hand, id) => {
  await app(([h, b]) => window.__orbitalXR.controllers[h].updateButtonValue(b, 1), [hand, id]);
  await settle(250);
  await app(([h, b]) => window.__orbitalXR.controllers[h].updateButtonValue(b, 0), [hand, id]);
  await settle(800);
};
/** Everything written on a VR card, as one string. */
const textIn = (name) =>
  app((n) => {
    const out = [];
    window.__orbitalVR?.scene.getObjectByName(n)?.traverse((o) => typeof o.text === 'string' && out.push(o.text));
    return out.join(' | ');
  }, name);
const has = (name) => app((n) => !!window.__orbitalVR?.scene.getObjectByName(n), name);
const appear = (name, timeout = 30000) =>
  page.waitForFunction((n) => !!window.__orbitalVR?.scene.getObjectByName(n), name, { timeout }).then(() => settle(600));
/** True when the walkthrough is pulsing this button. */
const spotlit = (name) => app((n) => !!window.__orbitalVR?.scene.getObjectByName(`vr-button:${n}`)?.userData.spotlit, name);
const tourStep = () => mission(() => window.__orbital.useMission.getState().walkthroughStep);
const enterVR = async () => {
  await app(() => (window.__orbitalVR = undefined));
  await page.locator('.hud-vr').click();
  await page.waitForFunction(() => window.__orbital.useApp.getState().xrActive, null, { timeout: 30000 });
  await page.waitForFunction(() => !!window.__orbitalVR, null, { timeout: 15000 });
  await settle(2000);
};

try {
  await page.goto(APP_URL, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });

  // VR is off by default, and nothing VR loads until it is switched on.
  await page.getByRole('button', { name: /Mission menu/ }).click();
  await page.getByRole('radio', { name: 'Performance' }).click();
  check('VR mode is off by default', await app(() => window.__orbital.useApp.getState().vr === false));
  await page.getByRole('radiogroup', { name: 'VR' }).getByRole('radio', { name: 'On' }).click();
  check('VR mode switches on from Mission Control', await app(() => window.__orbital.useApp.getState().vr === true));

  await page.getByRole('radio', { name: /^Learn/ }).click();
  await page.getByRole('button', { name: /Play Mission 1/ }).click();
  await page.getByRole('button', { name: /Start mission/ }).waitFor({ timeout: 60000 });
  await page.getByRole('checkbox').uncheck();
  await page.getByRole('button', { name: /Start mission/ }).click();

  await page.waitForFunction(() => window.__orbital.useApp.getState().xrAvailability !== 'checking', null, { timeout: 30000 });
  check('with no headset, the emulator is offered', (await page.locator('.hud-vr').innerText()).toLowerCase().includes('emulator'));

  await enterVR();
  const start = await pose();
  check('entering VR keeps the player where they stood', Math.abs(start.x - 0.6) < 0.05 && Math.abs(start.z - 3.6) < 0.05,
    `${start.x.toFixed(2)}, ${start.z.toFixed(2)}`);
  check('page overlays are hidden in VR, with a way back', !(await page.locator('.hud-mission').isVisible()) &&
    await page.getByRole('button', { name: 'Exit VR' }).isVisible());

  // Locomotion: left stick walks where the head faces, right stick snap-turns.
  await stick('left', 0, -1, 1500);
  const walked = await pose();
  check('the left thumbstick walks forward', walked.z < start.z - 0.1, `z ${start.z.toFixed(2)} → ${walked.z.toFixed(2)}`);
  await stick('right', 1, 0, 500);
  const turned = await pose();
  check('the right thumbstick snap-turns 30 degrees', Math.abs(turned.yaw - (walked.yaw - Math.PI / 6)) < 0.02,
    `${(((walked.yaw - turned.yaw) * 180) / Math.PI).toFixed(1)}°`);

  // Walls: keep walking toward the back wall; the player stops at it.
  await app(() => window.__orbital.useApp.getState().respawn('start'));
  await settle(800);
  await stick('left', 0, 1, 10000);
  const backed = await pose();
  check('walking stops at the wall', backed.z < 6 && backed.z > 5, `z ${backed.z.toFixed(2)}`);

  // "Back to start position" style respawns work in VR and face the right way.
  await app(() => window.__orbital.useApp.getState().respawn('pdu'));
  await settle();
  const atPanel = await pose();
  check('respawning in VR puts the player at the power panel, facing it',
    Math.abs(atPanel.x + 3.75) < 0.02 && Math.abs(atPanel.z + 1) < 0.02 && Math.abs(atPanel.yaw - Math.PI / 2) < 0.02);

  // Pointing: aim the right controller straight ahead at the panel and pull the trigger.
  await aimAhead();
  await settle();
  check('the controller ray targets the power panel', (await app(() => window.__orbital.useApp.getState().focus?.label)) === 'Power panel');
  await pull();
  check('a trigger pull opens the power panel', (await app(() => window.__orbital.useApp.getState().overlay)) === 'panel');
  await press('Close');
  check("the panel's Close button works with the trigger", (await app(() => window.__orbital.useApp.getState().overlay)) === null);

  // Leaving VR brings the desktop back where the player stood.
  await page.getByRole('button', { name: 'Exit VR' }).click();
  await page.waitForFunction(() => !window.__orbital.useApp.getState().xrActive, null, { timeout: 15000 });
  await settle();
  const after = await pose();
  check('Exit VR returns to the desktop view and HUD', await page.locator('.hud-mission').isVisible());
  check('the desktop resumes where the VR player stood', Math.abs(after.x - atPanel.x) < 0.2 && Math.abs(after.z - atPanel.z) < 0.2,
    `${after.x.toFixed(2)}, ${after.z.toFixed(2)}`);

  // The whole repair, done in the headset with nothing but the right controller.
  await enterVR();
  check('VR can be entered again after leaving', await app(() => window.__orbital.useApp.getState().xrActive));

  // The wrist screen, and the face buttons that stand in for the desktop's keys.
  await appear('vr-wrist');
  const wrist = await textIn('vr-wrist');
  check('the wrist screen shows the next step and the station status', /next step/i.test(wrist) && /BUS \d+\.\d V/.test(wrist) && /Take me there/.test(wrist),
    wrist.slice(0, 80));
  await button('right', 'b-button');
  const hint = await mission(() => window.__orbital.useMission.getState().currentHint?.text ?? '');
  check('B asks for a hint, and the wrist shows it', hint.length > 0 && (await textIn('vr-wrist')).includes(hint.slice(0, 24)), hint.slice(0, 60));
  await button('left', 'y-button');
  await appear('vr-menu');
  check('Y opens the VR menu (and the wrist steps aside)', (await app(() => window.__orbital.useApp.getState().overlay)) === 'pause' && !(await has('vr-wrist')));
  await press('Resume');
  check("the menu's Resume button closes it", (await app(() => window.__orbital.useApp.getState().overlay)) === null);
  await appear('vr-wrist');
  await press('wrist:goto');
  const there = await pose();
  check("the wrist's Take me there button goes to the power panel", Math.abs(there.x + 3.75) < 0.05 && Math.abs(there.z + 1) < 0.05,
    `${there.x.toFixed(2)}, ${there.z.toFixed(2)}`);

  await app(() => window.__orbital.useApp.getState().respawn('pdu'));
  await settle();
  await aimAhead();
  await settle();
  await pull();
  await page.waitForFunction(() => !!window.__orbitalVR.scene.getObjectByName('vr-schematic'), null, { timeout: 15000 });
  await settle(1500);

  await tap(...DIAGRAM.tp3);
  const battery = await lastReading();
  check('VR diagram: measuring Point 3 reads the battery (about 27.9 V)',
    battery?.red === 'tp3' && battery.value > 27.5 && battery.value < 28.1, `${battery?.red} ${battery?.value?.toFixed(2)}`);
  await tap(...DIAGRAM.tp7);
  const habitat = await lastReading();
  check('VR diagram: Point 7 shows the habitat bus is low', habitat?.red === 'tp7' && habitat.value < 5, `${habitat?.value?.toFixed(2)}`);

  await tap(...DIAGRAM.R_LIM);
  check('VR diagram: pointing at a part selects it', (await mission(() => window.__orbital.useMission.getState().selected)) === 'R_LIM');
  await press('Replace…');
  check('VR: replacing a part with the power on is refused', await mission(() => window.__orbital.useMission.getState().safetyViolations === 1));

  await tap(...DIAGRAM.CB1);
  await press('Turn off power');
  check('VR: the main breaker turns the power off', await mission(() => !window.__orbital.useMission.getState().snapshot.config.switches.CB1));
  await tap(...DIAGRAM.R_LIM);
  await press('meter:resistance');
  const ohms = await lastReading();
  // In circuit, the loads form a parallel path, so the meter reads below the
  // failed part's 47 Ω, but still far above the 1.0 Ω a healthy one would show.
  check('VR meter: ohms across the resistor is far above its 1.0 Ω rating',
    ohms?.mode === 'resistance' && ohms.red === 'tp6' && ohms.black === 'tp7' && ohms.value > 10, `${ohms?.value?.toFixed(1)} Ω`);
  await press('Replace…');
  check('VR: with power off, the spare parts shelf opens', await mission(() => window.__orbital.useMission.getState().serviceTarget === 'R_LIM'));
  await press('Install res-1r0');
  await tap(...DIAGRAM.CB1);
  await press('Turn power back on');
  check('VR: the solver confirms power is restored', await mission(() => window.__orbital.useMission.getState().snapshot.status.restored));
  await press('meter:voltage');
  await tap(...DIAGRAM.tp7);
  const fixed = await lastReading();
  check('VR: verifying Point 7 reads about 24.2 V', fixed?.red === 'tp7' && fixed.value > 23.8 && fixed.value < 24.6, `${fixed?.value?.toFixed(2)}`);

  await press('Finish mission');
  await appear('vr-results');
  const report = await mission(() => window.__orbital.useMission.getState().report);
  const earned = (id) => report.lines.find((l) => l.id === id)?.earned ?? 0;
  const results = await textIn('vr-results');
  check('Finish mission shows the score inside VR', (await app(() => window.__orbital.useApp.getState().xrActive)) &&
    results.includes('Mission complete') && results.includes(String(report.total)), `score ${report.total}`);
  await press('See full results');
  await page.waitForFunction(() => window.__orbital.useApp.getState().screen === 'debrief', null, { timeout: 15000 });
  check('See full results leaves VR for the full debrief', !(await app(() => window.__orbital.useApp.getState().xrActive)) &&
    await page.getByText('Mission complete').isVisible());
  check('a VR repair earns evidence and verification credit', earned('evidence') > 0 && earned('verification') > 0,
    `total ${report.total}, evidence ${earned('evidence')}, verification ${earned('verification')}`);

  // The guided walkthrough, followed in the headset.
  await page.goto(APP_URL, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Play Mission 1/ }).click();
  await page.getByRole('button', { name: /Start mission/ }).waitFor({ timeout: 60000 });
  await page.getByRole('button', { name: /Start mission/ }).click();
  await page.waitForFunction(() => window.__orbital.useApp.getState().xrAvailability !== 'checking', null, { timeout: 30000 });
  await enterVR();
  await appear('vr-tour');
  check('the walkthrough card follows the player into VR', /How this works/.test(await textIn('vr-tour')) && (await tourStep()) === 0);
  await button('right', 'a-button');
  check('A moves the walkthrough on, like Enter on the desktop', (await tourStep()) === 1);
  await appear('vr-wrist');
  check("the walkthrough pulses the wrist's Take me there button", await spotlit('wrist:goto'));
  await press('wrist:goto');
  await aimAhead();
  await settle();
  await pull();
  await appear('vr-schematic');
  check('opening the panel in VR completes the step, and the card moves to the panel', (await tourStep()) === 2 && /This is the circuit/.test(await textIn('vr-tour')));
  await press('tour-next');
  check('the Next button on the card works too', (await tourStep()) === 3);
  await tap(...DIAGRAM.tp3);
  await appear('vr-button:check:fuse:0');
  check('measuring Point 3 in VR moves on to the first understanding check', /meter read across it/.test(await textIn('vr-tour')));
  await press('check:fuse:0');
  const wrong = await mission(() => ({ ...window.__orbital.useMission.getState().checkFirstTry }));
  check('a wrong answer is explained, scored, and the walkthrough waits', wrong.fuse === false && /Not quite/.test(await textIn('vr-tour')) && (await tourStep()) === 4);
  await press('check:fuse:1');
  check('the right answer moves the walkthrough on', (await tourStep()) === 5);
  await press('tour-skip');
  check('Skip ends the walkthrough in VR', (await tourStep()) === null && !(await has('vr-tour')));
  await button('left', 'y-button');
  await appear('vr-menu');
  await press('Turn the walkthrough back on');
  await appear('vr-tour');
  check('the VR menu brings a skipped walkthrough back where it was', (await tourStep()) === 5);

  check('VR makes no external network requests (offline-safe)', external.size === 0, [...external].join(', '));
  check('no runtime errors', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (e) {
  check('test ran to completion', false, e.message.split('\n')[0]);
} finally {
  await browser.close();
}

for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  (${r.detail})` : ''}`);
const passed = results.filter((r) => r.ok).length;
console.log(`\n${passed}/${results.length} checks passed`);
process.exit(passed === results.length ? 0 : 1);
