// ===== Static data: models, colours, templates, printers =====
// The model list follows the reference site's catalogue (docs/MODEL-CATALOGUE.md),
// with generic names where the original used a brand. `kit` says which settings
// panel and 3D builder a model uses: 'letterName' is the first, simpler panel in
// index.html (kept so designs saved with it still open), the others are in
// kits.js, and null means not built yet.
export const MODELS = [
  // [Arabic name, English name, version, kit]
  ['اسم بلغتين', 'Bilingual name', '1.0', 'bilingual'],
  ['ميدالية بأزرار كيبورد', 'Key-button name keychain', '1.0', 'keyName'],
  ['منظم مكتب بالاسم', 'Name desk organiser', '1.0', 'deskOrganiser'],
  ['حرف إطار واسم بالوسط', 'Letter frame with a name', '1.0', 'frame'],
  ['قرص خلفي للجوال بالاسم', 'Phone grip disc with name', '1.0', 'grip'],
  ['حرف واسم', 'Letter & name', '2.4', 'letterInlay'],
  ['لوحة QR', 'QR plaque', '1.0', 'qrPlaque'],
  ['ميدالية الاسم', 'Name tag keychain', '1.0', 'medallion'],
  ['لوحة وأشكال', 'Plaque with shapes', '1.0', 'plaque'],
  ['ميدالية لوحة سيارة', 'Car-plate keychain', '1.0', 'carPlate'],
  ['علامات نباتات', 'Plant markers', '1.0', 'markers'],
  ['لوحة خط عربي', 'Arabic calligraphy plaque', '1.0', 'calligraphy'],
  ['لوحة مواليد', 'Newborn plaque', '1.0', 'newborn'],
  ['لافتة كتابة واقفة', 'Standing word sign', '1.0', 'standSign'],
  ['ميدالية حرف واسم', 'Letter & name keychain', '1.0', 'keychain'],
  ['كليكر بزر كيبورد', 'Key-button clicker', '1.0', 'clicker'],
  ['اسم على شبكة عنكبوت', 'Name on a spider web', '1.0', 'spiderWeb'],
  ['حرف كبير مع اسم (22 سم)', 'Big letter with name (22 cm)', '1.0', 'bigLetter'],
  ['ستاند NFC', 'NFC stand', '1.0', 'nfcStand'],
  ['حرف برجلين متحركة', 'Letter with moving legs', '1.0', 'letterLegs'],
  ['زخرفة دائرية بالاسم', 'Round ornament with name', '1.0', 'ornament'],
  ['اسم بحروف مكعّبة', 'Block-letter name', '1.0', 'blockName'],
  ['الاسم من جهتين', 'Name readable both ways', '1.0', 'twoWay'],
  ['صمّم مزهريتك', 'Design your vase', '1.0', 'vase'],
  ['حرفين وقلب', 'Two letters and a heart', '1.0', 'twoLetters'],
  ['صينية اسبرسو', 'Espresso tray', '1.0', 'espressoTray'],
  ['ميدالية بستايل الألعاب', 'Game-style badge keychain', '1.0', 'gameBadge'],
  ['ميدالية بحروف مكعّبة', 'Block-letter keychain', '1.0', 'blockKeychain'],
  ['وسم اسم للشاحن', 'Charger cable name tag', '1.0', 'cableTag'],
  ['علبة حلاوة', 'Wrapped-sweet box', '1.0', 'sweetBox'],
  ['تقويم رمضان', 'Ramadan countdown calendar', '1.0', 'ramadan'],
  ['بطاقة العيدية بالاسم', 'Eid gift card with name', '1.0', 'eidCard'],
  ['ميدالية مفصّلية', 'Articulated name keychain', '1.0', 'hingeName'],
];
export const DEFAULT_MODEL = MODELS.findIndex(m => m[3] === 'letterInlay');

// Letter rule kept in one place (the «الحرف» fields and saved designs).
export const LETTER_OK = /^[A-Za-z0-9\u0621-\u063A\u0641-\u064A\u0660-\u0669]$/;

