// Works out which household item someone says is broken, so the app can show how
// often that item gets fixed. Reads the English version of the message, which
// every translation passes through anyway.
//
// Keys match src/packs/repair/stats.json. Order matters: specific before general.
const ITEMS = Object.entries({
  coffee_maker: 'coffee (maker|machine|pot)|espresso (maker|machine)',
  sewing_machine: 'sewing machine',
  small_kitchen: 'rice cook(er)?|pressure cooker|air ?fryer|waffle (maker|iron)',
  washing_machine: 'washing machine|washer|dishwasher|tumble dryer|fridge|refrigerator|freezer|microwave|oven|stove|cooker',
  hair_dryer: '(hair|blow) ?dryer',
  shaver: 'shaver|razor|hair straightener|hair clipper|electric toothbrush',
  kettle: 'kettle|water boiler|teapot',
  toaster: 'toaster|toast machine',
  blender: 'blender|mixer|food processor|juicer',
  vacuum: 'vacuum|hoover',
  iron: 'iron',
  laptop: 'laptop|notebook computer',
  tablet: 'tablet|ipad',
  camera: 'camera',
  console: '(games?|gaming) console|playstation|xbox|nintendo',
  phone: '(smart|cell ?)?phone|mobile',
  printer: 'printer',
  headphones: 'headphone|earphone|earbud|headset',
  hifi: 'speaker|record player|turntable|stereo|amplifier|cd player',
  radio: 'radio',
  tv: 'tv|television|monitor',
  computer: 'computer|pc',
  fan: 'fan',
  lamp: 'lamp|(desk|night) ?light',
  clock: 'clock|watch(?! (me|him|her|them|my|our|the|over))',
  power_tool: 'power tool|drill|power saw|sander',
  toy: 'toy',
  bicycle: 'bicycle|bike',
  clothing: 'clothe|clothing|jacket|coat|trouser|jean|shirt|dress|zip|zipper|bag|backpack|shoe|boot',
  jewellery: 'jewell?ery|necklace|bracelet|earring',
  furniture: 'chair|table|furniture|stool|drawer|wardrobe|shelf',
}).map(([item, words]) => [item, new RegExp(`\\b(${words})s?\\b`)]);

const BROKEN = /\b(broke|broken|breaks?|fix|fixed|fixing|repair\w*|mend\w*|(is|are) ?n[o']t working|(does|do|did) ?n[o']t (work|turn|start|charge|open)|ha(s|ve)n't turned on|(stopped|no longer) work\w*|(won'?t|wouldn't) (turn|switch|start|charge|open|work|boot)|gone bad|damaged|died|dead|faulty|torn|cracked|ruined|failed|out of order|crashed)\b/;
// Asks for another one: "Can I borrow a drill to fix my shelf?" is not about a broken drill.
const BORROWING = /\b(borrow|lend|loan)|\bany(one|body) (have|has|got)\b(?! (any |some |the )?(time|experience)\b)/;

/** @param from the language it was written in */
export function brokenItem(english, from) {
  let text = String(english ?? '').toLowerCase().replace(/’/g, "'");
  // Arabic has one word for kettle and boiler. At home it nearly always means the kettle.
  if (from === 'ar') text = text.replace(/\bboiler/g, 'kettle');
  // One by one: in "My rice cooker won't turn on. Can anyone lend one?" only the second is about borrowing.
  const sentences = (text.match(/[^.!?]+/g) ?? []).filter((sentence) => !BORROWING.test(sentence));
  const broken = sentences.filter((sentence) => BROKEN.test(sentence));
  if (!broken.length) return '';
  const itemIn = (some) => ITEMS.find(([, pattern]) => some.some((sentence) => pattern.test(sentence)))?.[0];
  return itemIn(broken) ?? itemIn(sentences) ?? ''; // "I have a sewing machine. It is broken."
}

export const ITEM_KEYS = ITEMS.map(([key]) => key);
