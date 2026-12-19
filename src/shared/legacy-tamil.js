// Convert old "Bamini" Tamil font text (7-bit ASCII that looks like gibberish) to Unicode Tamil.
// Old Tamil Christian song sites and some song databases (VerseVIEW Tamil songs) store lyrics in
// Bamini font codes, for example "Mz;lth; vdf;fha;" = "ஆண்டவர் எனக்காய்".
// The map is an ordered list of [old text, Unicode Tamil] replacements (longest vowel/consonant groups first).

const RULES = [
  ["q{", "ஙு"],
  ["q_", "ஙூ"],
  ["Q{", "ஞு"],
  ["Q_", "ஞூ"],
  ["sp", "ளி"],
  ["hp", "ரி"],
  ["hP", "ரீ"],
  ["uP", "ரீ"],
  ["u;", "ர்"],
  ["h;", "ர்"],
  ["H", "ர்"],
  ["nfs", "கௌ"],
  ["Nfh", "கோ"],
  ["nfh", "கொ"],
  ["fh", "கா"],
  ["fp", "கி"],
  ["fP", "கீ"],
  ["F", "கு"],
  ["$", "கூ"],
  ["nf", "கெ"],
  ["Nf", "கே"],
  ["if", "கை"],
  ["f;", "க்"],
  ["f", "க"],
  ["nqs", "ஙௌ"],
  ["Nqh", "ஙோ"],
  ["nqh", "ஙொ"],
  ["qh", "ஙா"],
  ["qp", "ஙி"],
  ["qP", "ஙீ"],
  ["nq", "ஙெ"],
  ["Nq", "ஙே"],
  ["iq", "ஙை"],
  ["q;", "ங்"],
  ["q", "ங"],
  ["nrs", "சௌ"],
  ["Nrh", "சோ"],
  ["nrh", "சொ"],
  ["rh", "சா"],
  ["rp", "சி"],
  ["rP", "சீ"],
  ["R", "சு"],
  ["#", "சூ"],
  ["nr", "செ"],
  ["Nr", "சே"],
  ["ir", "சை"],
  ["r;", "ச்"],
  ["r", "ச"],
  ["n[s", "ஜௌ"],
  ["N[h", "ஜோ"],
  ["n[h", "ஜொ"],
  ["[h", "ஜா"],
  ["[p", "ஜி"],
  ["[P", "ஜீ"],
  ["[{", "ஜு"],
  ["[_", "ஜூ"],
  ["n[", "ஜெ"],
  ["N[", "ஜே"],
  ["i[", "ஜை"],
  ["[;", "ஜ்"],
  ["[", "ஜ"],
  ["nQs", "ஞௌ"],
  ["NQh", "ஞோ"],
  ["nQh", "ஞொ"],
  ["Qh", "ஞா"],
  ["Qp", "ஞி"],
  ["QP", "ஞீ"],
  ["nQ", "ஞெ"],
  ["NQ", "ஞே"],
  ["iQ", "ஞை"],
  ["Q;", "ஞ்"],
  ["Q", "ஞ"],
  ["nls", "டௌ"],
  ["Nlh", "டோ"],
  ["nlh", "டொ"],
  ["lp", "டி"],
  ["lP", "டீ"],
  ["lh", "டா"],
  ["b", "டி"],
  ["B", "டீ"],
  ["L", "டு"],
  ["^", "டூ"],
  ["nl", "டெ"],
  ["Nl", "டே"],
  ["il", "டை"],
  ["l;", "ட்"],
  ["l", "ட"],
  ["nzs", "ணௌ"],
  ["Nzh", "ணோ"],
  ["nzh", "ணொ"],
  ["zh", "ணா"],
  ["zp", "ணி"],
  ["zP", "ணீ"],
  ["Zh", "ணூ"],
  ["Z}", "ணூ"],
  ["nz", "ணெ"],
  ["Nz", "ணே"],
  ["iz", "ணை"],
  ["z;", "ண்"],
  ["Z", "ணு"],
  ["z", "ண"],
  ["njs", "தௌ"],
  ["Njh", "தோ"],
  ["njh", "தொ"],
  ["jh", "தா"],
  ["jp", "தி"],
  ["jP", "தீ"],
  ["Jh", "தூ"],
  ["J}", "தூ"],
  ["J", "து"],
  ["nj", "தெ"],
  ["Nj", "தே"],
  ["ij", "தை"],
  ["j;", "த்"],
  ["j", "த"],
  ["nes", "நௌ"],
  ["Neh", "நோ"],
  ["neh", "நொ"],
  ["eh", "நா"],
  ["ep", "நி"],
  ["eP", "நீ"],
  ["E}", "நூ"],
  ["Eh", "நூ"],
  ["E", "நு"],
  ["ne", "நெ"],
  ["Ne", "நே"],
  ["ie", "நை"],
  ["e;", "ந்"],
  ["e", "ந"],
  ["nds", "னௌ"],
  ["Ndh", "னோ"],
  ["ndh", "னொ"],
  ["dh", "னா"],
  ["dp", "னி"],
  ["dP", "னீ"],
  ["D}", "னூ"],
  ["Dh", "னூ"],
  ["D", "னு"],
  ["nd", "னெ"],
  ["Nd", "னே"],
  ["id", "னை"],
  ["d;", "ன்"],
  ["d", "ன"],
  ["ngs", "பௌ"],
  ["Ngh", "போ"],
  ["ngh", "பொ"],
  ["gh", "பா"],
  ["gp", "பி"],
  ["gP", "பீ"],
  ["G", "பு"],
  ["ng", "பெ"],
  ["Ng", "பே"],
  ["ig", "பை"],
  ["g;", "ப்"],
  ["g", "ப"],
  ["nks", "மௌ"],
  ["Nkh", "மோ"],
  ["nkh", "மொ"],
  ["kh", "மா"],
  ["kp", "மி"],
  ["kP", "மீ"],
  ["K", "மு"],
  ["%", "மூ"],
  ["nk", "மெ"],
  ["Nk", "மே"],
  ["ik", "மை"],
  ["k;", "ம்"],
  ["k", "ம"],
  ["nas", "யௌ"],
  ["Nah", "யோ"],
  ["nah", "யொ"],
  ["ah", "யா"],
  ["ap", "யி"],
  ["aP", "யீ"],
  ["A", "யு"],
  ["A+", "யூ"],
  ["na", "யெ"],
  ["Na", "யே"],
  ["ia", "யை"],
  ["a;", "ய்"],
  ["a", "ய"],
  ["nus", "ரௌ"],
  ["Nuh", "ரோ"],
  ["nuh", "ரொ"],
  ["uh", "ரா"],
  ["up", "ரி"],
  ["U", "ரு"],
  ["&", "ரூ"],
  ["nu", "ரெ"],
  ["Nu", "ரே"],
  ["iu", "ரை"],
  ["u", "ர"],
  ["nys", "லௌ"],
  ["Nyh", "லோ"],
  ["nyh", "லொ"],
  ["yh", "லா"],
  ["yp", "லி"],
  ["yP", "லீ"],
  ["Yh", "லூ"],
  ["Y}", "லூ"],
  ["Y", "லு"],
  ["ny", "லெ"],
  ["Ny", "லே"],
  ["iy", "லை"],
  ["y;", "ல்"],
  ["y", "ல"],
  ["nss", "ளௌ"],
  ["Nsh", "ளோ"],
  ["nsh", "ளொ"],
  ["sh", "ளா"],
  ["sP", "ளீ"],
  ["Sh", "ளூ"],
  ["S", "ளு"],
  ["ns", "ளெ"],
  ["Ns", "ளே"],
  ["is", "ளை"],
  ["s;", "ள்"],
  ["s", "ள"],
  ["Nth", "வோ"],
  ["nth", "வொ"],
  ["th", "வா"],
  ["tp", "வி"],
  ["tP", "வீ"],
  ["nts", "வௌ"],
  ["nt", "வெ"],
  ["Nt", "வே"],
  ["it", "வை"],
  ["t;", "வ்"],
  ["t", "வ"],
  ["noo", "ழௌ"],
  ["Noh", "ழோ"],
  ["noh", "ழொ"],
  ["oh", "ழா"],
  ["op", "ழி"],
  ["oP", "ழீ"],
  ["*", "ழூ"],
  ["O", "ழு"],
  ["no", "ழெ"],
  ["No", "ழே"],
  ["io", "ழை"],
  ["o;", "ழ்"],
  ["o", "ழ"],
  ["nws", "றௌ"],
  ["Nwh", "றோ"],
  ["nwh", "றொ"],
  ["wh", "றா"],
  ["wp", "றி"],
  ["wP", "றீ"],
  ["Wh", "றூ"],
  ["W}", "றூ"],
  ["W", "று"],
  ["nw", "றெ"],
  ["Nw", "றே"],
  ["iw", "றை"],
  ["w;", "ற்"],
  ["w", "ற"],
  ["n``", "ஹௌ"],
  ["N`h", "ஹோ"],
  ["n`h", "ஹொ"],
  ["`h", "ஹா"],
  ["`p", "ஹி"],
  ["`P", "ஹீ"],
  ["n`", "ஹெ"],
  ["N`", "ஹே"],
  ["i`", "ஹை"],
  ["`;", "ஹ்"],
  ["`", "ஹ"],
  ["n\\s", "ஷௌ"],
  ["N\\h", "ஷோ"],
  ["n\\h", "ஷொ"],
  ["\\h", "ஷா"],
  ["\\p", "ஷி"],
  ["\\P", "ஷீ"],
  ["n\\", "ஷெ"],
  ["N\\", "ஷே"],
  ["i\\", "ஷை"],
  ["\\;", "ஷ்"],
  ["\\", "ஷ"],
  ["n]s", "ஸௌ"],
  ["N]h", "ஸோ"],
  ["n]h", "ஸொ"],
  ["]h", "ஸா"],
  ["]p", "ஸி"],
  ["]P", "ஸீ"],
  ["n]", "ஸெ"],
  ["N]", "ஸே"],
  ["i]", "ஸை"],
  ["];", "ஸ்"],
  ["]", "ஸ"],
  [">", ","],
  ["m", "அ"],
  ["M", "ஆ"],
  ["<", "ஈ"],
  ["c", "உ"],
  ["C", "ஊ"],
  ["v", "எ"],
  ["V", "ஏ"],
  ["I", "ஐ"],
  ["x", "ஒ"],
  ["X", "ஓ"],
  ["xs", "ஔ"],
  ["/", "ஃ"],
  [",", "இ"],
  ["=", "ஸ்ரீ"],
  ["R+", "சூ"],
  ["G+", "பூ"],
  ["T+", "வூ"],
  ["t+", "வூ"],
  ["`{", "ஹு"],
  ["{`", "ஹு"],
  ["`_", "ஹூ"],
  ["\\{", "ஷு"],
  ["\\_", "ஷூ"],
  ["]{", "ஸு"],
  ["]_", "ஸூ"],
  ["T", "வு"],
  ["ää", ","],
  ["வு+", "வூ"],
  ["பு+", "பூ"],
  ["யு+", "யூ"],
  ["சு+", "சூ"],
  ["+", "ூ"],
  ["@", ";"]
];

