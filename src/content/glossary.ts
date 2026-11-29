/**
 * Plain-English definitions for the terms students meet in Mission 01.
 * Written for a 9th grader: one idea per entry, with an example from the
 * station where it helps. `match` lists the phrasings to underline in text.
 */
export interface GlossaryEntry {
  id: string;
  term: string;
  match: string[];
  definition: string;
  example?: string;
}

export const GLOSSARY: GlossaryEntry[] = [
  {
    id: 'voltage',
    term: 'Voltage (V)',
    match: ['voltage', 'potential'],
    definition: 'The electrical “push” between two points, measured in volts. It is always a difference: a voltmeter compares two points.',
    example: 'The main bus sits about 27.9 V above ground.',
  },
  {
    id: 'voltage-drop',
    term: 'Voltage drop',
    match: ['voltage drop', 'drops almost no voltage', 'drop'],
    definition: 'How much voltage is used up across one component. Components with more resistance drop more voltage.',
    example: 'A healthy fuse drops a few millivolts. A faulty part can drop almost all of it.',
  },
  {
    id: 'current',
    term: 'Current (A)',
    match: ['current'],
    definition: 'The flow of electric charge, measured in amperes (amps). Current needs a complete loop to flow.',
    example: 'The lighting array draws about 2 A when it is working.',
  },
  {
    id: 'resistance',
    term: 'Resistance (Ω)',
    match: ['resistance'],
    definition: 'How strongly something opposes current, measured in ohms. Wires and closed switches have almost none; resistors have a set amount.',
  },
  {
    id: 'ohms-law',
    term: 'Ohm’s law',
    match: ['Ohm’s law', "Ohm's law"],
    definition: 'Voltage = current × resistance (V = I × R). If you know any two, you can calculate the third.',
    example: '24.4 V across a part carrying 0.52 A means R = 24.4 ÷ 0.52 = 47 Ω.',
  },
  {
    id: 'power',
    term: 'Power (W)',
    match: ['power'],
    definition: 'How fast energy is used, measured in watts. Power = voltage × current (P = V × I).',
  },
  {
    id: 'series',
    term: 'Series',
    match: ['series'],
    definition: 'Components connected one after another in a single path. The same current flows through all of them, and their resistances add up.',
  },
  {
    id: 'parallel',
    term: 'Parallel',
    match: ['parallel'],
    definition: 'Components connected side by side across the same two points. Each branch gets the same voltage, and the current splits between them.',
    example: 'The lighting array and the scrubber fan are in parallel on the habitat bus.',
  },
  {
    id: 'continuity',
    term: 'Continuity',
    match: ['continuity'],
    definition: 'Whether there is a complete, unbroken path for current to flow. No continuity means no current.',
  },
  {
    id: 'open',
    term: 'Open circuit',
    match: ['open circuit', 'an open'],
    definition: 'A break in the path, like a blown fuse, an open switch or an unplugged connector. No current flows, and the full supply voltage appears across the break.',
  },
  {
    id: 'conductor',
    term: 'Conductor',
    match: ['conductor'],
    definition: 'Anything that lets current flow easily, such as a wire, a closed switch or a good connector.',
  },
  {
    id: 'bus',
    term: 'Bus',
    match: ['main bus', 'habitat bus'],
    definition: 'A shared connection that feeds several branches at once, like a power strip.',
  },
  {
    id: 'ground',
    term: 'Ground',
    match: ['ground', 'return wire'],
    definition: 'The 0 V reference point. Current returns to the battery through it, and voltages are usually measured against it.',
  },
  {
    id: 'test-point',
    term: 'Test point',
    match: ['test point'],
    definition: 'A labeled spot in the circuit where you can touch a meter probe. Points 1 to 9 are marked on the diagram.',
  },
  {
    id: 'fuse',
    term: 'Fuse',
    match: ['fuse'],
    definition: 'A safety part with a thin wire that melts if too much current flows, opening the circuit before the wiring overheats.',
  },
  {
    id: 'breaker',
    term: 'Circuit breaker',
    match: ['breaker'],
    definition: 'A switch that can cut power to a whole circuit. The main breaker disconnects the whole panel from the battery.',
  },
  {
    id: 'lockout',
    term: 'Lockout / tagout',
    match: ['lockout / tagout', 'lockout', 'lock out'],
    definition: 'The safety rule of switching off and locking a circuit before working on it, so nobody can turn it back on while your hands are inside.',
  },
  {
    id: 'dropping-resistor',
    term: 'Dropping resistor',
    match: ['dropping resistor'],
    definition: 'A resistor placed in series to use up some voltage on purpose, so the parts after it receive a lower voltage.',
    example: 'The resistor drops the 28 V bus to the 24 V the habitat equipment needs.',
  },
  {
    id: 'connector',
    term: 'Connector',
    match: ['connector'],
    definition: 'A plug and socket that join two sections of wiring. Corroded pins can add unwanted resistance.',
  },
  {
    id: 'internal-resistance',
    term: 'Internal resistance',
    match: ['internal resistance'],
    definition: 'A small resistance inside every battery. It wastes a little voltage whenever current flows, so a loaded battery reads slightly below its rated voltage.',
  },
  {
    id: 'multimeter',
    term: 'Multimeter',
    match: ['multimeter', 'voltmeter'],
    definition: 'A handheld meter that measures voltage, current and resistance. Set the dial to the quantity you want, then place the probes.',
  },
  {
    id: 'clamp',
    term: 'Clamp meter',
    match: ['clamp meter', 'clamp'],
    definition: 'A meter with jaws that close around a wire and measure the current through it from its magnetic field, without cutting the wire.',
  },
  {
    id: 'ohmmeter',
    term: 'Ohmmeter',
    match: ['ohmmeter'],
    definition: 'The resistance setting of a multimeter. It sends its own tiny test current, so the circuit must be switched off first.',
  },
  {
    id: 'kvl',
    term: 'Kirchhoff’s voltage law',
    match: ['Kirchhoff’s voltage law', "Kirchhoff's voltage law"],
    definition: 'Around any closed loop, the voltage drops add up to the supply voltage. No voltage disappears.',
  },
  {
    id: 'kcl',
    term: 'Kirchhoff’s current law',
    match: ['Kirchhoff’s current law', "Kirchhoff's current law"],
    definition: 'The current flowing into a junction equals the current flowing out. When the path splits, the branch currents add up to the total.',
  },
  {
    id: 'undervoltage',
    term: 'Undervoltage',
    match: ['undervoltage'],
    definition: 'A device is getting less voltage than it needs to work properly. Lights dim, motors stall.',
  },
  {
    id: 'overvoltage',
    term: 'Overvoltage',
    match: ['overvoltage'],
    definition: 'A device is getting more voltage than it is rated for, which can overheat or damage it.',
  },
  {
    id: 'conventional-current',
    term: 'Conventional current',
    match: ['conventional current'],
    definition: 'The standard direction for drawing current: from the battery’s + terminal, around the circuit, back to −. (Electrons actually move the other way.)',
  },
];
