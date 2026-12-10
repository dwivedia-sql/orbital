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

  await page.locator('.hud-vr').click();
  await page.waitForFunction(() => window.__orbital.useApp.getState().xrActive, null, { timeout: 30000 });
  await page.waitForFunction(() => !!window.__orbitalVR, null, { timeout: 15000 });
  await settle(2000);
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
  await app(() => window.__orbitalXR.controllers.right.quaternion.set(0, 0, 0, 1));
  await settle();
  check('the controller ray targets the power panel', (await app(() => window.__orbital.useApp.getState().focus?.label)) === 'Power panel');
  await pull();
  check('a trigger pull opens the power panel', (await app(() => window.__orbital.useApp.getState().overlay)) === 'panel');
  await app(() => window.__orbital.useApp.getState().closeOverlay());
  await settle(600);

  // Leaving VR brings the desktop back where the player stood.
  await page.getByRole('button', { name: 'Exit VR' }).click();
  await page.waitForFunction(() => !window.__orbital.useApp.getState().xrActive, null, { timeout: 15000 });
  await settle();
  const after = await pose();
  check('Exit VR returns to the desktop view and HUD', await page.locator('.hud-mission').isVisible());
  check('the desktop resumes where the VR player stood', Math.abs(after.x - atPanel.x) < 0.2 && Math.abs(after.z - atPanel.z) < 0.2,
    `${after.x.toFixed(2)}, ${after.z.toFixed(2)}`);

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