// Section labels and English worship words stay in English when they sit inside Bamini text.
const KEEP_WORDS = 'verse|chorus|bridge|pre[\\s-]?chorus|tag|intro|outro|ending|interlude|refrain|hallelujah|halleluiah|alleluia|hosanna|emmanuel|immanuel|maranatha|abba|yeshua|yahweh|jehovah|saviour|savior|redeemer|messiah|selah|gloria|amen';
const KEEP = new RegExp(`\\b(?:${KEEP_WORDS})\\b`, 'gi');
// A line with any of these words is English (or a label), never old-font Tamil.
const IS_ENGLISH = new RegExp(`\\b(?:${KEEP_WORDS}|the|and|you|for|with|our|his|her|not|are|was|all|who|this|that|from|have|will|unto|thou|thee|lord|love|jesus|christ|sing|praise|glory)\\b`, 'i');
// The commonest English words (counted from English hymn lyrics). English translations often end
// a line with ";" ("Alleluia;", "Holy; holy; holy", "Yeshua; King of kings"), and a line like that
// must never be read as old-font Tamil and turned into Tamil letters.
const SHORT_EN = new Set('as we go is in on to of it he me my be do so no up us an am at or by if'.split(' '));
const COMMON_EN = new Set(`
the and his thy for with all that our will shall lord jesus from thee god love you him when thou are not
who come day there let but their may heart they your this now life soul praise have glory grace can
light way then christ where sing ever sin saviour them see what one how earth joy home name never more
away still while know king word peace holy above hear was its give sweet like has world rest thine here
heaven make free blood blessed land spirit great hand would bright night nor faith death mercy till tell
dear before song father own each which cross long keep high yet pray hearts good through happy savior
fear upon trust every voice save unto face down take out only true help bring near hath hope live must
just today time alone meet glad art care again throne souls divine over call her mine within work stand
find salvation eternal should made feet soon friend precious blest those glorious strength little
children man far son sorrow place forever men mighty angels truth some doth bless hast say though bear
right weary crown guide than might last die power why whose coming eyes hallelujah lead look too tis
days sea done into were full need seek thro hour did shine ring fair found dark follow sins saints well
came loving rise strong darkness morning yes fall tho faithful comes behold once died wonderful old thus
story dwell waiting such heav sun forth pure lost rejoice beautiful heavenly side pain blessing things
these vain cry songs living many new join child promise prayer end hands calling lamb foes whom poor
raise tears singing master praises around sky beyond wondrous turn send welcome round walk most heard
below golden deep set sinner been shore ones words along wait sinners evermore cannot skies could people
fill feel wilt safe comfort had without lift path receive rock sure onward presence pow victory grief
since gracious leave other lay trusting stay reign joyful part sight hail cheer head joys given mind
tender saved speak gone share shining gladness believe always show flow endless white perfect kingdom
none win sacred open whole everlasting loved clouds pass want best earthly gave friends wide eye cease
makes marching lives adore cast ways sound roll kind abide years born think city obey enter appear
redeemer gather nations gospel blessings leads bow dead brother past ready foe known sunshine eternity
arise pardon gives beauty woe nothing proclaim beneath hold race thought knows voices door shout waters
righteousness loves dost nigh strife said dying shadows hell calls shame house watch reach grave sad
spread grow gold prove shalt fly evil hosts oft breast fears brought grant works bliss won harvest ages
daily fail jehovah same rich better star because she arms fight teach guilt battle delight fire close
bid burden back gates service clear goodness tree gladly first sweetly humble low toil serve shepherd
journey cause sorrows view longer others bells calvary tongue against yield christian river command draw
hide going cares fountain triumph mother gain promised haste angel storm break flee ere surely arm morn
ask righteous freely learn wisdom wings laid nature law fold very redeemed wrath shed safely didst
pleasure sons worship breath awake message almighty weak bids ear music church loud sleep throng waves
smile banner zion forward stars led answer heavy nly left broken mansions gentle reigns refuge lips
himself thoughts after lie room thanks moment much yonder march nearer does distress spring mercies
shield gloom depart even doubt flesh judgment remember sinful return thousand hills both storms told
field run put road labor bound amen saves gate brings dust satan shadow band forget bread abroad tidings
mortal air filled lowly among kings boundless fast beside until tide move seed hopes pathway cold gifts
risen grateful calm guard ransomed walking wrong faint chorus delay snow stands wise news press ringing
aid willing ground wicked hours dread immortal sent hark sought mountain passing self birth trials hill
burdens gently paths lest endure rose mountains human year secure stray fields gift fills water courage
tread impart danger despair drink roam yea longing wear often off claim get sabbath sweetest step
alleluia prepare soldiers lies looking forsake greet sword glories crucified pride flowing valley seen
rejoicing body under kindness sake touch slain wave load indeed forgive highest justice honor treasure
host plead ill cleanse sacrifice billows youth firm wonders temple heed dwelling reward spirits bore
pleading trod age naught wash keeps sore few flowers shines stream summer resting pilgrim waits dawn
another silent wake any duty brighter hosanna sadness about saw suffer together called steps rapture
desire try sheep young wild dare tomb aye confess triumphant constant realms tempest bitter redemption
narrow saving servant watching judge wonder thyself cleansing ocean small forevermore hard bringing
therefore kept flood ray canst bestow ghost attend feast quickly healing conquer pleasures harm dim
footsteps employ keeping seat complete afar humbly trembling streams pity pay seem troubled washed loss
anguish brave secret plain deeds change falling war early seeking also burning trouble wealth desert
beams late ours hasten times thing awful chosen relief tonight school vict worthy flame remain lonely
swell bosom royal three cloud lands vale cometh astray bought flows promises lovely taste took nation
ransom defend dreary food dearest guilty cling present taught speed earnest israel wrought captain cup
feed peaceful tongues laws courts accept christmas crowns knew winds cries needs wounded listen paid
giving tear afford satisfied state thank woes upward grows evening feeble birds seems heal celestial
weep prince green rod unknown mourn treasures speaks rising blind form begin servants fame meek kindly
solemn prize increase stood carry weakness else strive remove majesty redeeming grieve fully wing
control joyfully heavens line telling rain read cruel blow clean sit conflict prevail powers book
praying redeem wants abode gathered says rage dreadful declare loyal army afraid myself holiness store
wander wind rule sigh sowing felt wand shade bible higher sunlight course ended mount sheaves weeping
abound frame joyous destroy fruit accord leaves stone riches soft truly favor borne supply beloved
helpless appears suffered jerusalem tenderly wounds perish renew deliver bleeding bloom commands count
went lot worlds safety repeat forgiven pursue something sweeter armor notes enough health shades strain
wherever mid tried honour amid behind deed troubles easter flock sink scorn unite merry goes sick seal
swift shelter twas patience dies heathen trumpet sway creation fell victorious brow pour smiling future
whatever choice proud zeal wish restore robes bend stormy aloud tells paradise altar temptation cheerful
eternally passed standing mansion belong farewell descend leading growing grain radiant hate portion
depths silence wine mouth worth smiles guiding oppressed bears softly glow exalted refrain scatter
dangers turned theme thorns abiding repose whisper vile bed flight release moments whilst witness
display liberty closer lifted dew ning ten holds fierce walls stain list victor lean wilderness homeward
dwells hears choose prepared comforter crimson plea assail fainting strains bondage blue doubts garden
tempter whosoever length hence image vengeance griefs rolling anew neath rays use wholly stranger
sufficient hidden sometimes midst rescue grand doom guest echo roar boast doing freedom tomorrow fount
embrace fallen anger enemies darkest bethlehem sow country morrow ascend nought gloomy believing silver
moon manger shew shown sends takes garments breaks betide reveal saith dove sovereign working measure
breathe happiness infinite vision lose brightness harps millions begun anchor pressing tribute
compassion clay mary pains sustain fresh drive short saying brethren breaking lambs bearing ago lights
offer hiding portals dry untold canaan guides fathers splendor crowned chains thirst across seas
pilgrims christians sounds robe patient judgments able jordan knowledge raging vast sees balm jesu fed
spotless midnight alway burdened twill don decay anthems record train thankful dawning linger pleasant
distant pastures possess matchless play neither lend fled almost aside trial laden swiftly temptations
conscience depend trace spend mankind falls anxious whence sounding swelling drear price starry ease
source toiling fade looks rough helping rywhere draws rely bind opened trees search sings built mourning
rally falter got cost ears crystal flag taken fruits comforts debt build leader aright precepts being
lofty between wretched veil sunny rings lamp tarry reap united tempted mild praising magnify due please
cheering resign bravely repent whispers bands wandered drifting captive inspire floods brightly clinging
boy mortals galilee height maker vows knowing springs broke bride throughout soldier tremble somebody
waste goal wound alas render fullness bold fleeting rocks met dream noble fain blissful bridegroom
counsel gay whiter merit countless strike cried prayers
`.split(/\s+/).filter(Boolean));

