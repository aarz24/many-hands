// Phones write speech down without punctuation, and people in a hurry type that way
// too. The free translator needs it: without the question mark, "ada yang bisa bantu"
// ("can anyone help") comes out as "some can help". This puts the marks back where the
// words leave no doubt. Everything else comes back exactly as it was, because a wrong
// guess is worse than none: "tidak ada yang bisa bantu" means "nobody can help".
//
// In these lists ^ means "at the very start" and $ means "at the very end".
//
// asks:   a question wherever it stands: "it broke can anyone help"
// board:  a question when written to everyone. In a reply the same words often answer
//         one: "ada yang punya di lantai dua", "someone on the second floor has one"
// need, offer: a question only there. Whoever writes "bisa bantu" anywhere else offers it
// has:    the same as asks, but always part of one sentence
// says:   a whole sentence that is not a question: "mesin jahit saya rusak"
// ends:   a whole question with a new sentence after it: "can anyone help I need a ladder"
// half:   not a whole one after these: "karena mesin jahit saya rusak"
// unless: none of that after these: "saya tidak tahu siapa yang bisa"
// never:  not a question with these anywhere
// one:    no new sentence after these: "on Sunday can anyone", "but can you"
const NOT_AFTER_CAN = '(?! (will|would|can|could|should|might|may|must|think|guess|hope|suppose))(?= \\S)';
const KIN = '(anak([- ]anak)?|bayi|suami|istri|ibu|mama|bapak|ayah|papa|nenek|kakek|adik|kakak)( (saya|aku|kami)|ku)';
const WORDS = {
  en: {
    asks: `(can|could|would|will) (any|some)(one|body)|(does|has|is) any(one|body)|does some(one|body)|is there any(one|body)?(?! time)|(can|could|would|will) you${NOT_AFTER_CAN}|(can|could|may) (I|we)${NOT_AFTER_CAN}|is (it|that|this) (ok|okay|alright|fine)|do you (have|know|need|want)|what time (can|could|do|does|should|would|will) (I|you|we|they|it)|^(who(se \\S+)? (is|has|can|could|wants|needs|will|would)|which (one|day|size|floor|house|way|kind|type)|why|(what|where|when|how)(['’]s| (do|does|did|can|could|should|would|will))|(where|when|how) (is|are|was|were)|what (is|are|was|were) (the|this|that|it|your|wrong|needed|going)|what (time|days?|kind|size|sort|type|if|about)|how (much|many|long|soon|far|often|old|big|heavy|about)|should (I|we)|(can|could|would|will|is|are|was|were|does|has) (I|you|we|they|he|she|it|there|this|that|these|those|the|my|your|our|any\\S*|some\\S*)|did (I|you|we|they|he|she|the|any\\S*)|(do|have|may|shall) (I|you|we|they|any\\S*)|any(one|body) (got|have|know|need|want|free|selling)(?!.* please))`,
    need: 'any(one|body) (can|could)(?!.* please)|^can (please )?help (me|us|fix|with)',
    unless: '((what|how|which) \\S+|if|unless|whether|know|sure|idea|that|asked|said|says|when|how|what|where|who|why|which|neither|nor|not|than|as|think|doubt|believe|hope|guess|wonder|wondering|I|you|we|they|he|she|no one|nobody|(tell|show|ask|remind) me)$',
    one: '^(on|in|at|by|for|near|next|before|after|tomorrow|tonight|today|\\S+day|this (\\S+day|week|weekend|month|morning|afternoon|evening))( \\S+){0,3}$|^(if|when|because|what|which|how|who)( \\S+)+$|(and|but|so|or)$',
  },
  es: {
    asks: '((me|nos) )?(puede|podría) alguien|(sabe|conoce) alguien|tiene alguien una?|alguien(?= ((me|nos) (puede|podría)|(puede|podría) \\S+(me|nos))(\\s|$))|(me|nos) (puedes|podrías|podéis|podríais) (ayudar|prestar|dejar|decir|traer|explicar|enseñar|mandar|dar)|a qué hora(?= \\S)|^(((a|de|con|para|por|en|desde|hasta) )?(quién(es)?|cuál(es)?|cuánt[oa]s?(?! (me|lo|la|te) )|cuándo|dónde)|adónde|(a|de|con|para|por|en) qué|qué (hora|días?|tal|tipo|tamaño|necesitas?|puedo|es|hay|pasa|más)|cómo (puedo|estás?|están|se|es|hago|llego)|quien (tiene|puede|sabe)|a que hora|puedes (ayudar|prestar|dejar|decir|traer|explicar|enseñar|mandar|dar)(me|nos|melo|mela)|podrías|podríais|quieres|sabes(?! que)|tienes (una?|algún|alguna|tiempo))',
    board: 'alguien (puede|podría|tiene|tendría|sabe|conoce|quiere|(me|nos) (ayuda|presta|deja|echa|enseña|lleva))|hay alguien',
    need: '(me|nos) (pueden|podrían) (ayudar|prestar|dejar|decir|traer|explicar|enseñar)',
    offer: 'alguien necesita',
    has: 'a qué hora$|((de|a|por|para|con) )?(cuándo|dónde|cuánto|quién|cuál|qué)$',
    unless: 'si|quizás?|ojalá|gracias|no te preocupes|^(cuando|aunque)( \\S+)*$|(que|porque|como|cuando|donde|a|de|con|por|para|no|ni|sé|recuerdo|me pregunto|ya|siempre|todavía|seguro|dime|avísame|avisame|avisa|saber|depende|pero|solo)$',
    one: '^(en|a|al|por|para|desde|cerca|hoy|mañana|ahora|después|antes|est[ae] (semana|tarde|noche|mañana|mes|fin|\\S+es)|el (lunes|martes|miércoles|jueves|viernes|sábado|domingo))( \\S+){0,3}$|(y|o)$',
  },
  pt: {
    asks: 'alguém (me|nos) (pode|poderia|consegue)|alguém(?= (pode|poderia|consegue) ((me|nos) |\\S+-(me|nos)))|vocês? ((me|nos) )?poderiam?|(a )?que horas(?= \\S)|^(((a|de|com|para|pra|por|em|desde|até) )?(qual|quais|quant[oa]s?(?! (antes|mais|menos|aos?|às?) ))|quem (pode|tem|sabe|quer|é|está)(?!.* (pode|podem|venha|avise|fale|chame) )|onde (fica|é|está|posso|vocês?|compro|encontro|tem)|aonde|quando (posso|podemos|é|vocês? (pode|podem|vem|vêm|vai|vão))|como (faço|posso|vai|chego|está|vocês? (está|estão|faz|fez))|o que (vocês? (precisam?|acham?)|eu faço|posso|aconteceu)|por qu[eê]|que (dias? (posso|vocês?|é|pode|fica)|tipo|tamanho)|(pode|podem|podes) (me|nos) (ajudar|emprestar|dizer|trazer|explicar|ensinar|mandar|dar)|poderiam? (me|nos))',
    board: 'alguém ((aqui|aí) )?(pode|poderia|consegue|tem|teria|sabe|conhece|quer)|(tem|há) alguém (que|aqui|aí|em|no|na|para|com)',
    offer: 'alguém precisa',
    has: '(a )?que horas$',
    unless: 'talvez|tomara|obrigad[oa]|não se preocupe|^(se|quando|embora)( \\S+)*$|(se|que|porque|como|quando|onde|de|a|para|pra|com|por|não|já|sempre|ainda|sei|lembro|me pergunto|saber|diga|avise|avisa|mas|só)$',
    one: '^(em|no|na|nos|nas|à|às|ao|por|para|perto|hoje|amanhã|agora|nest[ae]|depois|antes|segunda|terça|quarta|quinta|sexta|sábado|domingo)( \\S+){0,3}$|(e|ou|então)$',
  },
  fr: {
    asks: "est[- ]ce que|est[- ]ce qu['’]\\S+|quelqu['’]un \\S+-t?-?il|quelqu['’]un(?= (peut|pourrait) (m['’]|(me|nous) ))|y a-t-il|(peux|pourrais|as|veux|sais)-tu|(pouvez|pourriez|avez|voulez|savez)-vous|à quelle heure(?= \\S)|^(((à|avec|pour|chez|de) )?qui (peut|pourrait|a|aurait|sait|est)(?!.* (peut|peuvent|vient) )|où(?! que)|comment|quand (est-ce|\\S+-(tu|vous|il|elle|on|je))|combien|pourquoi|quels? (jours?|type|genre|outil|est|sont|âge)|quelles? (heures?|taille|est|sont|date|adresse|marque)|qu['’]est-ce|c['’]est (quand|où|combien|quoi|qui)|(tu|vous) (peux|pourrais|pouvez|pourriez) (m['’](aider|apporter|expliquer|envoyer|indiquer)|(me|nous) (prêter|dire|donner|montrer|passer)))",
    board: "quelqu['’]un (peut|pourrait|aurait|sait|saurait|connaît|a (une?|des|de la|du))|y a quelqu['’]un",
    has: '(quand|où|combien|comment|pourquoi|à quelle heure)$',
    offer: "quelqu['’]un (veut|voudrait|a besoin)|^qui veut(?!.* (peut|peuvent|vient) )",
    unless: "si|s['’]ils?|peut-être|merci|^quand( \\S+)*$|(que|car|comme|où|dont|qui|quand|pour|à|de|avec|chez|pas|déjà|toujours|sais|me demande|me souviens|savoir|dire|(dis|dites)-moi|mais|n['’]importe)$",
    one: "^(dans|à|au|aux|en|pour|chez|près|demain|aujourd['’]hui|ici|après|avant|cette semaine|(ce )?(soir|matin|week-end|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche))( \\S+){0,3}$|(et|ou|donc|alors)$",
  },
  ar: {
    asks: '[وف]?هل|^(متى(?! ما)|أين|وين|فين|كيف|كم|ماذا|لماذا|ليش|شو|مين|من (يستطيع|يمكنه|لديه|عنده|يعرف|يقدر)|ما (هو|هي|رأيك|رأيكم)|(في )?أي ساعة|ممكن ت\\S+(ني|نا))',
    board: '(أحد|احد|حدا) (يستطيع|يمكنه|يقدر|لديه|عنده|يعرف)',
    unless: 'إذا|اذا|لو|ربما|(أعرف|اعرف|أعلم|أدري|ادري|متأكدا?ة?|لا|ما|لم|ليس|يوجد|هناك|يعد|أجد|اجد|في)$',
    never: '(فل)?يتصل|(فل)?يتواصل',
    one: '^(في|على|عند|غدا|غدًا|غداً|اليوم|الليلة|الآن|يوم|بعد|قبل)( \\S+){0,3}$|(لكن|أو)$',
  },
  hi: {
    asks: 'क्या (कोई|किसी|आप|तुम|मैं|हम|यह|ये)|^(क्या|कैसे|कैसी|कितने|किसके|किसको|किसे|कौन|कब|कहाँ|कहां|क्यों)',
    board: 'कोई (?!भी |.*(नहीं|जो|जा) ).*(सकता|सकती|सकते) (है|हैं)$|किसी के पास (?!.*नहीं).*(है|हैं)$',
    offer: 'किसी को (?!.*नहीं).*चाहिए$',
    has: 'कब|कौन|कहाँ|कहां|कितने बजे|क्यों|किसके पास',
    unless: 'अगर|यदि|शायद|नहीं (जानता|जानती)$',
    never: '(पता|मालूम) नहीं|नहीं (पता|मालूम)|बता\\S*',
    one: '^(कल|आज|अभी|परसों|\\S+वार)( \\S+){0,3}$|(और|लेकिन|पर|मगर|तो|या)$',
  },
  id: {
    asks: 'ada (yang|yg) bisa ((saya|aku|kami) )?(bantu|bantuin|membantu|dibantu|tolong|tolongin|menolong)|ada (nggak|gk|gak|ga|tidak) (yang|yg)|siapa (yang|yg) (bisa|punya|bersedia|mau(?!.* (bisa|boleh|ambil|datang)( |$)))|((tapi|tetapi) )?(apa ada (yang|yg|orang)|apakah ada (yang|yg|orang|seseorang|tetangga|warga)|apakah (kamu|anda|kalian|bisa|boleh|masih)|(bisa|ada|boleh)kah)|(jam berapa|hari apa)(?= \\S)|^(apakah ada(?= \\S)|(apa|bisa|ada|mau|boleh|siapa|kapan|masih|sudah|perlu)kah|apa(?! (saja|aja|pun|adanya|boleh buat|lagi|yang|yg))|apa (yang|yg) ((kamu|anda|kalian) (butuh|butuhkan|perlu|perlukan|cari|punya|mau)|(bisa|harus|perlu) (saya|aku|kami|di\\S+)|rusak|terjadi|salah)|siapa (punya|bisa|nama\\S*|((yang|yg) )?(mau|butuh|perlu|ingin|jual|lihat)(?!.* (bisa|boleh|ambil|datang)( |$))|(yang|yg) (tahu|tau|lihat|kenal))|(kapan|di ?mana|ke ?mana|berapa)(?! (saja|aja|pun|lagi|hari))|bagaimana(?! pun)|gimana|kenapa|mengapa|boleh (minta|tanya|nggak|gak|ga|tidak)|bisa (tolong|minta(?! ke)|nggak|gak|ga|tidak)|(boleh|bisa) (saya|aku) (pinjam|minta|ambil|datang|pakai|lihat)|bisa (bantu|bantuin|antar|jemput|temani|ajari) (saya|aku|kami))',
    board: '^ada (yang|yg) jual|ada (yang|yg) (bisa|dapat|punya|mau|ingin|tahu|tau|bersedia|sempat|lihat|melihat|kenal|pernah|minat|ngerti|mengerti|paham)(?! (saya|aku|kami|di(?!a( |$))\\S+))',
    need: '^(bisa|boleh) (bantu|bantuin|pinjam)|ada (yang|yg) (menemukan|nemu|nemuin)\\S*',
    offer: '(ada|siapa) (yang|yg) (butuh|perlu)(?!.* (bisa|boleh|ambil|datang|hubungi)( |$))',
    has: '((jam|hari|nomor|di|ke|dari|sampai|untuk|buat|sama|dengan) )?(apa|siapa|kapan|berapa|mana|kenapa|gimana)( ya| sih)?$|(bisa|mau|ada|punya|boleh|jadi|masih|perlu|butuh)( (?!(tapi|tetapi|atau|dia|mereka|lain) )\\S+){0,4} (gak|gk|nggak|ngga|ga|enggak|engga)( ya)?$|^(\\S+ )?(bisa|mau|boleh|jadi|masih|perlu|butuh)( \\S+){0,2} tidak( ya)?$|(sudah|udah)( \\S+){1,5} belum$',
    says: `(saya|aku|kami|\\S+ku)( (?!yang )\\S+){0,2}? (rusak|mati|bocor|macet|mampet|robek|sobek|patah|pecah|retak|putus|hilang|habis|jatuh|mogok|kempes|berisik|lambat|error|sakit|demam|lapar|haus|kepanasan|kedinginan|kebanjiran|(tidak|nggak|gk|gak|ga) (((mau|bisa) )?(menyala|nyala|hidup|jalan|dingin|panas|berputar|berfungsi)|bisa di\\S+))( (nih|banget|sekali|lagi|terus|total|parah|juga|kemarin))?(?=$| (ada yang|ada yg|siapa|apa|apakah|kapan|bisa|boleh|tolong|mohon|minta|saya|aku|kami|dia|beliau|${KIN}) )`,
    ends: '^(apakah )?((ada|siapa) (yang|yg)|(bisa|boleh)(kah)?( (saya|aku|kami))? (pinjam|meminjam|minta|bantu|antar|jemput))( (?!(apa|siapa|kapan|berapa|mana|bagaimana|gimana|jam|yang|yg|tahu|tau) )\\S+){1,8}?(?= (saya|aku|kami) (mau|ingin|butuh|perlu) \\S)',
    half: '(karena|karna|krn|gara-gara|sejak|semenjak|waktu|ketika|saat|pas|setelah|sesudah|sebelum|begitu|selama|sampai)( (?!(kemarin|tadi|semalam|dulu|lama|subuh|pagi|siang|sore|malam|hari|minggu|bulan|jam|ini|itu|sekarang) )\\S+){0,3}$',
    unless: 'kenapa|mengapa|kalau|kalo|klo|jika|bila|apabila|andai(kan)?|seandainya|semoga|moga-moga|mudah-mudahan|mungkin|barangkali|berharap|harap|setiap|lupa|yakin|jelas|\\S*[tn]anya\\S*|memutuskan|\\S*[pm]astikan|entah|\\S*bingung\\S*|usah|(saya|aku|gue|gua|dia|kita|kami|mereka) (tahu|tau)|pilih|atur|^(kemarin|tadi|dulu|semalam)$|^di (?!sini)\\S+( \\S+)?$|(tetangga|teman|saudara|keluarga|kakak|adik|anak) (saya|aku|kami|kita)$|(tidak|tak|nggak|ngga|gak|ga|enggak|engga|gk|blm|belum|sudah|udah|telah|masih|selalu|pasti|harus|pernah|juga|cuma|hanya|sampai|kecuali|memang|tahu|tau|yang|akan|sering|kadang|ternyata|jarang|untung|syukurlah|akhirnya|senang|penting|bukan|karena|karna|bahwa|supaya|agar|meski(pun)?|walau(pun)?|tapi|tetapi|untuk|buat|bagi|\\S*cek|\\S*periksa|lihat|\\S*perhatikan|barang)$',
    never: 'silakan|silahkan|terserah\\S*|tergantung|kabari|kabarin|hubungi|(tidak|tak|nggak|ngga|gak|ga|gk|enggak|engga|belum|kurang) (tahu|tau|ngerti|mengerti|paham)|gatau|apa apa|siapa siapa|(di ?|ke ?)?mana mana',
    one: '^(di sini|dari|pada|untuk|buat|besok|lusa|nanti|sekarang|hari|malam|pagi|siang|sore|jam|akhir|senin|selasa|rabu|kamis|jumat|sabtu|minggu)( \\S+){0,3}$|^(bapak|ibu|pak|bu)([- ](dan )?(bapak|ibu|pak|bu|semua|sekalian))+$|(dan|jadi|atau|terus|trus)$',
  },
  tl: {
    asks: '(may|mayroon|meron)( \\S+)? (ba|bang)|(pwede|puwede|maaari)(ng)?( \\S+)? (ba|bang)|sino (po )?(ang|ba)|anong oras(?= \\S)|^(sino|kanino|kailan|saan|nasaan|paano|ano|anong|alin|bakit|magkano|ilan)(?! man)',
    has: 'ba|bang',
    unless: 'kung|kapag|(hindi|di) ko (po )?alam|(alam|dahil|kasi|kahit)$',
    one: '^(sa|bukas|ngayon|mamaya|pagkatapos|bago)( \\S+){0,3}$|(at|pero|o|kaya)$',
  },
  tr: {
    asks: '^((kim|kimin|kimde|ne zaman|nasıl)(?!.*s[ae](n|m|k|n[ıi]z)?( |$))|ne kadar(?! (güzel|iyi|hoş|kötü))|nere(de|ye|den)|saat kaç(ta|a)?|kaç(ta|a)?|neden(?! ol)|niye|hangi)',
    has: 'm[ıiuü](y[ıiuü][mz]|s[ıiuü]n([ıiuü]z)?|d[ıiuü]r|yd[ıiuü]\\S*)?( \\S+){0,2}$',
    never: 'bilmiyorum|bilmem|bilmiyoruz|diye|eğer|emin değilim',
  },
};

