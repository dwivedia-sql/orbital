/**
 * The contract every mission fills in.
 *
 * The engine (meter, solver, scoring, field notes, the mission store) only
 * knows these shapes. A mission is a folder that provides a
 * MissionDefinition: its circuit, its faults, and the words it teaches with.
 * Adding a mission means adding a folder and one line in the registry.
 */
import type { Netlist, NodeId, ProtectionEvent, Solution } from '../simulation/circuit';
import type { PartKind } from './engine/parts';

export type { NodeId };

/** Every playable mission, in the order Mission Control lists them. */
export type MissionId = 'power-failure' | 'thermal-control';

/** A place in the circuit where one part sits, like 'F2' or 'R_LIM'. */
export type SlotId = string;

// ---------- Station ----------

export interface LoadSpec {
  system: string;
  minVolts: number;
  maxVolts: number;
  nominalVolts: number;
  /** Name on the room's status lists, e.g. "CO₂ scrubber". */
  statusLabel: string;
  /** Name on the power panel's equipment pills, e.g. "CO₂ fan". */
  panelLabel: string;
  /**
   * The relay a controller uses to switch this load. While the relay is
   * open and power is waiting at its contacts, the load is on standby,
   * not broken.
   */
  controlledBy?: SlotId;
}

export interface SlotInfo {
  id: SlotId;
  tag: string;
  name: string;
  role: string;
  terminals: [NodeId, NodeId];
  /** Part family the slot accepts, or null when not field-serviceable. */
  partKind: PartKind | null;
  /** The part the station was built with. */
  nominalPartId: string | null;
  load?: LoadSpec;
  /** Ampacity of the wiring a fuse protects. A larger fuse is a code violation. */
  harnessRatingAmps?: number;
}

export interface TestPoint {
  id: NodeId;
  label: string;
  description: string;
}

/** Hidden degradation applied to one slot by a fault scenario. */
export interface FaultOverride {
  ohms?: number;
  contactOhms?: number;
  open?: boolean;
  /** Multiplies the part's resistance: a sensor that drifted as it aged. */
  scale?: number;
}

/** Everything about the station that can change during a mission. */
export interface StationConfig {
  installed: Partial<Record<SlotId, string>>;
  switches: Record<SlotId, boolean>;
  connectors: Record<SlotId, boolean>;
  blownFuses: SlotId[];
  faults: Partial<Record<SlotId, FaultOverride>>;
}

/**
 * The air in the control room. Every mission happens in the same room, so
 * its screens always show both; each mission decides how they change.
 */
export interface CabinAir {
  co2ppm: number;
  tempC: number;
}

/**
 * A sensor read by a controller. The controller never sees the room
 * directly: it works the value out from voltages in the circuit, so a
 * fault in the wiring makes it believe the wrong thing.
 */
export interface SensorSpec {
  id: string;
  /** "Thermostat", as the room's screens name it. */
  label: string;
  unit: string;
  /** What the controller reads from the circuit, or null when the signal is out of range (an open or shorted sensor, or no power). */
  reads(solution: Solution): number | null;
  /** What it should read: the real value in the room. */
  truth(air: CabinAir): number;
  /** How far the reading may be from the truth and still count as accurate. */
  tolerance: number;
}

/**
 * A thermostat: closes a relay when its sensor reads high and opens it
 * again once the reading falls, with a gap between the two so the relay
 * does not chatter. With no valid reading it opens the relay.
 */
export interface ControllerSpec {
  /** A slot that is not in switchIds: the controller works it, not the player. */
  relay: SlotId;
  sensor: string;
  onAbove: number;
  offBelow: number;
}