/** Convert Bamini-font text to Unicode Tamil. Other text is left as it is. */
export function convertBamini(text) {
  let s = String(text ?? '');
  if (!s) return s;
  // protect section labels ("Verse 2", "Chorus"…) from being turned into Tamil letters
  const kept = [];
  s = s.replace(KEEP, (w) => { kept.push(w); return `\uE000${kept.length - 1}\uE001`; });
  s = s.replace(/[\u2018\u2019]/g, "'");
  for (const [from, to] of RULES) s = s.split(from).join(to);
  return s.replace(/\uE000(\d+)\uE001/g, (_, i) => kept[+i]);
}

/** True when the text looks like Bamini-font Tamil (gibberish ASCII) and not English or Unicode. */
export function looksLikeLegacyTamil(text) {
  const s = String(text ?? '');
  if (s.trim().length < 3) return false;
  // already has Tamil or Malayalam Unicode letters: nothing to do
  if (/[\u0B80-\u0BFF\u0D00-\u0D7F]/.test(s)) return false;
  // plain English lyrics and labels are never in Bamini
  if (IS_ENGLISH.test(s)) return false;
  const letters = (s.match(/[A-Za-z]/g) || []).length;
  if (letters < 2) return false;
  const semis = (s.match(/;/g) || []).length;
  // Bamini Tamil is full of ";" (the virama / pulli); plain English is not
  if (semis < 1 || semis / letters < 0.05) return false;
  // English lines can have a ";" too. A line whose words are mostly common English words is English.
  const long = (s.toLowerCase().match(/[a-z]+/g) || []).filter((w) => w.length >= 3);
  if (long.length && long.filter((w) => COMMON_EN.has(w)).length / long.length >= 0.4) return false;
  // In Bamini a ";" sits inside a word ("vd;id", "nra;J Kbg;ghu;"); in English it ends a word
  // ("observed carefully;"). With no ";" inside a word, one ordinary lower-case English word
  // with a vowel means the line is English, not Bamini.
  if (!/[A-Za-z];[A-Za-z]/.test(s) && s.split(/\s+/).some((w) => {
    const t = w.replace(/^\W+|\W+$/g, '');
    if (!/^[a-z]+$/.test(t)) return false;
    return (t.length >= 3 && /[aeiou]/.test(t)) || (t.length === 2 && SHORT_EN.has(t));
  })) return false;
  const t = convertBamini(s);
  const tamil = (t.match(/[\u0B80-\u0BFF]/g) || []).length;
  const latin = (t.match(/[A-Za-z]/g) || []).length;
  if (tamil < letters * 0.6) return false;
  if (latin > letters * 0.3) return false;
  return /[\u0BBE-\u0BCD]/.test(t); // has Tamil vowel signs or virama
}

