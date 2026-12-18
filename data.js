// ===== Static data: models, colours, templates, printers =====
// Model names are placeholders — replace them with your own catalogue.

// Each model sets the settings that suit it (fonts, outline, size, depth, colour);
// like the templates, it keeps the letter and name the user typed.
// p(letterFont, nameFont, thickness mm, size mm, depth mm, colour key from COLORS)
const p = (letterFont, nameFont, thickness, size, depth, color) => ({ letterFont, nameFont, thickness, size, depth, color });

export const MODELS = [
  // [Arabic name, English name, version, downloads, settings]
  ['ميدالية مفاتيح بالاسم', 'Name keychain', '1.5', 51,       p('bold', 'lalezar', 0.8, 40, 5, 'red')],
  ['حامل أقلام بالاسم', 'Name pen holder', '1.5', 28,          p('bold', 'tajawal', 0.6, 100, 40, 'navy')],
  ['حرف مع إطار واسم', 'Framed letter & name', '1.8', 13,      p('deco', 'rakkas', 0.8, 140, 15, 'maroon')],
  ['حامل جوال باسمك', 'Name phone stand', '1.0', 0,            p('bold', 'lalezar', 0.8, 120, 30, 'blue')],
  ['حرف واسم', 'Letter & name', '2.4', 30,                     p('bold', 'tajawal', 0.6, 120, 20, 'navy')],
  ['لوحة باركود', 'Barcode plaque', '1.6', 19,                  p('thin', 'tajawal', 0.6, 150, 6, 'beige')],
  ['ميدالية الاسم', 'Name medallion', '1.5', 241,               p('bold', 'tajawal', 0.8, 50, 5, 'green')],
  ['لوحة وأشكال', 'Plaque with shapes', '1.6', 66,              p('deco', 'rakkas', 0.8, 160, 8, 'beige')],
  ['ميدالية بشكل لوحة', 'Plaque keychain', '1.2', 9,           p('thin', 'tajawal', 0.6, 45, 5, 'blue')],
  ['علامات للنباتات', 'Plant markers', '1.0', 4,                p('bold', 'lalezar', 1.0, 60, 4, 'green')],
  ['لوحة بخط عربي', 'Arabic script plaque', '1.3', 17,          p('deco', 'ruqaa', 1.0, 180, 10, 'maroon')],
  ['اسم بلغتين', 'Bilingual name', '1.1', 22,                   p('thin', 'tajawal', 0.6, 120, 12, 'navy')],
  ['لوحة مواليد', 'Newborn plaque', '1.0', 11,                  p('thin', 'rakkas', 0.8, 160, 10, 'beige')],
  ['لافتة مكتب واقفة', 'Standing desk sign', '1.4', 8,          p('bold', 'tajawal', 0.8, 180, 25, 'navy')],
  ['قاعدة أكواب', 'Coaster', '1.0', 5,                          p('bold', 'lalezar', 0.8, 90, 4, 'red')],
  ['فاصل كتب بالاسم', 'Name bookmark', '1.2', 14,               p('thin', 'tajawal', 0.6, 50, 4, 'maroon')],
  ['مغناطيس ثلاجة', 'Fridge magnet', '1.0', 3,                  p('bold', 'lalezar', 0.8, 60, 6, 'red')],
  ['علبة هدايا صغيرة', 'Small gift box', '1.1', 7,              p('deco', 'rakkas', 0.8, 80, 40, 'maroon')],
];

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