export interface StationDefinition {
  slots: Record<SlotId, SlotInfo>;
  /** Every slot, in the order lists and searches visit them. */
  slotOrder: SlotId[];
  loadIds: SlotId[];
  switchIds: SlotId[];
  connectorIds: SlotId[];
  fuseIds: SlotId[];
  testPoints: TestPoint[];
  /** The breaker that de-energizes the whole panel. Parts are only replaced with it off. */
  mainBreaker: SlotId;
  supplyVolts: number;
  batteryInternalOhms: number;
  /** Nodes the status screens read: the battery terminal and the main bus. */
  nodes: { battery: NodeId; bus: NodeId };
  /** The branch the mission is about, as the room's status screens show it. */
  branch: {
    node: NodeId;
    /** "Habitat bus" */
    name: string;
    /** "HAB BUS", for the small console screens. */
    screenName: string;
    /** The healthy range, in volts. */
    okVolts: [number, number];
  };
  /** Part ids in this station's spare parts locker. */
  locker: string[];
  sensors?: SensorSpec[];
  controllers?: ControllerSpec[];
  nominalConfig(): StationConfig;
  buildNetlist(config: StationConfig, air: CabinAir): Netlist;
}

// ---------- Simulation results ----------

/** 'standby': a controller has switched the load off on purpose. It counts as working. */
export type LoadState = 'offline' | 'standby' | 'undervoltage' | 'nominal' | 'overvoltage';

export interface LoadStatus {
  id: SlotId;
  volts: number;
  amps: number;
  watts: number;
  /** Delivered power relative to rated power. Drives lighting and fan speed in 3D. */
  powerRatio: number;
  state: LoadState;
}

export interface ProtectionViolation {
  slot: SlotId;
  fuseAmps: number;
  harnessAmps: number;
}

export interface SensorStatus {
  id: string;
  /** What the controller reads; null when the signal is out of range. */
  value: number | null;
  truth: number;
  accurate: boolean;
}

export interface StationStatus {
  batteryVolts: number;
  busVolts: number;
  /** Voltage at the station's branch node (see StationDefinition.branch). */
  branchVolts: number;
  totalAmps: number;
  loads: Record<SlotId, LoadStatus>;
  /** Empty for a station without sensors. */
  sensors: Record<string, SensorStatus>;
  violations: ProtectionViolation[];
  /** True while the main breaker connects the battery to the panel. */
  energized: boolean;
  /** Every load working (or on standby), every fuse correctly sized, every sensor reading true. */
  restored: boolean;
}

export interface StationSnapshot {
  config: StationConfig;
  netlist: Netlist;
  solution: Solution;
  status: StationStatus;
  /** The cabin air the circuit was solved for. Sensors depend on it. */
  air: CabinAir;
  /** Fuses that blew as a consequence of this configuration change. */
  events: ProtectionEvent[];
}

// ---------- Faults ----------

export interface FaultScenario {
  id: string;
  slot: SlotId;
  override: FaultOverride;
  title: string;
  /** What physically went wrong, revealed only in the debrief. */
  failureMode: string;
  /** Elements in series with the fault: a clamp reading on any of them shows the fault current. */
  seriesPath: string[];
  /** Where to look, for the second-tier hint. Narrows the search without naming the part. */
  hintRegion: string;
  /**
   * 'short': the part has almost no resistance, so it draws far too much
   * current and blows the fuse that protects it. Its symptom (a blown fuse)
   * is not where the fault is, and measuring voltage across it shows 0 V,
   * so "find the biggest reading" does not work: the player has to ask why
   * the fuse blew and test resistance with the power off.
   */
  kind?: 'short';
  /** The cabin air this fault leaves behind, when it differs from the mission's usual start. */
  startAir?: Partial<CabinAir>;
}

// ---------- The player's record ----------

export interface MeasurementRecord {
  seq: number;
  atMs: number;
  mode: 'voltage' | 'current' | 'resistance';
  red?: NodeId;
  black?: NodeId;
  target?: string;
  /** null means the ohmmeter read OL (open). */
  value: number | null;
  stationRestored: boolean;
  /** Whether the main breaker was on. Readings taken with the power off say little about a fault. */
  energized?: boolean;
}

/**
 * fix:            the faulty slot received its correct part.
 * incorrect-part: any slot received a part other than its specified one.
 * unnecessary:    a healthy, correctly fitted slot was replaced anyway.
 * repair:         undoing earlier damage (a blown fuse or wrong part) on a
 *                 non-faulty slot. Not penalized: the mistake that caused
 *                 it was already counted.
 */
export type InterventionKind = 'fix' | 'incorrect-part' | 'unnecessary' | 'repair';