const EMOJI = '\\s\\u200d\\ufe0f\\u2600-\\u27bf\\u{1f000}-\\u{1faff}';
const ENDED = new RegExp(`(?:^|[.!?…؟।])["'”’»)${EMOJI}]*$`, 'u'); // has its mark already, or no words at all
const EARLIER = /^.*[.!?…؟।]["'”’»)]*\s+/; // sentences before the last one

const find = (list, text) => (list ? new RegExp(`(?:^|\\s)(?:${list})(?=\\s|$)`, 'i').exec(text) : null);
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

function finish(text, lang, kind) {
  const words = WORDS[lang] ?? {};
  if (text.includes('¿')) return question(text, lang);
  const sure = (...lists) => {
    const found = find(lists.filter(Boolean).join('|'), text);
    return found && !find(words.unless, text.slice(0, found.index)) ? found : null;
  };
  const leave = find(words.never, text);
  const asked = leave ? null : sure(words.asks, kind !== 'reply' && words.board, words[kind]);
  const told = sure(words.says);
  if (told && !(asked?.index < told.index) && !find(words.half, text.slice(0, told.index))) {
    const end = told.index + told[0].length; // what comes after it is looked at by itself
    return `${statement(text.slice(0, end), lang)} ${capital(finish(text.slice(end).trim(), lang, kind), lang)}`.trim();
  }
  if (!asked) return !leave && sure(words.has) ? question(text, lang) : text;
  const rest = text.slice(asked.index).trim();
  const [whole] = find(words.ends, rest) ?? [];
  if (whole && !find(words.unless, whole)) {
    return `${finish(text.slice(0, text.length - rest.length + whole.length), lang, kind)} ${capital(finish(rest.slice(whole.length).trim(), lang, kind), lang)}`;
  }
  const before = text.slice(0, asked.index).trimEnd();
  if (!/\S\s+\S/.test(before) || find(words.one, before)) return question(text, lang);
  return `${statement(before, lang)} ${question(rest, lang)}`;
}

/** The sentences before the last one, and the last one. */
const split = (line) => {
  const earlier = EARLIER.exec(line)?.[0] ?? '';
  return [earlier, line.slice(earlier.length).trim()];
};

/**
 * Adds missing question marks and full stops where the words leave no doubt. Anything
 * else is returned unchanged.
 * @param {string} text
 * @param {string} lang
 * @param {'need' | 'offer' | 'reply'} [kind] what is being written
 * @returns {string}
 */
export const punctuate = (text, lang, kind) => text.split('\n').map((line) => {
  const [earlier, last] = split(line);
  if (ENDED.test(last)) return line;
  const marked = finish(last, lang, kind);
  return marked === last ? line : earlier + marked;
}).join('\n');

/**
 * Makes the last sentence a question, for when only the person who said it can tell.
 * One that already has its mark is returned unchanged.
 * @param {string} text
 * @param {string} lang
 * @returns {string}
 */
export const asQuestion = (text, lang) => {
  if (ENDED.test(text)) return text;
  const lines = text.trimEnd().split('\n');
  const [earlier, last] = split(lines.pop());
  return [...lines, earlier + question(last, lang)].join('\n');
};
