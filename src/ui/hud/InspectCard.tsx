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
        overline: 'Life support · CDRA-2',
        title: 'CO₂ Removal Assembly',
        body: 'A fan pulls cabin air through sorbent beds that trap carbon dioxide. The fan motor is a load on the habitat bus, fed through connector J2. Without airflow, CO₂ from the crew builds up.',
        readouts: [
          ['Fan supply', formatVolts(fan.volts), tone(fan.state === 'nominal')],
          ['Fan state', fan.state === 'nominal' ? 'Running' : fan.state === 'undervoltage' ? 'Stalled' : fan.state, tone(fan.state === 'nominal')],
          ['Rated window', '21–26 V'],
          ['Cabin CO₂', `${Math.round(co2)} ppm`, co2 >= CO2.alarm ? 'alarm' : co2 > 4000 ? 'caution' : 'ok'],
        ],
      };
    case 'telemetry':
      return {
        overline: 'Station telemetry',
        title: 'Operations console',
        body: 'Summary instruments for Habitat Module B. The panel shows symptoms, not causes: finding the cause takes measurements at the power distribution unit.',
        readouts: [
          ['Main bus', formatVolts(status.busVolts), tone(status.busVolts > 26)],
          ['Habitat bus', formatVolts(status.habBusVolts), tone(status.habBusVolts > 22 && status.habBusVolts < 26)],
          ['Total load', formatAmps(status.totalAmps)],
          ['Systems', status.restored ? 'All nominal' : 'Degraded', tone(status.restored)],
        ],
      };
    case 'comms':
      return {
        overline: 'Communications',
        title: 'Earth relay',
        body: 'The relay has its own branch from the main bus through SW-COM, independent of the habitat feeder. That it still works tells you the battery, CB-1 and F1 are delivering power.',
        readouts: [
          ['Supply', formatVolts(status.loads.COMMS.volts), tone(status.loads.COMMS.state === 'nominal')],
          ['Link', status.loads.COMMS.state === 'nominal' ? 'Locked · 1.28 s light time' : 'No carrier', tone(status.loads.COMMS.state === 'nominal')],
        ],
      };
    case 'battery':
      return {
        overline: 'Energy storage · BAT-1',
        title: 'Battery bank',
        body: `Lithium-ion modules charged by the vertical solar arrays outside. Its EMF is ${SUPPLY_VOLTS.toFixed(1)} V, but ${BATTERY_INTERNAL_OHMS} Ω of internal resistance means the terminal voltage sags slightly under load.`,
        readouts: [
          ['Terminal voltage', formatVolts(status.batteryVolts)],
          ['Delivering', formatAmps(status.totalAmps)],
          ['Internal drop', formatVolts(status.totalAmps * BATTERY_INTERNAL_OHMS)],
        ],
      };
    case 'spares':
      return {
        overline: 'Logistics',
        title: 'Spare parts locker',
        body: (
          <>
            <p>Replacement parts for PDU-1. Parts are installed from the electrical panel once CB-1 is open.</p>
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
        overline: 'Mission 02 · In development',
        title: 'Thermal control loop',
        body: 'Planned: a pumped coolant loop and radiators that must reject heat as the station enters lunar night. Students will learn heat transfer, temperature regulation and cooling systems. This hardware is not yet simulated.',
      };
    case 'water':
      return {
        locked: true,
        overline: 'Mission 03 · In development',
        title: 'Water recovery assembly',
        body: 'Planned: a filtration train and storage tanks where students trace flow restrictions and optimize a closed-loop water budget. This hardware is not yet simulated.',
      };
    case 'window':
      return {
        overline: 'Shackleton crater rim · 89.9° S',
        title: 'Lunar south pole',
        body: 'At the pole the Sun circles the horizon and never climbs more than about 1.5°, so the station’s solar arrays stand vertical to catch near-horizontal light. Some crater floors nearby have not seen sunlight in billions of years and may hold water ice. Earth hangs low on the horizon, 384,400 km away.',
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
          <button className="btn btn-secondary btn-sm" onClick={close}>Return to station <span className="key">Esc</span></button>
        </div>
      </div>
    </div>
  );
}
