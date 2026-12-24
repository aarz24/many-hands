import type { Post } from './types';

// Finds the neighbour's post that goes with yours: an offer for a need, and the
// other way round. It compares the English versions, which every translation passes
// through anyway, so the two of you can write in different languages. All of this
// happens on the phone.

// Things with more than one name, and what people do for each other. These are found
// anywhere in a message. The order matters: a wheelchair is not a chair.
const NAMES = Object.entries({
  // Only here so that nothing below mistakes them for something else.
  '': '(after|before|at|during|around|until|since|for|by) (breakfast|lunch|dinner)( ?time)?|(native|english) speaker|(hard|flash|usb|pen) drive' +
    '|(ironing|bread|cutting) board|waffle iron|pressure washer|dish ?washer|clothes (line|rack|hanger)|phone (number|call)|(call|on|by|answer) ((my|the|your) )?phone',
  sewing_machine: 'sewing machine',
  hair_dryer: '(hair|blow) ?dryer',
  washing_machine: 'washing machine|washer|laundry( machine)?|wash(ing)? ((my|our|the|some) )?clothe',
  pressure_cooker: 'pressure cook(er)?',
  rice_cooker: 'rice (cook(er)?|maker|steamer)',
  stove: 'stove|cooker|hob|hot ?plate',
  fridge: 'fridge|refrigerator',
  microwave: 'microwave( oven)?',
  kettle: 'kettle|tea ?pot',
  blender: 'blender|mixer|food processor',
  vacuum: 'vacuum( cleaner)?|hoover',
  iron: '((flat|steam|clothes) )?iron',
  fan: '(electric )?fan|ventilator',
  heater: 'heater|heating|radiator|fireplace',
  ladder: '(step ?)?ladder',
  drill: 'drill(ing machine)?',
  wrench: 'wrench|spanner|(english|adjustable) key',
  mower: '(lawn ?|grass )?mow(er|ing machine)|(grass|lawn|hedge|brush) (cutter|trimmer)|strimmer',
  shovel: 'shovel|spade',
  cart: 'wheel ?barrow|trolley|((hand|push|baggage) ?)?cart|hand ?truck',
  wheelchair: 'wheel ?chair',
  walking_frame: '(walking|zimmer) frame|rollator',
  car_seat: "((kid|child|children|baby)('?s'?)? )?(car|booster) seat|(child|baby) seat",
  stroller: "stroller|pram|push ?chair|buggy|baby (carriage|car|cart)|(kid|child|children)('?s'?)? cart?",
  high_chair: 'high ?chair',
  crib: 'cot|crib|cradle|bassinet|baby (bed|box)',
  nappy: 'nappy|nappie|diaper',
  toy: "toy|(kid|child|children)('?s'?)? game",
  book: "(text|story|school|children's) ?book",
  clothes: 'clothe|clothing|garment',
  coat: 'coat|jacket',
  sofa: 'sofa|couch|settee',
  motorbike: 'motor ?(bike|cycle)|scooter|moped',
  bicycle_pump: '((bi)?cycle|bike|tyre|tire|air|foot) (pump|bomb|blower)',
  water_pump: 'water pump',
  bicycle: 'bicycle|bike',
  van: 'van|truck|lorry|trailer',
  jump_leads: 'jump(er)? (lead|cable|start)',
  charger: '((mobile|(cell ?)?phone|laptop) )?charger|charging cable',
  power_bank: 'power ?bank',
  computer: 'laptop|computer|pc',
  phone: '((cell|smart|mobile) ?)?phone',
  extension_cord: '(electric(al|ity)? )?extension( (cord|cable|lead))?|power strip|cable (roll|reel)|electricity (link|connection)',
  printer: 'printer|print|printing|photo ?cop(y|ie|ier)',
  tv: 'tv|television',
  internet: 'wi-?fi|internet',
  torch: 'flash ?light|torch',
  gas: 'gas (cylinder|bottle|tank|tube|canister)|lpg',
  medicine: 'medicine|medication|pharmacy|prescription',
  baby_milk: 'formula( milk)?|(baby|powdered) milk|milk powder',
  seeds: 'seed|seedling|sapling',
  pet_food: '(dog|cat|pet|fish|bird) food',
  // What people do for each other.
  repair_electric: '(electronic|electrical|electric|household|home|kitchen|small) (item|thing|good|appliance|device|machine)|electronic|appliance|gadget',
  repair: "((fix|repair|mend)(ing)?|good at) ((a|the|your|any|some|all|old|broken|most|many) )*(thing|stuff|item|anything|everything|repair|fixing|repairing|mending)|broken (thing|stuff|item)|handy ?(man|person)|repair ?(man|person)",
  ride: '(a|free|any) (ride|lift)|(ride|lift) (to|home|back|from)|(can|could|will) drive|driver|by car' +
    '|(drive|take|get|drop|bring|accompany|pick up|picking up|pick) (me|you|him|her|them|us|people|anyone|(my|your) \\w+)( up)? (to|from) ((the|my|your) )?(\\w+ )?(doctor|clinic|hospital|health cent(er|re)|airport|station|school|market|mosque|church|office)' +
    '|(get|getting|go|going) to ((the|a|my) )?(\\w+ )?(doctor|clinic|hospital|health cent(er|re)|airport|station)',
  childcare: 'baby ?sit(ter|ting)?|child ?(care|minder|minding)|nanny|(look(ing)? after|watch(ing)?|mind(ing)?|car(e|ing) for|tak(e|ing) care of) ' +
    '((my|your|our|the|their|some|a|two|three|\\d|little|small|young|younger) )*(child|children|kid|baby|babie|toddler|son|daughter|grand(child|children|son|daughter)|little one)',
  pets: 'dog|cat|pet|puppy|puppie',
  plants: 'water(ing)? ((my|your|our|the) )?(plant|flower|garden)',
  meal: "soup|stew|curry|porridge|leftover|hungry|meal|food|nothing to eat|cooked|cook for|(i|i'll|can't|cannot|not) cook",
  moving: "(carry|carrying|lift|lifting|mov(e|ing)) ((a|the|my|some|your|heavy|big) )*(sofa|couch|wardrobe|cupboard|closet|furniture|box|boxe|thing|stuff|load|fridge|bed|mattress|table|piano|bag|cabinet|cement)" +
    "|mov(e|ing) (house|home|flat|apartment|in|out|day)|help(ing)? ((me|you|people|us) )?mov(e|ing)|(i'm|i am|we're|we are|i|we) mov(e|ed|ing)",
  homework: 'homework|tutor(ing)?|math|mathematics|school ?work|exam',
  paperwork: 'paperwork|form|translat(e|or|ion)|interpreter|(read|write|understand|fill in|fill out|help with) ((a|an|the|this|my|your|official) )*(letter|document|contract)|letter from',
  haircut: "hair ?cut|cut(ting)? (\\w+('s)? ){0,2}hair|barber|hairdresser",
  garden: 'gardening|garden|weeding',
  shopping: 'shopping|grocerie|grocery|errand|(super)?market',
  plumbing: 'plumber|plumbing|leak|leaking|leaky|tap|faucet|(blocked|clogged) (\\w+ )?(sink|toilet|drain)|pipe',
  electrician: 'electrician|electricity|wiring|(light|power|electric) (switch|socket|outlet)|fuse',
}).map(([thing, names]) => [thing, new RegExp(`(^|[^a-z])(${names})(e?s)?(?![a-z])`, 'g')] as const);

