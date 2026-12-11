import { create } from 'zustand';
import type { NodeId } from '../simulation/circuit';
import { getScenario, scenarioForSeed, startingAir } from '../missions/engine/faults';
import {
  INITIAL_METER,
  meterConfigKey,
  readMeter,
  type MeterMode,
  type MeterReading,
  type MeterState,
} from '../missions/engine/meter';
import { classifyIntervention, missedChecks, scoreMission } from '../missions/engine/scoring';
import { faultedConfig, simulateStation } from '../missions/engine/simulate';
import { DEFAULT_MISSION_ID, getMission } from '../missions/registry';
import type {
  FaultScenario,
  Hint,
  Insight,
  InterventionRecord,
  MeasurementRecord,
  MissionDefinition,
  MissionEvent,
  MissionId,
  ScoreReport,
  SlotId,
  StationConfig,
  StationSnapshot,
} from '../missions/types';

export { CO2 } from '../missions/engine/cabin';

export type MissionMode = 'presentation' | 'training';

/** How far the cabin temperature drifts before a station with sensors is solved again. */
const AIR_RESOLVE_C = 0.05;
export type MissionPhase = 'briefing' | 'active' | 'complete';

export interface FieldNote extends Insight {
  atMs: number;
}

interface MissionState {
  missionId: MissionId;
  /** The active mission: its circuit, faults and teaching content. */
  def: MissionDefinition;
  mode: MissionMode;
  seed: number;
  scenario: FaultScenario;
  phase: MissionPhase;
  startedAt: number;
  completedAt: number | null;

  snapshot: StationSnapshot;
  /** The station as the student found it, kept for the debrief. */
  initialSnapshot: StationSnapshot;

  meter: MeterState;
  reading: MeterReading;
  selected: SlotId | null;
  serviceTarget: SlotId | null;

  measurements: MeasurementRecord[];
  interventions: InterventionRecord[];
  safetyViolations: number;
  restoredSinceMs: number | null;
  notes: FieldNote[];
  firedInsights: string[];
  /** Bumped on every blocked service attempt so the UI can flash a warning. */
  blockedPulse: number;
  panelVisited: boolean;
  lockedOut: boolean;
  /** Ids of distinct hints shown; each costs points in the debrief. */
  hintsUsed: string[];
  currentHint: Hint | null;
  /** Index of the current guided-walkthrough step, or null when the walkthrough is off. */
  walkthroughStep: number | null;
  /** True if the walkthrough was used at any point; shown on the results page. */
  guided: boolean;
  /** Where the walkthrough was when the player clicked Skip, so one click can bring it back. */
  skippedWalkthroughStep: number | null;
  /** Understanding checks: whether each was answered right on the first try. */
  checkFirstTry: Record<string, boolean>;
  /** Checks answered correctly (possibly after a wrong try); the walkthrough moves on once a check is here. */
  checksPassed: string[];

  co2ppm: number;
  cabinTempC: number;
  report: ScoreReport | null;

  /** Starts a mission run. Keeps the current mission unless another is named. */
  start: (mode: MissionMode, seed?: number, missionId?: MissionId) => void;
  restart: () => void;
  setWalkthroughStep: (step: number | null) => void;
  skipWalkthrough: () => void;
  resumeWalkthrough: () => void;
  answerCheck: (id: string, correct: boolean) => void;
  begin: () => void;
  markPanelVisited: () => void;
  requestHint: () => Hint;
  dismissHint: () => void;
  selectSlot: (slot: SlotId | null) => void;
  setMeterMode: (mode: MeterMode) => void;
  setActiveProbe: (probe: 'red' | 'black') => void;
  resetBlackProbe: () => void;
  placeProbe: (node: NodeId) => void;
  toggleSwitch: (slot: SlotId) => void;
  toggleConnector: (slot: SlotId) => void;
  requestService: (slot: SlotId) => 'opened' | 'blocked' | 'not-serviceable';
  cancelService: () => void;
  installPart: (slot: SlotId, partId: string) => void;
  tickEnvironment: (dtSec: number) => void;
  submit: () => ScoreReport | null;
}

