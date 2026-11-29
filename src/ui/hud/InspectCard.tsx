import { useEffect, type ReactNode } from 'react';
import { requestPointerLock } from '../../controls/pointerLock';
import { formatAmps, formatVolts } from '../../lib/format';
import { PARTS, type PartKind } from '../../missions/powerFailure/parts';
import { BATTERY_INTERNAL_OHMS, SUPPLY_VOLTS } from '../../missions/powerFailure/station';
import { useApp } from '../../state/appStore';
import { CO2, useMission } from '../../state/missionStore';
import { Icon } from '../common/Brand';

interface CardContent {
  overline: string;
  title: string;
  body: ReactNode;
  readouts?: [string, string, ('ok' | 'caution' | 'alarm')?][];
  locked?: boolean;
}

const KIND_LABEL: Record<PartKind, string> = {
  resistor: 'Resistors',
  fuse: 'Fuses',
  switch: 'Switches',
  connector: 'Connectors',
  'lighting-module': 'Lighting',
  'fan-motor': 'Fan motors',
  'comms-unit': 'Comms units',
};

function useCard(id: string | null): CardContent | null {
  const status = useMission((s) => s.snapshot.status);
  const co2 = useMission((s) => s.co2ppm);
  const fan = status.loads.FAN;
  const tone = (ok: boolean) => (ok ? 'ok' : 'caution') as 'ok' | 'caution';

  switch (id) {
    case 'scrubber':
      return {
        overline: 'Life support',
        title: 'CO₂ scrubber',
        body: 'A fan pushes cabin air through filters that trap carbon dioxide (CO₂). The fan gets its power from the habitat bus through the fan plug. If it stops, CO₂ builds up.',
        readouts: [
          ['Fan voltage', formatVolts(fan.volts), tone(fan.state === 'nominal')],
          ['Fan', fan.state === 'nominal' ? 'Running' : 'Stopped', tone(fan.state === 'nominal')],
          ['Needs', '21–26 V'],
          ['Cabin CO₂', `${Math.round(co2)} ppm`, co2 >= CO2.alarm ? 'alarm' : co2 > 4000 ? 'caution' : 'ok'],
        ],
      };
    case 'telemetry':
      return {
        overline: 'Station status',
        title: 'Status screens',
        body: 'These screens show what is wrong, not why. To find the cause, measure at the power panel.',
        readouts: [
          ['Main bus', formatVolts(status.busVolts), tone(status.busVolts > 26)],
          ['Habitat bus', formatVolts(status.habBusVolts), tone(status.habBusVolts > 22 && status.habBusVolts < 26)],
          ['Total load', formatAmps(status.totalAmps)],
          ['Systems', status.restored ? 'All working' : 'Not working', tone(status.restored)],
        ],
      };
    case 'comms':
      return {
        overline: 'Communications',
        title: 'Comms relay',
        body: 'The radio has its own switch on the main bus. It still works, so the battery, main breaker and main fuse are fine. The problem is somewhere else.',
        readouts: [
          ['Supply', formatVolts(status.loads.COMMS.volts), tone(status.loads.COMMS.state === 'nominal')],
          ['Link to Earth', status.loads.COMMS.state === 'nominal' ? 'Connected' : 'Lost', tone(status.loads.COMMS.state === 'nominal')],
        ],
      };
    case 'battery':
      return {
        overline: 'Power source',
        title: 'Battery bank',
        body: `Stores energy from the solar panels outside. It is rated ${SUPPLY_VOLTS.toFixed(0)} V, but reads a little lower under load because of its internal resistance (${BATTERY_INTERNAL_OHMS} Ω).`,
        readouts: [
          ['Voltage', formatVolts(status.batteryVolts)],
          ['Current out', formatAmps(status.totalAmps)],
          ['Lost inside', formatVolts(status.totalAmps * BATTERY_INTERNAL_OHMS)],
        ],
      };
    case 'spares':
      return {
        overline: 'Supplies',
        title: 'Spare parts',
        body: (
          <>
            <p>Replacement parts. To use one, open the power panel, turn off the main breaker, then click Replace on a part.</p>
            <ul className="inspect-inventory">
              {Object.entries(
                Object.values(PARTS).reduce<Record<string, string[]>>((acc, p) => {
                  (acc[KIND_LABEL[p.kind]] ??= []).push(p.spec.split(' · ')[0]!);
                  return acc;
                }, {}),
              ).map(([kind, specs]) => (
                <li key={kind}><span className="overline">{kind}</span><span className="mono">{specs.join(' · ')}</span></li>
              ))}
            </ul>
          </>
        ),
      };
    case 'thermal':
      return {
        locked: true,
        overline: 'Mission 02 · Coming soon',
        title: 'Cooling system',
        body: 'Coming in Mission 02: keep the station from overheating as night falls. You will learn heat transfer and cooling. Not playable yet.',
      };
    case 'water':
      return {
        locked: true,
        overline: 'Mission 03 · Coming soon',
        title: 'Water recycler',
        body: 'Coming in Mission 03: find a clog in the water filters and keep the water supply running. Not playable yet.',
      };
    case 'window':
      return {
        overline: 'Window',
        title: 'The Moon’s south pole',
        body: 'At the Moon’s south pole the Sun stays low on the horizon all day, so the solar panels stand upright to catch it. Earth is 384,400 km away.',
      };
    default:
      return null;
  }
}

export function InspectCard() {
  const inspectId = useApp((s) => s.inspectId);
  const card = useCard(inspectId);

  const close = () => {
    useApp.getState().closeOverlay();
    requestPointerLock();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && useApp.getState().closeOverlay();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!card) return null;
  return (
    <div className="overlay-center" onClick={close}>
      <div className={`inspect surface ticked fade-in ${card.locked ? 'locked' : ''}`} role="dialog" aria-label={card.title} onClick={(e) => e.stopPropagation()}>
        <div className="inspect-head">
          <p className="overline">{card.locked && <Icon.Lock width={11} height={11} />} {card.overline}</p>
          <button className="btn btn-ghost btn-sm" onClick={close} aria-label="Close"><Icon.Close /></button>
        </div>
        <h2>{card.title}</h2>
        <div className="inspect-body">{card.body}</div>
        {card.readouts && (
          <dl className="inspect-readouts">
            {card.readouts.map(([k, v, t]) => (
              <div key={k}>
                <dt className="overline">{k}</dt>
                <dd className={`mono ${t ?? ''}`}>{v}</dd>
              </div>
            ))}
          </dl>
        )}
        <div className="inspect-foot">
          <button className="btn btn-secondary btn-sm" onClick={close}>Close <span className="key">Esc</span></button>
        </div>
      </div>
    </div>
  );
}