// Everything else is found where the name of a thing stands: "I have a trumpet", "My trumpet is broken".
const NAMED = new RegExp("(?:[.!?;:\\n]\\s*(?=(?:an?|the|my|our|some|any|one|two|three|four|five|six|\\d+) |(?:[a-z'-]+ ){1,4}(?:can be|is|are|for|to (?:give|lend|share|borrow)|needed|wanted|available)\\b)" +
  '|\\b(?:have|has|got|needs?|needed|wants?|wanted|borrow|lend(?:ing)?|loan|use|using|take|giv(?:e|ing)(?: away)?|shar(?:e|ing)|offer(?:ing)?|find|bring|buy|looking for' +
  "|teach(?:ing)?|learn(?:ing)?|play(?:ing)?|speak(?:ing)?|with(?= (?:an?|some|two) )|help(?:ing)? (?:\\w+ )?with|there(?:'s| is| are))\\b:?)(?=([^.!?;:\\n]*))", 'g');
const words = (list: string) => new Set(list.split(' '));

// What can stand in front of the name: "lend [me two old] trumpets".
const BEFORE = words('a an the some any my your our his her their its me you us him them someone somebody anyone anybody everyone people ' +
  'one two three four five six seven eight nine ten few several many much enough both another other every each ' +
  'old new big large small little good nice clean used unused spare extra free cheap whole full empty broken working own same different');

