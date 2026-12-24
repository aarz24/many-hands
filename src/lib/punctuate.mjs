// Phones write speech down without full stops or question marks, and people in a
// hurry type that way too. The free translator needs them: without the question
// mark, "ada yang bisa bantu" ("can anyone help") comes out as "some can help".
// So this puts the marks back, by looking for the words questions are made of.
//
// A wrong guess is worse than none: "tidak ada yang bisa bantu" means "nobody can
// help". When in doubt, a sentence stays a statement.
//
// asks:   asks something wherever it stands: "it broke can anyone help"
// unless: ... one of these comes before it: "if someone can help". The ones ending
//         in $ only count right before it.
// joins:  goes with the question after it: "but can you come"
// starts: asks something only at the very beginning: "who has a ladder"
// has:    makes the whole sentence a question
const WORDS = {
  en: {
    joins: 'and|but|so|or',
    asks: '(can|could|would|will) (any|some)(one|body)|(does|has|is) any(one|body)|does some(one|body)|is there (an?|any\\S*|some\\S*)|(can|could|would|will) you|(can|could|may) (I|we)|is (it|that|this) (ok|okay|alright|fine)|do you (have|know|need|want)|what time (is|can|could|do|does|should|would|will|works)|any(one|body) (have|got|know|able|free|need|want)',
    unless: 'if|unless|whether|(know|sure|wonder|idea|tell|me|that|when|how|what|where|who|why|which|neither|nor|not|than|as)$',
    starts: "who|whose|which|why|(what|where|when|how)(['’]s| (is|are|was|do|does|did|can|could|should|would|will))|what (time|days?|kind|size|sort|type|else|if|about)|how (much|many|long|far|soon|often|old|big|heavy|about|to)|(can|could|would|should|will|is|are|was|were|did|does|has) (I|you|we|they|he|she|it|there|this|that|these|those|the|my|your|our|any\\S*|some\\S*)|(do|have) (I|you|we|they|any\\S*)|(may|shall) (I|we)",
  },
  es: {
    joins: 'y|pero|o|así que',
    asks: '((me|nos|te|le) )?(puede|podría|sabe|tiene|quiere) alguien|alguien ((me|nos|te|le) )?(puede|podría|tiene|tendría|sabe|quiere|conoce)|hay alguien|(me|nos) (puedes|podrías|podéis|podríais)|a qué hora',
    unless: 'si|aunque|cuando|quizás?|ojalá|(que|porque|como|donde|a|de|con|por|para|no|ni|sé|ya|siempre|todavía|seguro|dime|saber)$',
    starts: '((a|de|con|para|por|en|desde|hasta) )?(quién(es)?|cuál(es)?|cuánt[oa]s?|cuándo|dónde)|adónde|(a|de|con|para|por|en) qué|qué (hora|días?|tal|tipo|tamaño|necesitas?|puedo|se|es|hay|pasa|más)|cómo (puedo|está[sn]?|se|lo|la|te|es|hago|llego)|quien (tiene|puede|sabe|quiere)|a que hora|por que|podrías?|podríais|quieres|sabes|tienes(?! que)',
  },
  pt: {
    joins: 'e|mas|ou|então',
    asks: 'alguém ((me|nos|aqui|aí) )?(pode|poderia|consegue|tem|teria|sabe|quer|conhece)|(tem|há) alguém|vocês? ((me|nos) )?(poderiam?|conseguem?)|(a )?que horas',
    unless: 'se|embora|quando|talvez|tomara|(que|porque|como|onde|de|a|para|pra|com|por|não|já|sempre|ainda|sei|saber|diga|avise?|avisa)$',
    starts: '((a|de|com|para|pra|por|em|desde|até) )?(quem(?! (puder|quiser|tiver|souber|precisar))|qual|quais|quant[oa]s?(?! (antes|mais|menos))|onde)|aonde|quando (vocês?|posso|podemos|é)|como (eu|vocês?|faço|posso|é|está|vai|chego)|o que (é|vocês? (precisam?|acham?)|eu faço|posso|aconteceu)|por qu[eê]|que (dias?|tipo|tamanho)|poderiam?',
  },
  fr: {
    joins: 'et|mais|ou|donc|alors',
    asks: "est-ce que|est-ce qu['’]\\S+|quelqu['’]un (peut|pourrait|aurait|sait|saurait|veut|connaît|a (une?|des|le|la|du))|quelqu['’]un \\S+-t?-?il|y a-t-il|(peux|pourrais|as|veux|sais)-tu|(pouvez|pourriez|avez|voulez|savez)-vous|à quelle heure",
    unless: "si|s['’]ils?|quand|parce|peut-être|(que|car|comme|où|dont|qui|pour|à|de|avec|chez|pas|déjà|toujours|sais|savoir|moi|dire)$",
    starts: "((à|de|avec|pour|chez|par) )?(qui|quoi)|où|comment|((depuis|pour) )?quand est-ce|combien|pourquoi|quels? (jours?|type|genre|outil|est|sont|âge)|quelles? (heures?|taille|est|sont|date|adresse|marque)|qu['’]est-ce|c['’]est (quand|où|combien|quoi|qui)|(tu|vous) (pourrais|pourriez)",
  },
  ar: {
    joins: 'لكن|أو',
    asks: '[وف]?هل',
    unless: '(أعرف|اعرف|أعلم|أدري|ادري|متأكدة?)$',
    starts: 'متى(?! ما)|أين|وين|فين|كيف|كم|ماذا|لماذا|ليش|شو|مين|من (يستطيع|يمكنه|لديه|عنده|يعرف|يريد|يقدر)|ما (هو|هي|رأيك|رأيكم)|(في )?أي ساعة',
  },
  hi: {
    joins: 'और|लेकिन|पर|मगर|तो|या',
    asks: 'क्या (कोई|किसी|आप|तुम|मैं|हम|यह|ये)',
    unless: 'अगर|यदि|(नहीं (पता|मालूम|जानता|जानती)|(पता|मालूम) नहीं)$',
    starts: 'क्या|कैसे|कैसा|कैसी|कितना|कितने|कितनी|किसके|किसको|किसे|कौन|कब|कहाँ|कहां|क्यों',
    has: 'कब|कौन|कहाँ|कहां|कितने बजे|क्यों|किसके पास',
  },
  id: {
    joins: 'dan|tapi|tetapi|jadi|atau|terus|trus',
    asks: '(apa(kah)? )?ada ((nggak|ngga|gak|ga|tidak) )?yang (bisa|dapat|punya|mau|ingin|tahu|tau|bersedia|sempat|jual|butuh|perlu|lihat|melihat|kenal|pernah)|(apa|bisa|ada|mau|boleh|dapat|siapa|kapan|masih|sudah|perlu)kah|jam berapa|hari apa',
    unless: 'kalau|kalo|klo|jika|bila|apabila|andai(kan)?|seandainya|semoga|moga-moga|mudah-mudahan|mungkin|barangkali|siapa ta[hu]u?|karena|karna|bahwa|supaya|agar|meski(pun)?|walau(pun)?|berharap|harap|setiap|(tidak|tak|nggak|ngga|gak|ga|enggak|engga|belum|sudah|udah|telah|masih|selalu|pasti|harus|pernah|juga|cuma|hanya|sampai|kecuali|memang|tahu|tau|yang|akan|sering|kadang|ternyata|banyak|jarang|untung|syukurlah|akhirnya|senang|bukan|entah|kabari|kabarin)$',
    starts: '(apa|siapa|kapan|di ?mana|ke ?mana|berapa)(?! (saja|aja|pun|adanya|tahu|tau|lagi))|bagaimana(?! pun)|gimana|kenapa|mengapa|boleh (saya|aku|minta|tanya|nggak|gak|tidak|pinjam(?! (\\S+ )*(saya|aku|kami|punya\\S*|milik\\S*|saja|aja|kok|asal)))|bisa (tolong|minta|kamu|anda|nggak|gak|tidak)|bisa (saya|aku) (pinjam|minta|ambil|datang|pakai)',
    has: '(gak|nggak|ngga|ga|enggak|engga|apa|siapa|kapan|berapa|mana)$',
  },
  tl: {
    joins: 'at|pero|o|kaya',
    asks: '(may|mayroon|meron)( \\S+)? (ba|bang)|(pwede|puwede|maaari)(ng)?( \\S+)? (ba|bang)|sino (po )?(ang|ba)|anong oras',
    unless: 'kung|kapag|(hindi|di) ko (po )?alam|(alam|dahil|kasi|kahit)$',
    starts: 'sino|kanino|kailan|saan|nasaan|paano|ano|anong|alin|bakit|magkano|ilan|gaano',
    has: 'ba|bang',
  },
  tr: {
    unless: 'eğer',
    starts: '(kim|kimin|kimde|ne zaman|nasıl)(?! iste\\S*)|ne kadar|nere(de|ye|den)|saat kaç(ta|a)?|kaç(ta|a)?|neden|niye|niçin|hangi',
    has: 'm[ıiuü](y[ıiuü][mz]|s[ıiuü]n([ıiuü]z)?|d[ıiuü]r|yd[ıiuü]\\S*)?',
  },
};