export interface InterventionRecord {
  atMs: number;
  slot: SlotId;
  partId: string;
  kind: InterventionKind;
  /** A replacement fuse that blew again because the fault that blew it was still there. */
  blewAgain?: boolean;
}

export interface ScoreLine {
  id: 'restoration' | 'diagnosis' | 'evidence' | 'verification' | 'efficiency';
  label: string;
  rule: string;
  earned: number;
  max: number;
  detail: string;
}

export interface ScoreReport {
  lines: ScoreLine[];
  total: number;
  max: number;
  rating: 'Exemplary' | 'Proficient' | 'Developing' | 'Needs review';
}

// ---------- Teaching ----------

export interface Objective {
  id: string;
  text: string;
  done: boolean;
}

export interface ObjectiveInputs {
  panelVisited: boolean;
  lockedOut: boolean;
  measurements: MeasurementRecord[];
  interventions: InterventionRecord[];
  status: StationStatus;
  restoredSinceMs: number | null;
}

export interface Hint {
  /** Stable id: asking again at the same step shows the same hint for free. */
  id: string;
  text: string;
}

export interface HintInputs extends ObjectiveInputs {
  scenario: FaultScenario;
  config: StationConfig;
  /** Ids of hints already shown, so a second request can go one level deeper. */
  hintsUsed: string[];
}

/**
 * Field notes: short explanations delivered at the moment they are
 * relevant. Each note fires once per mission. Notes describe what the
 * student just observed; none of them name the faulty component.
 */
export interface Insight {
  id: string;
  tone: 'concept' | 'caution' | 'success';
  title: string;
  body: string;
  formula?: string;
}

export type MissionEvent =
  | { type: 'measurement'; record: MeasurementRecord; history: MeasurementRecord[] }
  | { type: 'ohms-live' }
  | { type: 'switch'; slot: SlotId; closed: boolean }
  | { type: 'connector'; slot: SlotId; connected: boolean }
  | { type: 'service-blocked'; slot: SlotId }
  | { type: 'replaced'; slot: SlotId; kind: InterventionKind }
  | { type: 'fuse-blown'; event: ProtectionEvent }
  | { type: 'fuse-blew-again'; slot: SlotId }
  | { type: 'status'; prev: StationStatus; next: StationStatus };

export interface CheckOption {
  label: string;
  correct: boolean;
  /** Shown after the player picks this option. */
  why: string;
}

/** A question the walkthrough asks before the player acts (predict, observe, explain). */
export interface UnderstandingCheck {
  id: string;
  prompt: string;
  options: CheckOption[];
}

/** One part drawn in a transfer question's diagram, with the reading measured across it. */
export interface DiagramPart {
  label: string;
  symbol: 'box' | 'bulb' | 'fan';
  reading?: string;
  /** For lamps: drawn glowing when lit. */
  lit?: boolean;
}

/** A circuit the player has never seen, asked on the results page. */
export interface TransferQuestion {
  id: string;
  setup: string;
  prompt: string;
  diagram:
    | { kind: 'series'; battery: string; top: [DiagramPart, DiagramPart]; bottom: DiagramPart }
    | { kind: 'parallel'; battery: string; branches: [DiagramPart, DiagramPart] };
  options: CheckOption[];
}

export interface LoadChange {
  id: SlotId;
  tag: string;
  voltsBefore: number;
  voltsAfter: number;
  wattsBefore: number;
  wattsAfter: number;
}

export interface RepairExplanation {
  faultTag: string;
  /** Effective resistance of the faulty part before repair; Infinity for an open. */
  ohmsBefore: number;
  ohmsAfter: number;
  ampsBefore: number;
  ampsAfter: number;
  dropBefore: number;
  dropAfter: number;
  loads: LoadChange[];
  paragraphs: string[];
  /** Replaces "X V dropped" under the before value when voltage drop is not the story (a short). */
  beforeNote?: string;
  /** Replaces "X V dropped" under the after value, the same way. */
  afterNote?: string;
  /** The formulas under the explanation, when Ohm's law and series resistance are not the whole story. */
  formula?: string;
  /** Extra before and after rows for the results table, such as what a sensor read. */
  readings?: { label: string; before: string; after: string }[];
}