// Where the name stops: "a trumpet | for Saturday", "a trumpet | you can borrow".
const AFTER = words('for to that which who whose where when if because so but than as at on in by with without from of off until till since after before ' +
  "is are was were be been am do does did don't doesn't didn't isn't aren't wasn't won't can can't cannot could couldn't would will may might must should " +
  'has have had having got get broke broken stopped died left available ready free want wants need needs know see look like go come take make let try ' +
  "i you we they he she it me him us them this these those there here i'm i've i'll you're it's what how why " +
  'today tonight tomorrow now again soon still just also only already anymore over up down out back not no never please size');

// Names that don't tell which thing it is.
const VAGUE = words('person people man men woman women child children kid baby son daughter mother mom mum father dad parent grandmother grandma grandfather ' +
  'grandchild wife husband partner family friend neighbour neighbor brother sister uncle aunt boy girl name time day hour minute week weekend month year ' +
  'morning afternoon evening night monday tuesday wednesday thursday friday saturday sunday help hand favour favor question problem idea advice experience ' +
  'reason chance need offer money price work job way turn house home room flat apartment place space floor door street area city town village school hospital ' +
  'office shop party wedding birthday event thing stuff something anything nothing everything everyone nobody one lot bit kind type number care part rest look more');

// The same thing under another name, but only where a name stands. Elsewhere these mean other things too.
const ALIAS: Record<string, string> = {
  stair: 'ladder', staircase: 'ladder', desk: 'table', seat: 'chair', light: 'lamp', cardboard: 'box', game: 'toy', stroll: 'stroller', pump: 'bicycle_pump', shelve: 'shelf', boot: 'shoe', sneaker: 'shoe',
};

const single = (word: string) => word.replace(/'s?$/, '').replace(/ies$/, 'y').replace(/([cs]h|x|ss|at?o)es$/, '$1').replace(/([^su])s$/, '$1');

const known = new Map<string, string[]>();

/** What a message is about. "I need a ladder" and "I have two ladders" are about the same thing. */
export function things(english: string): string[] {
  const before = known.get(english);
  if (before) return before;
  const found = new Set<string>();
  let text = `.${english.toLowerCase().replace(/’/g, "'")}`
    .replace(/\b(lots?|pairs?|sets?|box|boxes|bags?|couple|bunch|packs?|bottles?|pieces?|kilos?|cups?|rolls?|plenty|one|some) of\b/g, '');
  for (const [thing, names] of NAMES) {
    text = text.replace(names, (_, start: string) => {
      if (thing) found.add(thing);
      return `${start}#`; // taken, so a sewing machine isn't found again as a machine
    });
  }
  for (const [, rest = ''] of text.matchAll(NAMED)) {
    for (const part of rest.split(/,|\/| and | or /)) {
      const said = part.trim().split(/\s+/);
      while (BEFORE.has(said[0]!) || /^\d+$/.test(said[0]!)) said.shift();
      const end = said.findIndex((word, at) => AFTER.has(word) || !/^[a-z][a-z'-]+$/.test(word) || (at > 0 && /(ing|ly)$/.test(word)));
      const phrase = end < 0 ? said : said.slice(0, end);
      if (/^(lessons?|class(es)?|teacher|course|player|practice)$/.test(phrase.at(-1) ?? '')) phrase.pop(); // "piano lessons"
      const name = single(phrase.at(-1) ?? '');
      if (name && !VAGUE.has(name)) found.add(ALIAS[name] ?? name);
    }
  }
  const list = [...found];
  known.set(english, list);
  return list;
}

const NOT_ELECTRIC = /clothing|jewellery|furniture|bicycle|toy/;

function about({ kind, lang, body, translations, item }: Pick<Post, 'kind' | 'lang' | 'body' | 'translations' | 'item'>) {
  const list = things((lang === 'en' ? body : translations?.en) ?? '');
  // Something broken goes with anyone who says they can fix things.
  return kind === 'need' && item ? [...list, 'repair', ...(NOT_ELECTRIC.test(item) ? [] : ['repair_electric'])] : list;
}

/** Open posts from neighbours that go with this one, in the order of the board. */
export function matches<T extends Post>(post: Post, board: T[]): T[] {
  if (post.status !== 'open') return [];
  const mine = about(post);
  if (!mine.length) return [];
  return board.filter((other) => other.kind !== post.kind && other.author !== post.author && other.status === 'open' && about(other).some((thing) => mine.includes(thing)));
}
