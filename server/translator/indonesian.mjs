// Neighbours speak everyday Indonesian, and the free model learned the written kind. It read
// "kipas saya mati" as "my fan is off", and "benerin kipas" as "really be a fan". So it gets
// words it knows for the same thing, and what it always gets wrong in English is put right.
//
// Nobody sees the reworded Indonesian: a post keeps what was really said. Every line is here
// because something neighbours say came out wrong without it. Everything else stays as it was.

const NOT = '(?:tidak|tak|nggak|ngga|enggak|engga|gak|ga)';
const ME = '(?:saya|aku|kami)';
const KIN = '(?:anak|bayi|suami|istri|ibu|mama|bapak|ayah|papa|nenek|kakek|adik|kakak|tetangga|teman|saudara)(?: (?:saya|aku|kami)|ku)';
const SOMEONE = '(?:ada|seorang) (?:seorang )?(?:orang|anak|bayi|perempuan|cewek|wanita|gadis|laki-laki|lelaki|cowok|pria|ibu|bapak|nenek|kakek|tetangga|teman)';
const CALL = '(?:pak|bu|kak|mas|mbak|bang|bro|sis|dik|dek)'; // how people address each other
const THEY = '(?:dia|ia|beliau)';
const COUNT = ['satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas', 'dua belas'];
const DAYS = ['minggu', 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'];
const NUMBER = `(?:\\d+|${COUNT.toReversed().join('|')})`;

const word = (pattern) => new RegExp(`(?<![\\p{L}\\d-])(?:${pattern})(?![\\p{L}\\d-])`, 'giu');
const between = (before, after) => new RegExp(`(?<=(?<![\\p{L}\\d-])(?:${before}) )(?=(?:${after})(?![\\p{L}\\d-]))`, 'giu');
const has = (text, pattern) => word(pattern).test(text);
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const apply = (rules, text) => rules.reduce((all, [pattern, known]) => all.replace(pattern, known), text);

// ------------------------------------------------- what the model reads instead

/**
 * "Jam 5" came out as "5 a.m." or "5 hours", and "jam satu siang" as "noon". A wrong time is
 * worse than none, so the model gets it in English: "setengah tujuh malam" is 6:30 in the evening.
 */
function clock(all, jamHalf, half, said, minutes, part) {
  const named = COUNT.indexOf(said.toLowerCase()) + 1 || Number(said);
  const isHalf = jamHalf || half;
  const hour = isHalf ? named - 1 || 12 : named;
  const isExact = !isHalf && !minutes && hour <= 12;
  const time = isExact ? hour : `${hour}${isHalf ? ':30' : (minutes ?? ':00').replace('.', ':')}`;
  if (hour > 12 || hour === 0) return 'at ' + time;
  const day = {
    siang: hour === 12 && (isExact || /^[:.]00$/.test(minutes)) ? 'noon' : hour >= 9 && hour < 12 ? 'in the morning' : 'in the afternoon',
    malam: hour >= 6 && hour <= 9 ? 'in the evening' : 'at night',
    sore: 'in the afternoon', pagi: 'in the morning', subuh: 'in the morning',
  }[part?.toLowerCase()];
  return ['at', time, day ?? (isExact && "o'clock")].filter(Boolean).join(' ');
}

// "Bu", "pak" and "kak" are only polite, but "thank you, ma'am" became "thank you mas".
const POLITE = [
  [new RegExp(`^${CALL}(?:,? (?=(?:dia|ada yang|apakah|bisa|boleh|tolong|maaf|terima kasih|makasih)(?!\\p{L}))|, )`, 'iu'), ''],
  [new RegExp(`(?<=[\\p{L}\\d]),? ${CALL}(?=(?: ya)?(?:[.,!?]|$))`, 'giu'), ''],
  [new RegExp(`(?<=(?:^|[.!?] )(?:iya|ya|tolong|maaf|permisi|halo|terima kasih|makasih|bisa|boleh|ada|siap|oke)),? ${CALL}(?=,? (?:${ME}|${KIN}|dia|ada|bisa|boleh|ambil|nanti|besok|di|rumah|tidak|sudah|belum|jam)(?!\\p{L}))`, 'giu'), ''],
  [new RegExp(`^ia(?=,| (?:nanti |besok )?${ME}(?!\\p{L})| (?:betul|benar|boleh)(?!\\p{L}))`, 'iu'), 'iya'], // "yes", not "he"
];

/** "Malam Minggu" is the night before Sunday: Saturday night. */
function nightBefore(all, day) {
  const before = DAYS[(DAYS.indexOf(day.toLowerCase().replace("'", '')) + 6) % 7];
  return `${capital(before)} malam`;
}

const REWORD = [
  [word('yg'), 'yang'],
  [word('blm'), 'belum'],
  [word('gk|gak|ngga|nggak|enggak|engga|ga'), 'tidak'],
  [word('gw|gue|gua'), 'saya'],
  [word('dateng'), 'datang'],
  [word('(?:kalau|kalo)(?= (?:tidak )?hujan\\b)'), 'jika'],
  [word('^tidak jadi,? (?:udah|sudah) ada yang (?:bantu|membantu)(?=[.!]|$)'), 'tidak perlu lagi, saya sudah mendapatkan bantuan'],
  [word('^(?:(?:aku|saya) )?tidak jadi datang(?= (?:besok|lusa|nanti)(?!.*\\?$))'), 'saya tidak akan datang'],
  [word('^ada tidak yang(?=.*\\?$)'), 'ada yang'],
  [word('^(hari ini|besok|lusa|nanti) bisa tidak(?=(?: (?:jam|pukul) .*)?\\?$)'), 'apakah kamu tersedia $1'],
  // Phones write "rice cooker Saya", and a capital in the middle makes the model read "I".
  [/(?<=[\p{L}\d,] )Saya\b/gu, 'saya'],
  [word('(?<!(?:laptop|printer|komputer|merek|merk|tinta) )(?:hp|hape|handphone)'), 'ponsel'],
  [word('magic com|magic jar|penanak nasi'), 'rice cooker'],
  [word('lemari es'), 'kulkas'],
  [word('kompor listrik'), 'electric stove'],
  [word('teko listrik'), 'ketel listrik'],
  [word('mesin potong rumput'), 'mesin pemotong rumput'],
  [word('(?:boks|box) bayi'), 'tempat tidur bayi'],
  [word('kereta (?:dorong )?bayi'), 'stroller'], // "a baby train"
  [/(?<!\p{L})([Ss])op(?!\p{L})/gu, '$1up'], // soup, but not an SOP
  [word('aki(?= (?:mobil|motor)(?!\\p{L}))'), 'baterai'],
  [word('(?<=(?:aki|baterai)(?: \\p{L}+){0,2} )soak'), 'mati'],
  [word('anak anak'), 'anak-anak'],

  // Spoken verbs it doesn't know, and one it takes for "between".
  [word('(?:nge)?benerin|(?:nge)?betulin|betulkan'), 'memperbaiki'],
  [word('(?:me)?minjemin|pinjemin|pinjamin|pinjamkan|(?:nga|ka)sih pinj[ae]m'), 'meminjamkan'],
  [word('minjem|pinjem'), 'pinjam'],
  [word('(?<=(?:saya|aku|kami) )balikin(?=[.!?]|$| (?:besok|nanti|lusa|jam))'), 'akan mengembalikannya'],
  [word('balikin'), 'mengembalikan'],
  [word('(?<=tidak )muter'), 'berputar'],
  [word('kipas anginku'), 'my electric fan'],
  [word('tem[ae]nin|nemenin'), 'menemani'],
  [word('siram'), 'menyiram'],
  [word('(?<=(?:bisa|biasa|mau|tolong|bantu) )(?:nge)?servi[sc]e?'), 'memperbaiki'], // "I can serve the sewing machine"
  [word('(?:meng)?angkat barang'), 'angkat barang-barang'], // "I can help pick up Sunday"
  [word('(?<=ke (?:\\p{L}+ ){1,3})naik(?= (?:mobil|motor|sepeda|bus|kereta|angkot)(?!\\p{L}))'), 'dengan'], // "the car ride station"
  [word('(?:meng)?antar[- ](?:men)?jemput'), 'mengantar dan menjemput'],
  [word('(?<=dan menjemput )anak sekolah'), 'anak-anak sekolah'], // "a schoolboy"
  [word(`(?<=dan menjemput ${KIN} )sekolah`), 'ke sekolah'],
  [word('perlu(?= tumpangan)'), 'butuh'],
  [word('(?:memperbaiki|perbaiki)(?=[?.!]|$)'), 'memperbaikinya'],
  [word('jatuh(?= dari)'), 'terjatuh'],
  [word('(?<=ada yang bisa (?:bantu )?)(?:lihat|liat|cek)(?= (?:besok|sekarang|nanti|hari)(?!\\p{L})|[?.!]|$)'), 'memeriksanya'],
  [word(`(?<=${ME} )(?:antar(?:kan)?|ant[ae]rin|anter)(?= (?:ke|besok|nanti|sekarang|jam|ya|aja|saja)(?!\\p{L})|[.,!?]|$)`), 'akan mengantarkannya'],
  [word('(?:ng)?ant[ae]rin|(?:ng)?anter|(?<=(?:bisa|mau|tolong|bantu) )antar(?:kan)?'), 'mengantar'],

  // Greetings and short answers.
  [word(`^(?:bapak|ibu|pak|bu)(?:[- ](?:dan )?(?:bapak|ibu|pak|bu))+(?: semua| sekalian)?(?=,| (?:ada yang|apakah|siapa|mohon|minta|tolong))`), 'everyone'], // "Mom, can you help"
  [word(`^tolong,?(?= (?:${KIN}|dia|beliau) (?:sakit|demam|jatuh|terjatuh|hilang|pingsan|kecelakaan|terluka))`), 'help,'],
  [word('^permisi,?(?= )'), 'excuse me,'],
  [word('^sama[- ]sama(?=[.,!]|$)'), "you're welcome"],
  [word('makasih'), 'terima kasih'],
  [word('^sip(?=[.,!]|$)'), 'oke'],
  [word('^bisa(?=[.!]?$)'), 'can do'],
  [word('^boleh(?=[.!]?$)'), 'sure'],

  // Have what, borrow what? English doesn't leave it out.
  [word(`(?<!yang (?:${ME}|kamu|dia|mereka) )punya(?=[.,!?]|$)`), 'punya satu'],
  [word('(?:pinjam|meminjam)(?=(?: sebentar| dulu)?(?:[.!?]|$))'), 'meminjamnya'],

  // Whose it is.
  [word(`(?<!(?:yang|saya|aku|kami|dia|sudah|belum|masih|pernah|${NOT}) )(?:(?:punya|milik) (?:saya|aku)|punyaku|milikku)`), 'mine'],
  [word(`(?<=^${ME} )ada(?= (?!di|dalam|yang|pada|ke|untuk)\\p{L})`), 'punya'],
  [between('sepeda', `(?:anak|adik|kakak|suami|istri|ibu|bapak|tetangga|teman)(?: ${ME}|ku)`), 'milik '],

  // Who asks whom.
  [word('(?<=ada yang (?:bisa|mau) )tolong(?=[?.!,]|$)'), 'membantu'],
  [word(`(?<=antar ${ME} )kerja`), 'ke tempat kerja'],
  [word('sekolah(?= (?:online|daring))'), 'belajar'],
  [word('sudah ketemu(?=[.!,]|$)'), 'sudah ditemukan'],
  [word('(?<=sampai )minggu(?=[?.!,]|$)'), 'hari Minggu'],
  [word(`^(?:${ME} )?(?:mau )?(?:minta|mohon) tolong(?= \\p{L})`), 'tolong'],
  [word('(?<=apakah ada )seseorang'), 'orang'],
  [word('^sudah ada yang'), 'seseorang sudah'],
  [word('^ada yang(?= [^?]*$)'), 'seseorang'],
  [new RegExp(`(?<=^(?:[\\p{L}\\d-]+ ){0,4}(?!(?:apa|apakah|kalau|jika|belum|sudah|masih|memang|dan|${NOT})(?!\\p{L}))[\\p{L}\\d-]+) (?=(?:ada yang|apakah ada)(?!\\p{L}).*\\?$)`, 'giu'), ', '],

  // What has just happened, and what is still to come: "my sister gave birth tomorrow".
  [word('(?:habis|baru|selesai) (?:di)?operasi'), 'baru saja menjalani operasi'],
  [word('habis(?= melahirkan)'), 'baru saja'],
  [word('(?:mau|akan) ujian'), 'akan mengikuti ujian'],
  [new RegExp(`(?<=^(?:besok |lusa )?(?:${KIN}|${ME}) )(?=(?!membutuh|memerlu|mencari|memiliki|mempunyai|menunggu|berharap|berada|bersedia)(?:(?:me|ber)\\p{L}{4,}|pindah|pulang|pergi|masak|operasi|dioperasi)(?!\\p{L}))(?=.*(?<!\\p{L})(?:besok|lusa|(?:minggu|bulan) depan)|(?<=^(?:besok|lusa) .*))`, 'iu'), 'akan '],
  [word(`(?<=^${ME} )meminjamkan(?= (?:sampai|hingga|besok|nanti|dulu)(?!\\p{L}))`), 'akan meminjamkannya'],

  // Which day. It doesn't know "lusa" at all ("I can come in the area"), so it gets "besok",
  // and the day is put right in English.
  [word('kemarin lusa'), 'dua hari yang lalu'],
  [word('(?<!besok.*)lusa(?!.*besok)'), 'besok'],
  [word('lusa'), 'the day after tomorrow'],
  [word(`(?<!(?:${DAYS.join('|')}|${NUMBER}) )malam (${DAYS.join('|')}|jum'at)`), nightBefore], // not "jam 7 malam Minggu", which may be either
  [word(`(?<=\\p{L} )(?<!(?:hari|pada|malam|setiap|tiap|sampai|hingga|dari|untuk|buat|sejak|dan|atau) )(${DAYS.join('|')})(?= (?:pagi|siang|sore|malam)(?!\\p{L}))`), 'pada $1'], // "I need a Sunday night"
  [word('habis(?= (?:subuh|zuhur|dzuhur|dhuhur|asar|ashar|mag?h?rib|isya|jumatan)(?!\\p{L}))|(?<=(?:datang|sana|sini|ambil|antar|bisa|besok) )habis(?= (?:kerja|makan|sekolah)(?!\\p{L}))'), 'setelah'],
  ...Object.entries({ ambil: 'mengambilnya', 'kembalikan|balikin': 'mengembalikannya', bawa: 'membawanya', perbaiki: 'memperbaikinya' })
    .map(([said, known]) => [word(`(?<=^(?:besok |nanti |pada \\p{L}+ \\p{L}+ )?${ME} )(?:${said})(?=(?: (?:besok|nanti|sekarang|pada|hari|${DAYS.join('|')}|at|jam|dulu|ya)(?!\\p{L}).*)?[.!]?$)`), `akan ${known}`]),

  // When, and since when.
  [word(`(?<!${ME} )mati lampu`), 'listrik mati'],
  [word('dari(?= (?:tadi|kemarin|semalam|pagi|subuh|siang|sore|malam)(?!\\p{L})(?! sampai| hingga))'), 'sejak'],
  [between('rusak|mati|padam|sakit|demam|hilang|nyala|menyala', `${NUMBER} (?:hari|minggu|bulan)(?! (?:yang )?lalu)`), 'selama '],
  [word(`(?<!${NUMBER} )(?:(?:jam|pukul)(?: (setengah))?|(setengah)) (${NUMBER})([.:]\\d\\d)?(?: (pagi|subuh|siang|sore|malam))?(?! (?:lewat|kurang|lebih)(?!\\p{L}))`), clock],
  [/(?<!\p{L})(?:sampai|hingga) at (?=\d)/giu, 'until '],
  [/(?<=(?<!\p{L})(?:dari|antara|dan|atau|sebelum|sesudah|setelah|sekitar|kira-kira|sejak) )at (?=\d)/giu, ''],
  [new RegExp(`(?<=(?<![\\p{L}\\d-])${ME} )(?=ke (?=.*(?:besok|lusa|nanti|sekarang|setelah|at \\d|ya$))(?!.*(?:kemarin|tadi|semalam)))`, 'giu'), 'akan '], // "I'm there now"
  [new RegExp(`(?<=^${ME} )(?=datang (?=.*(?:besok|lusa|nanti|sekarang|at \\d)))`, 'giu'), 'akan '], // "I arrived at 5"
  [word('(?:(?:lagi|sedang) )?otw'), 'on my way'],

  // Things to borrow or carry that it has no word for. It repeats an English word as it is.
  ...Object.entries({
    'gergaji(?! mesin| listrik)': 'saw', 'kunci inggris': 'wrench', tang: 'pliers', selang: 'hose', 'cangkul|pacul': 'hoe', sapu: 'broom', gerobak: 'cart',
    perban: 'bandage', terpal: 'tarp', 'wajan|penggorengan': 'frying pan', 'lemari (?:pakaian|baju)': 'wardrobe', lemari: 'cupboard',
  }).map(([said, thing]) => [word(`(?<=(?:punya|pinjam|meminjam|meminjamkan|angkat|mengangkat|pindahkan|memindahkan|butuh|perlu) )(?:${said})`), thing]),
  [word('(?<=(?:bersihkan|membersihkan|sapu|menyapu) )halaman(?: rumah)?'), 'yard'],
  [word(`(?<=^${ME} bisa (?:[\\p{L}\\d-]+ )+)gratis(?=(?: (?:hari|besok|lusa|nanti|setiap|tiap|malam|minggu)(?!\\p{L}))|[.!]|$)`), 'secara gratis'],
];

// Where a sentence ends although nobody said so. Not sure enough to write it into someone's
// post, but the model needs it.
const after = (said, then) => new RegExp(`(?<=(?<![\\p{L}-])${said})(?<!(?<!\\p{L})(?:karena|karna|sebab|soalnya|kalau|kalo|jika|bahwa|yang|dan|atau|tapi|tetapi|jadi|waktu|saat|ketika|sejak|setelah|sebelum|sampai|supaya|agar|biar|walau|meski|apa|apakah|semoga|mungkin|bilang|kata|katanya|tahu|tau|takut|mau|ingin|untuk|buat|sama|dengan|ke|dari|besok|ucapkan|mengucapkan|sampaikan|rasa|minta|mohon)) (?=${then})`, 'giu');
const PARENT = '(?:ibu|mama|bapak|ayah|papa|nenek|kakek)';
const BREAKS = [
  // "Dia" becomes "they", and in one sentence with "a child is missing" that made it several children.
  after(`(?:${KIN}(?: [\\p{L}\\d-]+){1,5}|${SOMEONE}(?: [\\p{L}\\d-]+){1,8})(?<!cari|jaga|bantu|temani|antar|jemput|lihat|rawat)`, `(?:dia|beliau) (?:butuh|perlu|belum|${NOT}|sudah|sedang|masih|di|bisa|mau|sakit|lapar|haus|jatuh|terluka|kedinginan|sendirian|(?:me)?pakai|pake|(?:me)?nangis)(?!\\p{L})`),
  after(`${KIN}(?: [\\p{L}\\d-]+){1,5}`, 'dia (?:tukang|ahli|guru|perawat|montir|mekanik)(?!\\p{L})'),
  after('(?:habis|baru|selesai) (?:di)?(?:operasi|melahirkan)', `(?:${NOT}|belum) (?:bisa|boleh|kuat)(?!\\p{L})`),
  after(`^${PARENT} sakit`, '(?:butuh|perlu) '),
  after(`${ME} (?:punya|ada)(?: [\\p{L}\\d-]+){1,4}`, '(?:bisa|boleh) (?:di\\p{L}|kamu )'),
  after('[\\p{L}\\d-]+ [\\p{L}\\d-]+', `nanti ${ME} |(?:terima kasih|makasih|maaf)(?: (?:banyak|ya|semua|semuanya|${CALL}))*[.!]?$`),
];

// Left without a full stop, these come out worse: "they haven not come", "Mother Pain".
const OPEN = new RegExp(`^(?:help, .*\\p{L}|(?:mereka|${THEY})(?: [\\p{L}-]+){2,4}|${PARENT} sakit)$`, 'iu');

// "Your house", said politely to whoever asked, became "my mother's house".
const REPLYING = [[word('(?<=rumah )(?:ibu|bapak|kakak|mbak|mas)(?= (?:ya|besok|nanti|sekarang|jam|di ?mana|saja|aja)(?!\\p{L})|[.,?!]|$)|^(?:ibu|bapak|kakak)(?= di ?mana)'), 'Anda']];

// Only in a post that asks for something, or in a question.
const ASKING = [
  [word('^bisa(?:kah)? (?:tolong )?(?:men)?jemput(?=.*\\?$)'), 'bisakah kamu menjemput'],
  [word('^bisa(?:kah)? (?:tolong )?mengantar(?=.*\\?$)'), 'bisakah kamu mengantar'],
  // Who needs it? Left out, it became "you want to borrow a ladder" and "it took 20 seats".
  [word('^(?:butuh|perlu)(?= (?!(?:waktu|berapa|ke|(?:me|ber)\\p{L}{3,})(?!\\p{L}))(?!.*\\?$))'), 'saya butuh'],
  [word('^perlu(?= (?:ke|(?:me|ber)\\p{L}{3,})(?!\\p{L})(?!.*\\?$))'), 'saya perlu'],
  [word('^(?:cari|nyari|mencari)(?= (?!.*\\?$))'), 'saya mencari'],
  [word('^(?:mau|ingin|pengen) (?:pinjam|meminjam)(?= (?!.*\\?$))'), 'saya mau pinjam'],
  [word(`^(?:bisa|boleh)(?:kah)? (?:${ME} )?(?:pinjam|meminjam)(nya)?`), (all, it = '') => `bolehkah saya meminjam${it}`], // "can you borrow"
  [word('mengantar(?= ke (?:rumah sakit|rs|puskesmas|klinik|dokter|bidan|ugd|igd)(?!\\p{L}))'), 'mengantar kami'],
  [word('meminjamkan(?= (?:sebentar|dulu|untuk|buat|besok|nanti|hari|malam|sampai|ke|kepada|dong|ya)(?!\\p{L})|[?.!,]|$)'), 'meminjamkan satu'], // lend what?
];

// ------------------------------------------------- machines

// "Mati" and "tidak menyala" come out as "I died" and "I don't light", but every machine comes
// out right as "rusak", broken. So the model is asked for that, and then it's said what it was.
const MACHINE = '(?:kipas|kulkas|freezer|tv|televisi|laptop|komputer|pc|ponsel|telepon|tablet|ac|mesin|kompor|setrika|blender|mixer|oven|microwave|rice cooker|dispenser|pompa|lampu|senter|baterai|aki|charger|printer|motor|mobil|sepeda listrik|radio|speaker|hair ?dryer|pengering|vacuum|penyedot|pemanas|water heater|genset|bor|gergaji listrik|jam (?:dinding|tangan)|modem|router|kamera|proyektor|alat|mine)';
const HERE = '(?:-?nya)?(?: (?!(?:rusak|mati|karena|kalau|sampai|tapi|orang|ikan|ayam|kucing|anjing|burung|tanaman)(?!\\p{L}))[\\p{L}\\d-]+){0,6}?';
const its = (things) => `(?<=(?<![\\p{L}\\d-])${things}${HERE} )`;
const WRONG = {
  dead: word(`${its(MACHINE)}mati`),
  out: word(`${its('(?:listrik|air|wifi|internet|sinyal)')}(?:mati|padam)`),
  "won't turn on": word(`(?<!^${ME} )(?:${NOT} (?:mau |bisa )?(?:me)?nyala|${NOT} bisa di(?:nyala|hidup)kan)|${its(MACHINE)}${NOT} (?:mau |bisa )?hidup`),
  broken: word(`${its(MACHINE)}error`),
};
const WORKS = word(`(?<=${its(MACHINE)}(?:masih|sudah|udah) )(?:bisa )?(?:(?:me)?nyala|hidup)`); // "still in flames"
const WONT = { is: "won't turn on", are: "won't turn on", was: "wouldn't turn on", were: "wouldn't turn on", 'has been': "hasn't turned on", 'have been': "haven't turned on" };

function sayWhatIsWrong(english, wrong) {
  if (wrong !== "won't turn on") return english.replace(/\b(broken|damaged)\b/g, wrong).replace(/\bbroke\b(?! down)/g, wrong === 'dead' ? 'died' : `was ${wrong}`);
  return english
    .replace(/\b(is|are|was|were|has been|have been) (still |also |suddenly )?(?:completely )?(?:broken|damaged)\b/g, (all, be, how = '') => how + WONT[be])
    .replace(/\bbroke\b(?! down)/g, "wouldn't turn on");
}

// ------------------------------------------------- what the model writes, and what was meant

// Indonesian verbs have no tense, and its model likes to guess the past: "My sewing machine
// was broken." Someone who asks for help and doesn't say when means now.
const WHEN = 'kemarin|tadi|semalam|dulu|lalu|waktu|ketika|saat|pas|setiap|tiap|sempat|pernah|sebelumnya';
const WAS = /\b(I was|was|were)(?= (?:\w+ly )?(broken|damaged|stuck|jammed|torn|cracked|leaking|leaked|flooded|dead|sick|hungry|thirsty|hot|cold|missing|gone|in the hospital)([.,;!?]|$| (and|again|now|in|on|at)\b))/g;
const IS = { 'I was': 'I am', was: 'is', were: 'are' };

// Nor do words for people tell men and women apart, and the model picks one.
const PERSON = '(?:anak|bayi|balita|adik|kakak|tetangga|teman|saudara|cucu|keponakan|sepupu|orang|pacar|dokter)';
const SHE = `(?:ibu|bu|mama|istri|nenek|tante|bibi|mbak|putri|${PERSON} (?:perempuan|cewek)|(?:ada|seorang) (?:perempuan|cewek|wanita|gadis))`;
const HE = `(?:bapak|pak|ayah|papa|suami|kakek|om|paman|mas|bang|putra|${PERSON} (?:laki-laki|lelaki|cowok)|(?:ada|seorang) (?:laki-laki|lelaki|cowok|pria))`;
const WHOSE = '(?<=\\b(?:my|your|our|his|her|their) )';
const FAMILY = [
  ['anak', 'son|boy|daughter|girl', 'child', 'children'],
  ['adik', `${WHOSE}(?:little |younger )?(?:brother|sister)`, 'younger sibling', 'younger siblings'],
  ['kakak', `${WHOSE}(?:big |older )?(?:brother|sister)`, 'older sibling', 'older siblings'],
  ['saudara', `${WHOSE}(?:brother|sister)`, 'sibling', 'siblings'],
  ['cucu', 'grandson|granddaughter', 'grandchild', 'grandchildren'],
  ['keponakan', 'nephew|niece', 'niece or nephew', 'nieces and nephews'],
  ['pacar', 'boyfriend|girlfriend', 'partner', 'partners'],
  ['orang', 'guy|man|woman', 'person', 'people'],
];

/** Who "dia" and "-nya" are: she, he, or they when the message doesn't tell. "It" for the cat. */
function whoIs(text) {
  const first = new RegExp(`(?<!\\p{L})${THEY}(?!\\p{L})`, 'iu').exec(text);
  const before = first
    ? text.slice(0, first.index).replace(/[^.!?]* (?:bisa|mau|akan) [\p{L}-]+ $/u, '') // "my wife can look after her": somebody else
    : text.replace(/\p{L}+nya(?!\p{L})/giu, ''); // "istrinya", whose wife?
  const named = (people) => has(before, `${people}(?:ku|mu|nya)?(?! (?:perempuan|cewek|laki|lelaki|cowok))`);
  if (named('(?:kucing|anjing|burung|kelinci|hewan)') && ![PERSON, SHE, HE].some(named)) return 'it';
  if (named(PERSON) || named(SHE) === named(HE)) return 'they';
  return named(SHE) ? 'she' : 'he';
}
const PRONOUNS = {
  he: {},
  she: { he: 'she', his: 'her', him: 'her', himself: 'herself' },
  it: { he: 'it', she: 'it', his: 'its', him: 'it', himself: 'itself' },
  they: { his: 'their', him: 'them', himself: 'themself', herself: 'themself', hers: 'theirs' },
};

const MEANT = [ // [when this was said, what the model writes, what it means]
  ['ada yang(?!.* (?:kamu|anda|kalian))', /(?<=\banyone (?:lend|help) )you /i, ''],
  ['sampai|hingga', /(?<=\blend it )to (?=\w+day\b)/, 'until '],
  ['(?<!besok.*)lusa(?!.*besok)', /\btomorrow(?: (morning|afternoon|evening|night))?\b/i, (all, part) => `${all[0] === 'T' ? 'The' : 'the'} day after tomorrow${part ? (part === 'night' ? ' at night' : ` in the ${part}`) : ''}`],
  ['jahit', /(?<=\b(?:can|could|anyone) )sewing\b(?! machine)/, 'sew'],
  ['sebentar', /\bfor a while\b/, 'for a bit'],
  ['sakit', /\bthey've hurt\b/, "they're sick"],
  ['mbak', /\bMr\. /, 'Ms. '],
  ['(?<!(?:hampir|mau|mulai|akan) )habis', /\b(?:is|was) (?:already )?(?:up|running out)\b/, 'has run out'],
  ['(?<!(?:hampir|mau|mulai|akan) )habis', /\b(?:are|were) (?:already )?(?:up|running out)\b/, 'have run out'],
  ['habis', /\bruns out\b/, 'has run out'],
  ['pulsa', /\bpulse\b/, 'phone credit'],
  ['obat(?! terlarang)', /\b(?:drugs?|(?:a )?cure)\b/, 'medicine'],
  ['(?<!sepeda.*)motor|sepeda motor', /\b(?:bike|bicycle)\b/, 'motorbike'],
  ['kompor', /\bStove\b/, 'stove'],
  ['bocor', /(?<=\b(?:is|was|are|were) )leaked\b/, 'leaking'],
  ['jam berapa', /(?<=\b[Ww]hat )hour\b/, 'time'],
  ['ada yang', /(?<!\bdoes )\banyone ha(?:s|ve)\b(?=.*\?$)/i, (all) => (all[0] === 'A' ? 'Does anyone have' : 'does anyone have')],
  ['ada yang', /^Anyone (?=(?:want|need|know)\b)/, 'Does anyone '],
  ['punya', /\bI(?:'m|'ve)? got\b(?! to\b)/, 'I have'],
  ['setrika', /\ba (?:setrika|iron)\b/, 'an iron'],
  ['boleh di\\p{L}+', /^Can be\b/, 'It can be'],
  ['^boleh', /^Can (?=just|take|pick|come|borrow|use)/, 'You can '],
  ['(?:men)?dorong', /\b(?:drive|encourage)\b/, 'push'],
  ['tinggal sendiri(?:an)?', /\blived alone\b/, 'lives alone'],
  ['(?:ada|siapa) yang mau', /(?<=\bwants? )to(?=\?$)/, 'it'],
  ['tangga(?:nya)?', /(?<=\b(?:borrow|lend|lend me|lend us|lend you) )(the |your |a |their )?stairs\b/, (all, a = 'a ') => `${a}ladder`],
];

const SENTENCES = /(?<=[.!?…]["”')]*)(\s+)(?=["“'(]*\p{Lu})/u;
const NEXT_MACHINE = new RegExp('(?<= (?:menyala|nyala|mati|rusak|padam)) dan (?=' + MACHINE + ' (?:angin )?(?:saya|aku|kami) )', 'giu');
const WHEN_FREE = '(?= (?:hari ini|besok|lusa|nanti|jam|pukul|hari (?:' + DAYS.join('|') + '))(?!\\p{L}))';
const AVAILABILITY = [
  [word('^(?:saya |aku )?tidak bisa' + WHEN_FREE), 'saya tidak tersedia'],
  [word('(?:^|(?<=, ))(?:saya |aku )?(?:bisanya|(?:cuma|hanya|baru) bisa)' + WHEN_FREE), 'saya hanya tersedia'],
];

/**
 * @param {string} text Indonesian with its punctuation
 * @param {'need' | 'offer' | 'reply'} [kind]
 * @param {(text: string) => Promise<string>} translate the model
 * @param {boolean} [pivot] make singular "they" explicit for other models
 * @returns {Promise<string>} English
 */
export async function fromIndonesian(text, kind, translate, pivot = false) {
  const isNow = kind === 'need' && !has(text, WHEN);
  // Both faults become "rusak" for the model. Keep each with its own appliance.
  const start = apply(POLITE, text).replace(NEXT_MACHINE, '. ').replace(/(?<=\. )\p{Ll}/gu, capital);
  let whole = BREAKS.reduce((all, end) => all.replace(end, '. '), start);
  if (whole !== start) whole = whole.replace(/(?<=\. )\p{Ll}/gu, (first) => first.toUpperCase()).replace(/(?<!\p{P})$/u, '.');
  const who = whoIs(whole);
  const parts = whole.split(SENTENCES); // every second one is the space between two sentences
  const english = [];
  for (const [index, part] of parts.entries()) english.push(index % 2 ? part : await sentence(part, parts.slice(0, index).join('')));
  return english.join('');

  async function sentence(said, before) {
    const rules = [...(kind === 'reply' ? REPLYING : []), ...REWORD, ...(kind === 'need' || said.endsWith('?') ? ASKING : [])];
    let words = apply(rules, said);
    if (kind === 'reply' && !said.endsWith('?')) words = apply(AVAILABILITY, words);
    // "Ada orang jatuh, dia...": one person, but the model writes "there were people falling".
    if (has(text, THEY)) words = words.replace(word('(?<=ada )orang(?! (?:yang|tua|lain)(?!\\p{L}))'), 'seseorang').replace(word('(?<=ada )orang(?= tua)'), 'seorang');
    if (who === 'they') words = words.replace(word(THEY), pivot ? 'orang ini' : 'mereka');
    words = words.replace(WORKS, (match, offset) =>
      /^ (?:tapi|tetapi) tidak berputar\b/i.test(words.slice(offset + match.length)) ? 'on' : 'berfungsi');

    // "My mower is broken. Can anyone lend me the mower?" That other mower is theirs.
    let isTheirs = false;
    const lent = word(`(?<=meminjamkan (?:${ME} )?)((?:[\\p{L}\\d-]+ ){0,3}?[\\p{L}\\d]+?)-?nya`);
    const isOwned = lent.test(words);
    words = words.replace(lent, (all, thing) => {
      isTheirs = has(before, `${thing}(?: [\\p{L}\\d-]+){0,3} ${ME}|${thing}ku`);
      return isTheirs ? 'satu' : all;
    });

    const wrong = [];
    for (const [what, pattern] of Object.entries(WRONG)) {
      words = words.replace(pattern, () => { wrong.push(what); return 'rusak'; });
    }

    // So does the last of several: "my child inside".
    if ((before && !/\p{P}$/u.test(words)) || OPEN.test(words) || (kind === 'need' && / rusak$/i.test(words))) words = capital(words) + '.';
    let english = await translate(/^\p{Lu}/u.test(said) ? capital(words) : words);
    english = english.replace(/\b(is|are|was|were|do|does|did|has|have|had|could|would|should)n not\b/gi, "$1n't");
    for (const [when, writes, means] of MEANT) if (has(said, when)) english = english.replace(writes, means);
    if (isNow) {
      english = english.replace(WAS, (was) => IS[was])
        .replace(/\bthere (was|were)\b/gi, (all, was) => all.replace(was, IS[was]))
        .replace(/(?<!\b(?:I|we|you|he|she|it|they) )\bdidn't (?=(work|turn on|start|stop|open|close|charge)\b)/gi, "won't ")
        .replace(/\bcould(n't| not)\b/g, (all, not) => (not === ' not' ? 'cannot' : "can't"));
    }
    // "Saya bisa datang" is a plan, not something from the past.
    if (has(said, 'bisa') && !has(text, WHEN)) english = english.replace(/\b(?:was|were) able to\b/g, 'can').replace(/\bcould have (?=come\b)/g, 'can ');
    if (new Set(wrong).size === 1 && !has(said, 'rusak')) english = sayWhatIsWrong(english, wrong[0]);
    if (has(said, 'kipas(?:ku|mu|nya)?') && !has(said, 'penggemar|kipas (?:tangan|lipat|plafon|langit-langit)')) {
      english = english.replace(/(?<!electric |ceiling |hand |folding |computer )\bfan(?=s?\b)/gi, 'electric fan')
        .replace(/\ba electric fan\b/gi, (a) => a[0] + 'n electric fan')
        .replace(/\b(electric fans?) (?:(?:is|are) dead|died)\b/gi, '$1 stopped working');
    }
    if (isTheirs && !pivot) english = english.replace(/\blend( me| us)? (one|it)\b/, 'lend$1 theirs');
    else if (isOwned) english = english.replace(/\blend( me| us)? (?:the|his|her)\b/, 'lend$1 their');

    const isTold = has(text, 'laki-laki|lelaki|cowok|perempuan|cewek|putra|putri');
    for (const [name, picked, one, many] of isTold ? [] : FAMILY) {
      if (has(said, `${name}(?:-${name})?(?:ku|mu|nya)?`)) english = english.replace(new RegExp(`(?<!\\w)(?:${picked})(s?)(?!\\w)`, 'gi'), (all, s) => (s ? many : one));
    }
    return english
      .replace(/\b(he|she|his|him|himself|herself|hers)\b/gi, (pronoun) => {
        const meant = PRONOUNS[who][pronoun.toLowerCase()] ?? pronoun;
        return /^\p{Lu}/u.test(pronoun) ? capital(meant) : meant;
      })
      .replace(/\b(they)'s(?= (?:been|got|had|gone)\b)/gi, "$1've").replace(/\b(they)'[sm]\b/gi, "$1're")
      .replace(/^\p{Ll}(?=[\p{L}'-]*(?:[ ,]|[.!?]*$))/u, (first) => first.toUpperCase());
  }
}
