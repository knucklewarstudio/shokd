export const SCENARIOS = [
  {
    id: 'standard',
    name: 'Standard',
    blurb: 'Home Bases at 18 Capacity, 3 starting Voltage.',
    home: 18,
    startVoltage: 3,
    incomeBonus: 0,
  },
  {
    id: 'blitz',
    name: 'Blitz',
    blurb: 'Home Bases at 10 Capacity and 5 starting Voltage. Brutal and short.',
    home: 10,
    startVoltage: 5,
    incomeBonus: 1,
  },
  {
    id: 'fortress',
    name: 'Fortress',
    blurb: 'Home Bases at 26 Capacity, only 2 starting Voltage. Grind it out.',
    home: 26,
    startVoltage: 2,
    incomeBonus: 0,
  },
  {
    id: 'overload',
    name: 'Overload',
    blurb: 'Home Bases at 14 Capacity, but every turn pays +2 extra Voltage.',
    home: 14,
    startVoltage: 4,
    incomeBonus: 2,
  },
];

export const SCENARIO_IDS = SCENARIOS.map((scenario) => scenario.id);

export const SCENARIO_LABELS = SCENARIOS.reduce(
  (acc, scenario) => ({ ...acc, [scenario.id]: scenario.name }),
  {}
);

export const DEFAULT_SCENARIO = 'standard';

export const scenarioById = (id) => SCENARIOS.find((scenario) => scenario.id === id) || SCENARIOS[0];