import { registerCards } from './cards';

export const HOLIDAY_SET = 'holiday';

/** The holiday event's cards. Every one is crate-only until it is pulled. */
export const HOLIDAY_CARDS = [
  {
    id: 'holiday_snowdrift',
    name: 'Snowdrift',
    type: 'Unit',
    cost: 2,
    amp: 1,
    cap: 3,
    bonus: 0,
    props: ['Barrier'],
    text: 'Every hit against this Unit is reduced by 1 Amperage.',
    set: HOLIDAY_SET,
  },
  {
    id: 'holiday_giftgolem',
    name: 'Gift Golem',
    type: 'Unit',
    cost: 4,
    amp: 3,
    cap: 4,
    bonus: 0,
    props: ['Fuse'],
    text: 'When this Unit is Overloaded its owner gains 3 Voltage.',
    set: HOLIDAY_SET,
  },
  {
    id: 'holiday_yeulturbine',
    name: 'Yule Turbine',
    type: 'Generator',
    cost: 3,
    amp: 0,
    cap: 0,
    bonus: 2,
    props: [],
    text: 'A Generator that adds 2 Voltage each turn.',
    set: HOLIDAY_SET,
  },
  {
    id: 'holiday_silentnight',
    name: 'Silent Night',
    type: 'Command',
    cost: 3,
    amp: 0,
    cap: 0,
    bonus: 0,
    props: [],
    effect: 'weaken',
    amount: 2,
    text: 'Target enemy Unit loses 2 Amperage until its next turn.',
    set: HOLIDAY_SET,
  },
  {
    id: 'holiday_starofwonder',
    name: 'Star of Wonder',
    type: 'Infrastructure',
    cost: 5,
    amp: 0,
    cap: 8,
    bonus: 0,
    props: ['Conductor'],
    text: 'Adjacent enemy Units can only attack Units with Conductor while this stands.',
    set: HOLIDAY_SET,
  },
  {
    id: 'holiday_candycane',
    name: 'Candy Cane',
    type: 'Unit',
    cost: 3,
    amp: 2,
    cap: 3,
    bonus: 0,
    props: ['Barrier'],
    text: 'Every hit against this Unit is reduced by 1 Amperage.',
    set: HOLIDAY_SET,
  },
  {
    id: 'holiday_icebreaker',
    name: 'Icebreaker',
    type: 'Unit',
    cost: 4,
    amp: 3,
    cap: 3,
    bonus: 0,
    props: ['Grounded'],
    text: 'Its attacks ignore Insulated.',
    set: HOLIDAY_SET,
  },
  {
    id: 'holiday_snowball',
    name: 'Snowball Barrage',
    type: 'Command',
    cost: 3,
    amp: 0,
    cap: 0,
    bonus: 0,
    props: [],
    effect: 'damage',
    amount: 3,
    text: 'Deal 3 Amperage to an enemy object anywhere on the Grid.',
    set: HOLIDAY_SET,
  },
  {
    id: 'holiday_mistletoe',
    name: 'Mistletoe',
    type: 'Command',
    cost: 2,
    amp: 0,
    cap: 0,
    bonus: 0,
    props: [],
    effect: 'weaken',
    amount: 1,
    text: 'An enemy Unit loses 1 Amperage until its next turn.',
    set: HOLIDAY_SET,
  },
  {
    id: 'holiday_evergreen',
    name: 'Evergreen Bastion',
    type: 'Infrastructure',
    cost: 4,
    amp: 2,
    cap: 5,
    bonus: 0,
    props: ['Insulated'],
    text: 'An immobile defensive structure that halves incoming Amperage.',
    set: HOLIDAY_SET,
  },
];

/** The crate that only appears while the holiday theme is on. */
export const HOLIDAY_CRATE = {
  id: 'holiday',
  name: 'Holiday crate',
  cost: 150,
  pulls: 2,
  set: HOLIDAY_SET,
  blurb: 'Two cards from the holiday set — only while the holiday event is live.',
};

let registered = false;

/** Puts the holiday cards in the live catalogue once per session. */
export function ensureHolidayCards() {
  if (registered) return;
  registered = true;
  registerCards(HOLIDAY_CARDS);
}