// Fonts for the models in kits.js (SIL Open Font License, see vendor/fonts/*-OFL.txt;
// Chewy, Yellowtail, Luckiest Guy, Permanent Marker and Ultra are Apache 2.0, see vendor/fonts/*-LICENSE.txt),
// files in vendor/fonts. Drawn on a canvas by shapes.js.
// v: variable font (any weight). extra: a second weight of a font already listed, shown only where a model names it. Family names are prefixed so they never clash
// with the page's own fonts.
export const FONTS = {
  tajawal:   { file: 'Tajawal-ExtraBold.ttf', w: 800, ar: 'تجوال — عريض', en: 'Tajawal — bold' },
  ruqaa:     { file: 'ArefRuqaa-Bold.ttf', w: 700, ar: 'عارف رقعة — رقعة', en: 'Aref Ruqaa — Ruqaa' },
  rakkas:    { file: 'Rakkas-Regular.ttf', w: 400, ar: 'رقاص — مزخرف', en: 'Rakkas — decorative' },
  lalezar:   { file: 'Lalezar-Regular.ttf', w: 400, ar: 'لالزار — عريض جدًا', en: 'Lalezar — heavy' },
  amiri:     { file: 'Amiri-Bold.ttf', w: 700, ar: 'أميري — نسخ', en: 'Amiri — Naskh' },
  reemkufi:  { file: 'ReemKufi-Variable.ttf', w: 700, v: true, ar: 'ريم كوفي — كوفي', en: 'Reem Kufi — Kufi' },
  cairo:     { file: 'Cairo-Variable.ttf', w: 900, v: true, ar: 'القاهرة — ثقيل', en: 'Cairo — black' },
  elmessiri: { file: 'ElMessiri-Variable.ttf', w: 700, v: true, ar: 'المسيري — عصري', en: 'El Messiri — modern' },
  marhey:    { file: 'Marhey-Variable.ttf', w: 700, v: true, ar: 'مرحي — مرح', en: 'Marhey — playful' },
  lemonada:  { file: 'Lemonada-Variable.ttf', w: 700, v: true, ar: 'ليمونادة — دائري (عربي/إنجليزي)', en: 'Lemonada — round (Arabic/Latin)' },
  pacifico:  { file: 'Pacifico-Regular.ttf', w: 400, ar: 'باسيفيكو — خط يد عريض', en: 'Pacifico — bold script' },
  lobster:   { file: 'Lobster-Regular.ttf', w: 400, ar: 'لوبستر — خط يد', en: 'Lobster — script' },
  dancing:   { file: 'DancingScript-Variable.ttf', w: 700, v: true, ar: 'دانسنغ — خط يد رشيق', en: 'Dancing Script — light script' },
  kaushan:   { file: 'KaushanScript-Regular.ttf', w: 400, ar: 'كاوشان — فرشاة', en: 'Kaushan — brush' },
  abril:     { file: 'AbrilFatface-Regular.ttf', w: 400, ar: 'أبريل — كلاسيكي عريض', en: 'Abril Fatface — classic heavy' },
  playfair:  { file: 'PlayfairDisplay-Variable.ttf', w: 900, v: true, ar: 'بلاي فير — فاخر', en: 'Playfair — elegant' },
  graduate:  { file: 'Graduate-Regular.ttf', w: 400, ar: 'جامعي — رفيع', en: 'Graduate — collegiate' },
  alfaslab:  { file: 'AlfaSlabOne-Regular.ttf', w: 400, ar: 'ألفا سلاب — جامعي عريض', en: 'Alfa Slab — heavy collegiate' },
  fredoka:   { file: 'Fredoka-Variable.ttf', w: 700, v: true, ar: 'فريدوكا — دائري', en: 'Fredoka — rounded' },
  titan:     { file: 'TitanOne-Regular.ttf', w: 400, ar: 'تايتن — دائري ثقيل', en: 'Titan One — heavy round' },
  bebas:     { file: 'BebasNeue-Regular.ttf', w: 400, ar: 'بيباس — طويل', en: 'Bebas — tall' },
  barlowc:   { file: 'BarlowCondensed-Bold.ttf', w: 700, ar: 'بارلو — ضيق', en: 'Barlow — condensed' },
  archivo:   { file: 'Archivo-Variable.ttf', w: 800, v: true, ar: 'أرشيفو — عريض', en: 'Archivo — bold' },
  roboto:    { file: 'Roboto-Variable.ttf', w: 900, v: true, ar: 'روبوتو — ثقيل', en: 'Roboto — black' },
  inter:     { file: 'Inter-Variable.ttf', w: 800, v: true, ar: 'إنتر — حديث', en: 'Inter — modern' },
  kufi:      { file: 'NotoKufiArabic-Variable.ttf', w: 500, v: true, ar: 'نوتو كوفي — خفيف', en: 'Noto Kufi — light' },
  kufi4:     { file: 'NotoKufiArabic-Variable.ttf', w: 400, v: true, extra: true, ar: 'نوتو كوفي — رفيع', en: 'Noto Kufi — thin' },
  kufi9:     { file: 'NotoKufiArabic-Variable.ttf', w: 900, v: true, extra: true, ar: 'نوتو كوفي — أعرض', en: 'Noto Kufi — heaviest' },
  kufi8:     { file: 'NotoKufiArabic-Variable.ttf', w: 800, v: true, extra: true, ar: 'نوتو كوفي — عريض', en: 'Noto Kufi — bold' },
  plexar:    { file: 'IBMPlexSansArabic-Bold.ttf', w: 700, ar: 'آي بي إم بلكس — واضح', en: 'IBM Plex Arabic — clear' },
  almarai:   { file: 'Almarai-ExtraBold.ttf', w: 800, ar: 'المراعي — عريض', en: 'Almarai — bold' },
  cinzel:    { file: 'Cinzel-Variable.ttf', w: 900, v: true, ar: 'سينزل — كلاسيكي', en: 'Cinzel — classic' },
  tinos:     { file: 'Tinos-Bold.ttf', w: 700, ar: 'Times — سيريف كلاسيكي', en: 'Tinos — classic serif' },
  yellowtail: { file: 'Yellowtail-Regular.ttf', w: 400, ar: 'يلوتيل', en: 'Yellowtail' },
  greatvibes: { file: 'GreatVibes-Regular.ttf', w: 400, ar: 'غريت فايبس (رفيع)', en: 'Great Vibes (thin)' },
  amiriquran: { file: 'AmiriQuran-Regular.ttf', w: 400, ar: 'نسخ قرآني (Amiri Quran)', en: 'Amiri Quran — Quranic naskh' },
  anton: { file: 'Anton-Regular.ttf', w: 400, ar: 'Anton — طويل ثقيل', en: 'Anton — tall heavy' },
  ruqaaink: { file: 'ArefRuqaaInk-Bold.ttf', w: 700, ar: 'رقعة حبر', en: 'Aref Ruqaa Ink — inked Ruqaa' },
  bangers: { file: 'Bangers-Regular.ttf', w: 400, ar: 'Bangers — كوميك', en: 'Bangers — comic' },
  blackops: { file: 'BlackOpsOne-Regular.ttf', w: 400, ar: 'Black Ops One — عسكري', en: 'Black Ops One — stencil' },
  bungee: { file: 'Bungee-Regular.ttf', w: 400, ar: 'Bungee — شارع', en: 'Bungee — street' },
  changa: { file: 'Changa-Variable.ttf', w: 800, v: true, ar: 'تشانجا — عصري', en: 'Changa — modern' },
  gulzar: { file: 'Gulzar-Regular.ttf', w: 400, ar: 'نستعليق متدرّج (Gulzar)', en: 'Gulzar — Nastaliq' },
  harmattan: { file: 'Harmattan-Bold.ttf', w: 700, ar: 'هرمتان', en: 'Harmattan' },
  jomhuria: { file: 'Jomhuria-Regular.ttf', w: 400, ar: 'جمهورية', en: 'Jomhuria' },
  katibeh: { file: 'Katibeh-Regular.ttf', w: 400, ar: 'كاتبة — خط يد سميك', en: 'Katibeh — thick hand' },
  kufam: { file: 'Kufam-Variable.ttf', w: 900, v: true, ar: 'كوفام — كوفي', en: 'Kufam — Kufi' },
  lateef: { file: 'Lateef-Bold.ttf', w: 700, ar: 'لطيف', en: 'Lateef' },
  lobster2: { file: 'LobsterTwo-Bold.ttf', w: 700, ar: 'Lobster Two — مائل', en: 'Lobster Two — slanted' },
  luckiest: { file: 'LuckiestGuy-Regular.ttf', w: 400, ar: 'Luckiest Guy — كرتوني', en: 'Luckiest Guy — cartoon' },
  markazi: { file: 'MarkaziText-Variable.ttf', w: 700, v: true, ar: 'مركزي', en: 'Markazi Text' },
  mirza: { file: 'Mirza-Bold.ttf', w: 700, ar: 'ميرزا', en: 'Mirza' },
  naskh: { file: 'NotoNaskhArabic-Variable.ttf', w: 700, v: true, ar: 'نوتو نسخ', en: 'Noto Naskh' },
  nastaliq: { file: 'NotoNastaliqUrdu-Variable.ttf', w: 700, v: true, ar: 'نستعليق (Noto)', en: 'Noto Nastaliq' },
  marker: { file: 'PermanentMarker-Regular.ttf', w: 400, ar: 'Permanent Marker — قلم', en: 'Permanent Marker — marker pen' },
  poppins: { file: 'Poppins-Black.ttf', w: 900, ar: 'Poppins — حديث', en: 'Poppins — modern' },
  qahiri: { file: 'Qahiri-Regular.ttf', w: 400, ar: 'قاهري', en: 'Qahiri' },
  rubik: { file: 'Rubik-Variable.ttf', w: 900, v: true, ar: 'Rubik — حديث (عربي/إنجليزي)', en: 'Rubik — modern (Arabic/Latin)' },
  righteous: { file: 'Righteous-Regular.ttf', w: 400, ar: 'Righteous — عصري', en: 'Righteous — modern' },
  russo: { file: 'RussoOne-Regular.ttf', w: 400, ar: 'Russo One — رياضي', en: 'Russo One — sporty' },
  ruwudu: { file: 'Ruwudu-Regular.ttf', w: 400, ar: 'رؤودو', en: 'Ruwudu' },
  scheherazade: { file: 'ScheherazadeNew-Bold.ttf', w: 700, ar: 'شهرزاد', en: 'Scheherazade New' },
  shrikhand: { file: 'Shrikhand-Regular.ttf', w: 400, ar: 'Shrikhand — مائل فاخر', en: 'Shrikhand — fancy slanted' },
  ultra: { file: 'Ultra-Regular.ttf', w: 400, ar: 'Ultra — جامعي ثقيل', en: 'Ultra — heavy varsity' },
  mada:      { file: 'Mada-Variable.ttf', w: 800, v: true, ar: 'مدى — حديث', en: 'Mada — modern' },
  baloo:     { file: 'Baloo2-Variable.ttf', w: 800, v: true, ar: 'بالو — دائري', en: 'Baloo — round' },
  lilita:    { file: 'LilitaOne-Regular.ttf', w: 400, ar: 'ليليتا — عريض', en: 'Lilita One — bold' },
  chewy:     { file: 'Chewy-Regular.ttf', w: 400, ar: 'تشوي — مرح', en: 'Chewy — playful' },
  baloobh:   { file: 'BalooBhaijaan2-Variable.ttf', w: 800, v: true, ar: 'بالو بهيجان — دائري (عربي)', en: 'Baloo Bhaijaan — round (Arabic)' },
};
// Body colours offered in «الألوان» (key → i18n label 'c.<key>').
export const COLORS = [
  ['navy', '#1b2a41'], ['red', '#c8102e'], ['green', '#2e5e4e'],
  ['blue', '#1f4e9c'], ['beige', '#e9e4d8'], ['maroon', '#8a1538'],
];