function freshMission(missionId: MissionId, mode: MissionMode, seed: number) {
  const def = getMission(missionId);
  const scenario: FaultScenario =
    mode === 'presentation' ? getScenario(def, def.presentationScenarioId) : scenarioForSeed(def, seed);
  const air = startingAir(def, scenario);
  const snapshot = simulateStation(def.station, faultedConfig(def.station, scenario), air);
  return {
    missionId,
    def,
    mode,
    seed,
    scenario,
    phase: 'briefing' as MissionPhase,
    startedAt: Date.now(),
    completedAt: null,
    snapshot,
    initialSnapshot: snapshot,
    meter: INITIAL_METER,
    reading: readMeter(INITIAL_METER, snapshot.netlist, snapshot.solution),
    selected: null,
    serviceTarget: null,
    measurements: [],
    interventions: [],
    safetyViolations: 0,
    restoredSinceMs: null,
    notes: [],
    firedInsights: [],
    blockedPulse: 0,
    panelVisited: false,
    lockedOut: false,
    hintsUsed: [] as string[],
    currentHint: null as Hint | null,
    walkthroughStep: null as number | null,
    guided: false,
    skippedWalkthroughStep: null as number | null,
    checkFirstTry: {} as Record<string, boolean>,
    checksPassed: [] as string[],
    co2ppm: air.co2ppm,
    cabinTempC: air.tempC,
    report: null,
  };
}

