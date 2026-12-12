// Operator interface strings. Malayalam UI can be chosen in Settings.
const STR = {
  en: {
    show: 'Show', bgLayer: 'Background', slideLayer: 'Slide', ovLayer: 'Overlays', audioLayer: 'Audio', clearAll: 'Clear all',
    live: 'Live Beam', songs: 'Songs', slides: 'Slides', design: 'Design', bible: 'Bible', lexicon: 'Lexicon', service: 'Service', notes: 'Notes', settings: 'Settings',
    preview: 'Preview', program: 'Live', black: 'Black', clear: 'Clear', logo: 'Logo', next: 'Next', prev: 'Prev', goLive: 'Go live',
    listen: 'Start listening', stopListen: 'Stop listening', transcript: 'Transcript', detections: 'Detected scriptures', autoBeam: 'Auto-show confident references',
    quickRef: 'Type a reference: John 3:16 · യോഹന്നാൻ 3:16 · Ps 23', search: 'Search', newSong: 'New song', import: 'Import', export: 'Export', save: 'Save', delete: 'Delete',
    title: 'Title', author: 'Author', lyrics: 'Lyrics', order: 'Order', manglish: 'Manglish typing', projector: 'Projector', stage: 'Stage display',
    open: 'Open', close: 'Close', follow: 'Follow singing', generate: 'Generate slides', generateAI: 'Generate with AI', present: 'Present',
    noSelection: 'Nothing selected', beamQuote: 'Show selection as quote', dismiss: 'Dismiss', speech: 'Speech', language: 'Language',
  },
  ml: {
    show: 'ഷോ', bgLayer: 'പശ്ചാത്തലം', slideLayer: 'സ്ലൈഡ്', ovLayer: 'ഓവർലേ', audioLayer: 'ശബ്ദം', clearAll: 'എല്ലാം മായ്ക്കുക',
    live: 'തത്സമയം', songs: 'ഗാനങ്ങൾ', slides: 'സ്ലൈഡുകൾ', design: 'രൂപകൽപ്പന', bible: 'ബൈബിൾ', lexicon: 'നിഘണ്ടു', service: 'ആരാധനാക്രമം', notes: 'കുറിപ്പുകൾ', settings: 'ക്രമീകരണം',
    preview: 'പ്രിവ്യൂ', program: 'തത്സമയം', black: 'കറുപ്പ്', clear: 'മായ്ക്കുക', logo: 'ലോഗോ', next: 'അടുത്തത്', prev: 'മുമ്പത്തേത്', goLive: 'സ്ക്രീനിൽ കാണിക്കുക',
    listen: 'ശ്രവണം തുടങ്ങുക', stopListen: 'ശ്രവണം നിർത്തുക', transcript: 'ലിഖിതരൂപം', detections: 'കണ്ടെത്തിയ വാക്യങ്ങൾ', autoBeam: 'ഉറപ്പുള്ള വാക്യങ്ങൾ സ്വയം കാണിക്കുക',
    quickRef: 'വാക്യം ടൈപ്പ് ചെയ്യുക: യോഹന്നാൻ 3:16 · John 3:16', search: 'തിരയുക', newSong: 'പുതിയ ഗാനം', import: 'ഇംപോർട്ട്', export: 'എക്സ്പോർട്ട്', save: 'സേവ്', delete: 'നീക്കുക',
    title: 'ശീർഷകം', author: 'രചയിതാവ്', lyrics: 'വരികൾ', order: 'ക്രമം', manglish: 'മംഗ്ലീഷ് ടൈപ്പിംഗ്', projector: 'പ്രൊജക്ടർ', stage: 'സ്റ്റേജ് ഡിസ്പ്ലേ',
    open: 'തുറക്കുക', close: 'അടയ്ക്കുക', follow: 'പാട്ടിനൊപ്പം നീങ്ങുക', generate: 'സ്ലൈഡുകൾ ഉണ്ടാക്കുക', generateAI: 'AI ഉപയോഗിച്ച് ഉണ്ടാക്കുക', present: 'അവതരിപ്പിക്കുക',
    noSelection: 'ഒന്നും തിരഞ്ഞെടുത്തിട്ടില്ല', beamQuote: 'തിരഞ്ഞെടുത്തത് ഉദ്ധരണിയായി കാണിക്കുക', dismiss: 'ഒഴിവാക്കുക', speech: 'സംസാരം', language: 'ഭാഷ',
  },
};
let lang = 'en';
export function setLang(l) { lang = STR[l] ? l : 'en'; }
export function t(key) { return STR[lang][key] || STR.en[key] || key; }