export const LETTER_FONT_KEYS = ['bold', 'deco', 'thin'];
export const NAME_FONT_KEYS = ['tajawal', 'lalezar', 'rakkas', 'ruqaa'];

// Limits mirror the inputs in index.html.
export const LIMITS = { size: [40, 220], depth: [4, 60], thickness: [0.2, 2], name: 30 };

export const DEFAULT_DESIGN = {
  letter: 'A', letterFont: 'bold', name: 'اسم تجريبي', nameFont: 'tajawal',
  thickness: 0.6, size: 120, depth: 20, color: '#1b2a41',
  // a new design starts on «حرف واسم» with its own defaults
  kit: 'letterInlay', params: null,
};

// Templates keep the letter and name and change everything else.
export const TEMPLATES = [
  { key: 'classic', letterFont: 'bold', nameFont: 'tajawal', thickness: 0.6, size: 120, depth: 20, color: '#1b2a41' },
  { key: 'deco',    letterFont: 'deco', nameFont: 'rakkas',  thickness: 0.8, size: 140, depth: 20, color: '#8a1538' },
  { key: 'thin',    letterFont: 'thin', nameFont: 'tajawal', thickness: 0.6, size: 160, depth: 12, color: '#e9e4d8' },
  { key: 'ruqaa',   letterFont: 'bold', nameFont: 'ruqaa',   thickness: 1.0, size: 100, depth: 20, color: '#2e5e4e' },
];

// Build volumes in mm (x × y × z) from the manufacturers' published specs.
// Check them against the current spec sheets before relying on them commercially.
export const PRINTERS = [
  { maker: 'Bambu Lab', name: 'Bambu Lab A1', bed: [256, 256, 256] },
  { maker: 'Bambu Lab', name: 'Bambu Lab A1 mini', bed: [180, 180, 180] },
  { maker: 'Bambu Lab', name: 'Bambu Lab P1S', bed: [256, 256, 256] },
  { maker: 'Bambu Lab', name: 'Bambu Lab X1 Carbon', bed: [256, 256, 256] },
  { maker: 'Prusa', name: 'Prusa MK4', bed: [250, 210, 220] },
  { maker: 'Prusa', name: 'Prusa MINI+', bed: [180, 180, 180] },
  { maker: 'Creality', name: 'Creality Ender-3 V3 SE', bed: [220, 220, 250] },
  { maker: 'Creality', name: 'Creality K1', bed: [220, 220, 250] },
  { maker: 'Elegoo', name: 'Elegoo Neptune 4 Pro', bed: [225, 225, 265] },
];