const TAMIL_SCRIPT = /[\u0B80-\u0BFF]/;

/**
 * A translation of an English or Malayalam song sometimes carries a line of Tamil from the source
 * (for example the song's Tamil “Hallelujah” left at the end of the English translation). Drop
 * Tamil lines when the rest of that section's translation is in another script. A translation that
 * is wholly Tamil, or a Tamil song, is left alone.
 */
function withoutStrayTamil(lines, mainHasTamil) {
  if (mainHasTamil || !Array.isArray(lines) || !lines.some((l) => TAMIL_SCRIPT.test(l))) return lines;
  const kept = lines.filter((l) => !TAMIL_SCRIPT.test(l));
  return kept.length ? kept : lines;
}

/** True when a song has a translation with Tamil lines mixed into another language. */
function hasStrayTamilTranslation(song) {
  const mainHasTamil = (song.sections || []).some((sec) => (sec.lines || []).some((l) => TAMIL_SCRIPT.test(l)));
  if (mainHasTamil || !song.translation || typeof song.translation !== 'object') return false;
  return Object.values(song.translation).some((lines) => Array.isArray(lines) && lines.some((l) => TAMIL_SCRIPT.test(l)) && lines.some((l) => !TAMIL_SCRIPT.test(l)));
}

/** Convert the parts of a song that are in the old Bamini font, and remove stray Tamil translation lines; leave the rest alone. */
export function fixLegacySong(song) {
  if (!song) return song;
  const fix = (x) => (looksLikeLegacyTamil(x) ? convertBamini(x) : x);
  const out = { ...song };
  if (out.title) out.title = fix(out.title);
  if (out.author) out.author = fix(out.author);
  if (Array.isArray(out.sections)) out.sections = out.sections.map((sec) => ({ ...sec, lines: (sec.lines || []).map(fix) }));
  if (out.translation && typeof out.translation === 'object') {
    const mainHasTamil = (out.sections || []).some((sec) => (sec.lines || []).some((l) => TAMIL_SCRIPT.test(l)));
    out.translation = Object.fromEntries(Object.entries(out.translation).map(([k, lines]) => [k, Array.isArray(lines) ? withoutStrayTamil(lines.map(fix), mainHasTamil) : fix(lines)]).filter(([, lines]) => (Array.isArray(lines) ? lines.length > 0 : !!lines)));
  }
  return out;
}

/** True if fixLegacySong would change anything in this song. */
export function hasLegacyTamilSong(song) {
  if (!song) return false;
  const hit = (x) => looksLikeLegacyTamil(x);
  if (hit(song.title) || hit(song.author)) return true;
  if ((song.sections || []).some((sec) => (sec.lines || []).some(hit))) return true;
  if (song.translation && typeof song.translation === 'object') {
    if (Object.values(song.translation).some((lines) => (Array.isArray(lines) ? lines.some(hit) : hit(lines)))) return true;
  }
  return hasStrayTamilTranslation(song);
}