export const useMission = create<MissionState>()((set, get) => {
  const elapsed = () => Date.now() - get().startedAt;

  /** Adds field notes that have not fired yet this mission. */
  const emit = (events: MissionEvent[], snap: StationSnapshot) => {
    const { firedInsights, notes, def } = get();
    const fired = new Set(firedInsights);
    const fresh: FieldNote[] = [];
    for (const event of events) {
      for (const insight of def.insights(event, snap)) {
        if (fired.has(insight.id)) continue;
        fired.add(insight.id);
        fresh.push({ ...insight, atMs: elapsed() });
      }
    }
    if (fresh.length > 0) {
      set({ firedInsights: [...fired], notes: [...fresh.reverse(), ...notes].slice(0, 40) });
    }
  };

  /**
   * Re-reads the meter and logs the reading when it is new: a different
   * probe placement, or the same placement showing a changed value
   * because the circuit changed underneath it.
   */
  const refreshMeter = (meter: MeterState, snap: StationSnapshot) => {
    const reading = readMeter(meter, snap.netlist, snap.solution);
    set({ meter, reading });

    if (reading.kind === 'live') {
      emit([{ type: 'ohms-live' }], snap);
      return;
    }
    const key = meterConfigKey(meter);
    const value =
      reading.kind === 'voltage' ? reading.volts
      : reading.kind === 'current' ? reading.amps
      : reading.kind === 'resistance' ? reading.ohms
      : undefined;
    if (key === null || value === undefined) return;

    const { measurements } = get();
    const last = measurements[measurements.length - 1];
    // The same reading after the power changed is new evidence, so it is logged again.
    if (last && meterConfigKey(meterFromRecord(last)) === key && last.energized === snap.status.energized) {
      const same =
        last.value === value ||
        (last.value !== null && value !== null && Math.abs(last.value - value) <= Math.max(1e-3, 0.005 * Math.abs(last.value)));
      if (same) return;
    }

    const record: MeasurementRecord = {
      seq: measurements.length + 1,
      atMs: elapsed(),
      mode: meter.mode as MeasurementRecord['mode'],
      ...(meter.mode === 'current' ? { target: meter.clampTarget! } : { red: meter.red!, black: meter.black }),
      value,
      stationRestored: snap.status.restored,
      energized: snap.status.energized,
    };
    const history = [...measurements, record];
    set({ measurements: history });
    emit([{ type: 'measurement', record, history }], snap);
  };

  /**
   * The single path by which the station changes: re-solve, react, re-measure.
   * `fromAir` marks a re-solve because the cabin air changed, not because
   * the player did something: the meter display follows along, but the
   * reading is only logged if a relay or fuse changed the circuit.
   */
  const commit = (config: StationConfig, events: MissionEvent[] = [], fromAir = false) => {
    const { snapshot: prev, def, co2ppm, cabinTempC } = get();
    const snap = simulateStation(def.station, config, { co2ppm, tempC: cabinTempC });
    const nowRestored = snap.status.restored;

    // A correctly rated replacement fuse that blows again means the player replaced it
    // without finding out why it blew. That is a safety mistake, counted once per replacement.
    let interventions = get().interventions;
    const blewAgain: MissionEvent[] = [];
    for (const e of snap.events) {
      const slot = e.fuseId;
      const index = interventions.map((iv) => iv.slot).lastIndexOf(slot);
      const last = index >= 0 ? interventions[index] : undefined;
      if (last && last.kind === 'repair' && !last.blewAgain) {
        interventions = interventions.map((iv, k) => (k === index ? { ...iv, blewAgain: true } : iv));
        blewAgain.push({ type: 'fuse-blew-again', slot });
      }
    }

    set({
      snapshot: snap,
      restoredSinceMs: nowRestored ? (prev.status.restored ? get().restoredSinceMs : elapsed()) : null,
      ...(blewAgain.length > 0 ? { interventions, safetyViolations: get().safetyViolations + blewAgain.length } : {}),
    });
    emit(
      [
        ...events,
        ...snap.events.map((event): MissionEvent => ({ type: 'fuse-blown', event })),
        ...blewAgain,
        { type: 'status', prev: prev.status, next: snap.status },
      ],
      snap,
    );
    const circuitChanged =
      snap.events.length > 0 || JSON.stringify(snap.config.switches) !== JSON.stringify(prev.config.switches);
    if (fromAir && !circuitChanged) set({ reading: readMeter(get().meter, snap.netlist, snap.solution) });
    else refreshMeter(get().meter, snap);
  };

  return {
    ...freshMission(DEFAULT_MISSION_ID, 'presentation', 0),

    start: (mode, seed, missionId) =>
      set(freshMission(missionId ?? get().missionId, mode, seed ?? (Date.now() % 100000))),
    // A restart keeps the walkthrough on if it was being used, skipping the welcome step.
    restart: () => {
      const guided = get().guided;
      set({ ...freshMission(get().missionId, get().mode, get().seed), guided, walkthroughStep: guided ? 1 : null });
    },
    setWalkthroughStep: (step) => set((s) => ({ walkthroughStep: step, guided: s.guided || step !== null })),
    skipWalkthrough: () => set((s) => ({ skippedWalkthroughStep: s.walkthroughStep, walkthroughStep: null })),
    // Steps already done are passed over at once, so resuming lands on the first thing left to do.
    resumeWalkthrough: () =>
      set((s) => (s.skippedWalkthroughStep === null ? s : { walkthroughStep: s.skippedWalkthroughStep, skippedWalkthroughStep: null })),
    // Only the first answer to each check counts toward the score; later tries just let the player move on.
    answerCheck: (id, correct) =>
      set((s) => ({
        checkFirstTry: id in s.checkFirstTry ? s.checkFirstTry : { ...s.checkFirstTry, [id]: correct },
        checksPassed: correct && !s.checksPassed.includes(id) ? [...s.checksPassed, id] : s.checksPassed,
      })),
    begin: () => set({ phase: 'active', startedAt: Date.now() }),
    markPanelVisited: () => set({ panelVisited: true }),

    requestHint: () => {
      const s = get();
      const hint = s.def.nextHint({
        scenario: s.scenario,
        config: s.snapshot.config,
        status: s.snapshot.status,
        panelVisited: s.panelVisited,
        lockedOut: s.lockedOut,
        measurements: s.measurements,
        interventions: s.interventions,
        restoredSinceMs: s.restoredSinceMs,
        hintsUsed: s.hintsUsed,
      });
      set({
        currentHint: hint,
        hintsUsed: s.hintsUsed.includes(hint.id) ? s.hintsUsed : [...s.hintsUsed, hint.id],
      });
      return hint;
    },
    dismissHint: () => set({ currentHint: null }),

    selectSlot: (slot) => {
      set({ selected: slot });
      if (!slot) return;
      const { meter, snapshot, def } = get();
      const [a, b] = def.station.slots[slot]!.terminals;
      if (meter.mode === 'current') refreshMeter({ ...meter, clampTarget: slot }, snapshot);
      else if (meter.mode !== 'off') refreshMeter({ ...meter, red: a, black: b, activeProbe: 'red', blackPinned: false }, snapshot);
    },

    setMeterMode: (mode) => refreshMeter({ ...get().meter, mode }, get().snapshot),
    setActiveProbe: (activeProbe) => set({ meter: { ...get().meter, activeProbe } }),
    resetBlackProbe: () =>
      refreshMeter({ ...get().meter, black: 'gnd', blackPinned: false, activeProbe: 'red' }, get().snapshot),
    placeProbe: (node) => {
      const { meter, snapshot } = get();
      if (meter.mode === 'current' || meter.mode === 'off') return;
      refreshMeter(
        meter.activeProbe === 'red'
          ? { ...meter, red: node, black: meter.blackPinned ? meter.black : 'gnd' }
          : { ...meter, black: node, blackPinned: node !== 'gnd', activeProbe: 'red' },
        snapshot,
      );
    },

    toggleSwitch: (slot) => {
      const { snapshot: { config }, def } = get();
      const closed = !config.switches[slot];
      if (slot === def.station.mainBreaker && !closed) set({ lockedOut: true });
      commit({ ...config, switches: { ...config.switches, [slot]: closed } }, [{ type: 'switch', slot, closed }]);
    },

    toggleConnector: (slot) => {
      const { config } = get().snapshot;
      const connected = !config.connectors[slot];
      commit(
        { ...config, connectors: { ...config.connectors, [slot]: connected } },
        [{ type: 'connector', slot, connected }],
      );
    },

    requestService: (slot) => {
      const { snapshot: snap, def } = get();
      if (!def.station.slots[slot]?.partKind) return 'not-serviceable';
      if (snap.config.switches[def.station.mainBreaker]) {
        set((s) => ({ safetyViolations: s.safetyViolations + 1, blockedPulse: s.blockedPulse + 1 }));
        emit([{ type: 'service-blocked', slot }], snap);
        return 'blocked';
      }
      set({ serviceTarget: slot });
      return 'opened';
    },

    cancelService: () => set({ serviceTarget: null }),

    installPart: (slot, partId) => {
      const { snapshot, scenario, interventions, def } = get();
      if (snapshot.config.switches[def.station.mainBreaker]) return; // guarded by requestService; never service a live panel
      const config = snapshot.config;
      const kind = classifyIntervention(def.station, scenario, config, slot, partId);
      const faults = { ...config.faults };
      delete faults[slot];
      set({
        serviceTarget: null,
        interventions: [...interventions, { atMs: elapsed(), slot, partId, kind }],
      });
      commit(
        {
          ...config,
          installed: { ...config.installed, [slot]: partId },
          // A new plug goes in plugged in, even if the old one had been unplugged to test it.
          connectors: def.station.connectorIds.includes(slot) ? { ...config.connectors, [slot]: true } : config.connectors,
          blownFuses: config.blownFuses.filter((f) => f !== slot),
          faults,
        },
        [{ type: 'replaced', slot, kind }],
      );
    },

    tickEnvironment: (dt) => {
      const { co2ppm, cabinTempC, snapshot, phase, def } = get();
      if (phase === 'briefing') return;
      const next = def.tickAir({ co2ppm, tempC: cabinTempC }, snapshot, dt);
      const changes: Partial<Pick<MissionState, 'co2ppm' | 'cabinTempC'>> = {};
      if (Math.abs(next.co2ppm - co2ppm) > 0.01) changes.co2ppm = next.co2ppm;
      if (Math.abs(next.tempC - cabinTempC) > 0.001) changes.cabinTempC = next.tempC;
      if (changes.co2ppm !== undefined || changes.cabinTempC !== undefined) set(changes);
      // Sensors read the air, so the circuit is solved again once the temperature has moved enough to matter.
      if (def.station.sensors?.length && Math.abs(next.tempC - snapshot.air.tempC) >= AIR_RESOLVE_C) {
        commit(snapshot.config, [], true);
      }
    },

    submit: () => {
      const s = get();
      if (!s.snapshot.status.restored || s.phase === 'complete') return null;
      const report = scoreMission(s.def, {
        scenario: s.scenario,
        measurements: s.measurements,
        interventions: s.interventions,
        safetyViolations: s.safetyViolations,
        hintsUsed: s.hintsUsed.length,
        checksMissed: missedChecks(s.checkFirstTry),
        restored: s.snapshot.status.restored,
        restoredSinceMs: s.restoredSinceMs,
      });
      set({ report, phase: 'complete', completedAt: Date.now() });
      return report;
    },
  };
});

function meterFromRecord(m: MeasurementRecord): MeterState {
  return {
    ...INITIAL_METER,
    mode: m.mode,
    red: m.red ?? null,
    black: m.black ?? 'gnd',
    clampTarget: m.target ?? null,
  };
}
