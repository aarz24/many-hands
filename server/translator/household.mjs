// Some English words mean two things. Among neighbours it is nearly always the one at
// home, but the models can't know that: "my fan died" became "my admirers passed away"
// in Indonesian. So before English goes on to another language, such words are swapped
// for ones that can only mean the thing at home. Nobody gets to see that wording.
// People who read English see what was written.

const SMALL_ONES = 'kids?|child|children|baby|babies|toddlers?|sons?|daughters?|grandkids?|grandchild|grandchildren|twins|dogs?|cats?|puppy|pets?|chickens|rabbits?';
const OWN = "(?:my|your|our|his|her|their|the|a|some|someone's|two|three)(?: (?!and\\b)[\\w'-]+)?";
const MACHINE = 'fans?|irons?|phone|laptop|computer|tablet|tv|television|radio|fridge|refrigerator|freezer|heater|kettle|washing machine|machine|microwave|oven|stove|cooker|blender|mixer|' +
  'lamp|lights?|bulb|printer|router|wi-?fi|mower|drill|vacuum(?: cleaner)?|pump|dryer|charger|battery|batteries|car|motorbike|scooter|speakers?|camera|air conditioner|ac';

const CLEARER = [
  // Machines don't pass away.
  [`(?<=\\b(?:${MACHINE}))(?: has| have)?(?: just| suddenly)* died`, ' stopped working'],
  [`(?<=\\b(?:${MACHINE}) (?:is|are) )(?:completely )?dead`, 'not working'],
  ["(?<!(?:big|huge|biggest|football|soccer|music|sports?|electric|ceiling|table|standing|computer) )\\bfan(?=s?\\b(?! (?:of|club|base|page)\\b))", 'electric fan'],
  ["(?<=\\b(?:an?|my|your|our|the|any|spare|old|new|extra|two|steam|clothes|borrow|have) )(?:steam |clothes )?iron(?=s?\\b(?! (?:gate|fence|bar|rod|sheet|roof|pipe|pan|pot|door|tablet|supplement|pill|and steel)))", 'electric iron'],
  ['power drill(?=s?\\b)', 'electric drill'],
  ['torch(?=(?:es)?\\b)', 'flashlight'],
  ['flashlightes', 'flashlights'],
  ["(?<=\\b(?:my|your|our|the|a|kitchen|bathroom|leaky|leaking|dripping|broken|water) )(?:water )?tap(?=s?\\b(?! (?:dance|on|the|to)\\b))", 'faucet'],
  ['jump(?:er)? (?:leads|cables)|jump leads', 'jumper cables'],
  ['moving boxes', 'cardboard boxes'],
  ['(?<=\\b(?:two|three|four|five|six|seven|\\d) )free(?= seats?\\b)', 'empty'],
  ['(?<=\\b(?:toilet|sink|drain|pipe|shower|gutter|lavatory)s? (?:is|are|got|gets|has been) (?:completely |badly )?)blocked', 'clogged'],
  ['\\bblocked(?= (?:\\w+ )?(?:toilet|sink|drain|pipe|shower|gutter)s?\\b)', 'clogged'],

  // What people do for each other.
  [`\\b(?:watch|mind)(?= (?:after )?${OWN} (?:${SMALL_ONES})\\b)`, 'look after'],
  [`\\b(?:watching|minding)(?= ${OWN} (?:${SMALL_ONES})\\b)`, 'looking after'],
  [`\\bwalk(?= ${OWN} dogs?\\b)`, 'take for a walk'],
  ['(?<=\\b(?:need|needs|needed|want|wants|lend|give|use|with) (?:you |me |us )?)a hand(?! (?:drill|saw|mixer|pump|cart|truck|towel))(?: with(?= \\w+ing\\b))?', 'help'],
].map(([words, clearer]) => [new RegExp(words, 'gi'), clearer]);

const like = (model, words) => (/^\p{Lu}/u.test(model) ? words[0].toUpperCase() + words.slice(1) : words);

/** The same message in words with one meaning, for the next model. */
export function clearer(english) {
  let text = english;
  for (const [words, better] of CLEARER) text = text.replace(words, (said) => like(said, better));
  return text
    .replace(/\btake for a walk ((?:[\w'-]+ ){0,2}dogs?)\b/gi, (said, dog) => like(said, `take ${dog} for a walk`))
    .replace(/\ba(?= e(?:lectric|mpty)\b)/gi, (a) => `${a}n`);
}

// What still comes out wrong: when the English says one thing, this is not the word for it.
const NOT_THAT = {
  id: [
    [/electric fan/i, /(?:penggemar|fans?|kipas)(?: angin)?(?: (?:listrik|elektrik))?(?=(?:ku|mu|nya)?(?!\p{L}))/giu, 'kipas angin'],
    [/electric iron/i, /(?:besi|setrika)(?: (?:listrik|elektrik))?(?=(?:ku|mu|nya)?(?!\p{L}))/giu, 'setrika'],
    [/\bstoves?\b/i, /kompi(?=(?:ku|mu|nya)?(?!\p{L}))/giu, 'kompor'],
    [/\blights?\b/i, /cahaya(?=(?:ku|mu|nya)?(?!\p{L}))/giu, 'lampu'],
    [new RegExp(`\\b(?:${MACHINE}) stopped working`, 'i'), /berhenti (?:bekerja|berfungsi)/giu, 'mati'],
    [/\bflat t[iy]re/i, /(?<=(?<!\p{L})ban(?:ku|mu|nya)?(?: saya| sepeda| mobil| motor)* )(?:yang )?(?:rata|datar)/giu, 'kempes'],
    // It mixes three words for "I" and "you", often in one breath. The app itself says saya and kamu.
    [/./, /(?<!\p{L})aku(?!\p{L})/giu, 'saya'],
    [/./, /(?<!\p{L})kau(?!\p{L})/giu, 'kamu'],
  ],
  tr: [
    [/electric fan/i, /(?:elektrikli )?hayran(\p{L}*)/giu, (_, end) => `vantilatör${end.replace(/a/g, 'e').replace(/ı/g, 'ü')}`],
  ],
};

/** @param clear the English it was made from, as clearer() wrote it */
export function atHome(translated, clear, lang) {
  let text = translated;
  for (const [says, wrong, right] of NOT_THAT[lang] ?? []) {
    if (says.test(clear)) text = text.replace(wrong, (...all) => like(all[0], typeof right === 'string' ? right : right(...all)));
  }
  return text;
}