export interface ConceptCheck {
  name: string;
  demonstrated: boolean;
  how: string;
}

// ---------- The power panel diagram ----------

export type SymbolKind =
  | 'battery' | 'breaker' | 'switch' | 'relay' | 'fuse' | 'resistor' | 'thermistor'
  | 'connector' | 'lamp' | 'motor' | 'pump' | 'comms';

/** One part on the diagram, centred at (x, y) in diagram units. */
export interface SchematicPart {
  id: SlotId;
  x: number;
  y: number;
  orient: 'h' | 'v';
  len: number;
  symbol: SymbolKind;
}

export interface TestPointPos {
  id: NodeId;
  x: number;
  y: number;
  caption?: string;
}

/**
 * Each wire is drawn in the direction conventional current flows when the
 * circuit is healthy, and carries the signed sum of the element currents
 * listed, so the animation shows current splitting at junctions.
 */
export interface Wire {
  points: [number, number][];
  current: [string, number][];
}

/** A controller on the diagram: a box showing what its sensor reads, joined to the circuit by dashed signal lines. */
export interface SchematicController {
  sensor: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  links: [number, number][][];
}

/** The ladder diagram the power panel draws, in a 1240 × 520 space (see engine/diagram.ts). */
export interface SchematicLayout {
  parts: SchematicPart[];
  testPoints: TestPointPos[];
  wires: Wire[];
  junctions: [number, number][];
  controllers?: SchematicController[];
}

// ---------- The mission ----------

export interface MissionBriefing {
  /** Mission Control's alarm chip, e.g. "Power failure". */
  alertChip: string;
  /** The situation, for Mission Control. */
  alert: string;
  /** What the player has to do, in one sentence. */
  goal: string;
  /** "6–12 minutes · Beginner · Ages 14+" */
  meta: string;
  /** The briefing screen's opening paragraph. It holds for every fault the mission can draw. */
  story: string;
  steps: string[];
  /** The circuit ideas the mission practices, as Mission Control's chips. */
  concepts: string[];
}

export interface MissionDefinition {
  id: MissionId;
  /** "01", shown as "Mission 01". */
  number: string;
  title: string;
  station: StationDefinition;
  /** The power panel's diagram of the station. */
  schematic: SchematicLayout;
  /** How Mission Control and the briefing describe the mission. */
  briefing: MissionBriefing;
  /** The results page's kicker once the station works, such as "Power restored". */
  successChip: string;
  /** The first line of the results, once the station works: what is running again. */
  successLine: string;

  scenarios: FaultScenario[];
  /** The fixed fault used in Learn mode, so every demo runs the same way. */
  presentationScenarioId: string;

  initialAir: CabinAir;
  /** How the cabin air changes over dtSec seconds, given what the station is doing. */
  tickAir(air: CabinAir, snap: StationSnapshot, dtSec: number): CabinAir;

  /** The work order: the troubleshooting method as a checklist, never the answer. */
  workOrder(i: ObjectiveInputs): Objective[];
  /**
   * How to do this mission's own work-order steps once the power panel is
   * open, keyed by objective id ('verify-off' is the verify step with the
   * power still off). {click} becomes "Click" or "Click V on the meter, then
   * click"; {withV} becomes "Click" or "With the meter on V, click".
   * Never names the broken part.
   */
  panelHow: Record<string, string>;
  nextHint(i: HintInputs): Hint;
  insights(event: MissionEvent, snap: StationSnapshot): Insight[];

  /** A live reading, after the fix, that proves the fix worked. */
  verifies(m: MeasurementRecord): boolean;
  /** The verification score rule, in the player's words. */
  verifyRule: string;

  checks: Record<string, UnderstandingCheck>;
  transfer: TransferQuestion[];
  explainRepair(initial: StationSnapshot, final: StationSnapshot, scenario: FaultScenario): RepairExplanation;
  conceptsDemonstrated(measurements: MeasurementRecord[], firedInsights: string[], report: ScoreReport): ConceptCheck[];
}