const nothing = /(?!)/;
const words = (list) => (list ? new RegExp(`(?:^|\\s)(?:${list})(?=\\s|$)`, 'i') : nothing);
const RULES = Object.fromEntries(Object.entries(WORDS).map(([lang, { joins, asks, unless, starts, has }]) => [lang, {
  asks: words(asks && joins ? `(?:(?:${joins}) )?(?:${asks})` : asks),
  unless: words(unless),
  starts: starts ? new RegExp(`^(?:${starts})(?=\\s|$)`, 'i') : nothing,
  has: words(has),
}]));

const EMOJI = '\\s\\u200d\\ufe0f\\u2600-\\u27bf\\u{1f000}-\\u{1faff}';
const ENDED = new RegExp(`[.!?…؟।]["'”’»)${EMOJI}]*$`, 'u');
const EARLIER = /^[\s\S]*(?:[.!?…؟।]["'”’»)]*\s|\n)\s*/; // sentences and lines before the last one

const capital = (text, lang) => text.charAt(0).toLocaleUpperCase(lang) + text.slice(1);
const close = (text, mark) => {
  const [emoji] = new RegExp(`[${EMOJI}]*$`, 'u').exec(text);
  return text.slice(0, text.length - emoji.length).replace(/[\s,;:]+$/, '') + mark + emoji.replace(/^(?=\S)/, ' ');
};
const statement = (text, lang) => close(capital(text, lang), lang === 'hi' ? '।' : '.');
const question = (text, lang) => {
  if (lang === 'ar') return close(text, '؟');
  if (lang === 'es' && !text.includes('¿')) return `¿${close(capital(text, lang), '?')}`;
  return close(capital(text, lang), lang === 'fr' ? '\u00a0?' : '?');
};

function finish(text, lang) {
  const { asks, unless, starts, has } = RULES[lang] ?? RULES.en;
  if (starts.test(text) || text.includes('¿')) return question(text, lang);
  const find = (rule) => {
    const found = rule.exec(text);
    return found && !unless.test(text.slice(0, found.index)) ? found : null;
  };
  const found = find(asks);
  if (!found) return (find(has) ? question : statement)(text, lang);
  // "My fan broke can anyone help" is two sentences. "Besok jam berapa" is one.
  const before = text.slice(0, found.index);
  const rest = text.slice(found.index).trim();
  const two = /\S\s+\S/.test(before) && rest.length > found[0].trim().length;
  return two ? `${statement(before, lang)} ${question(rest, lang)}` : question(text, lang);
}

/**
 * Adds the marks and capitals missing from the last sentence of a text. What
 * already has them stays as it is.
 * @param {string} text
 * @param {string} lang
 * @returns {string}
 */
export function punctuate(text, lang) {
  const all = text.trim();
  const earlier = EARLIER.exec(all)?.[0] ?? '';
  const last = all.slice(earlier.length);
  return !last || ENDED.test(last) ? all : earlier + finish(last, lang);
}

/**
 * Adds only missing question marks, line by line, for the translator to read.
 * @param {string} text
 * @param {string} lang
 * @returns {string}
 */
export const markQuestions = (text, lang) => text.split('\n').map((line) => {
  const marked = punctuate(line, lang);
  return /[?؟][^.।]*$/.test(marked) ? marked : line;
}).join('\n');
