import { SEAM, col, fit, font, part, rng, sel, tab, txt } from './shared.js';

// Common names with their vowel marks, for «بطاقة العيدية». A name typed with its own marks is kept as typed.
const HARAKAT = Object.fromEntries(('دلال:دَلَال محمد:مُحَمَّد أحمد:أَحْمَد فاطمة:فَاطِمَة عائشة:عَائِشَة نورة:نُورَة سارة:سَارَة مريم:مَرْيَم '
  + 'ليان:لَيَان جود:جُود ريم:رِيم هند:هِنْد علي:عَلِيّ عمر:عُمَر خالد:خَالِد عبدالله:عَبْدُالله عبدالرحمن:عَبْدُالرَّحْمَن '
  + 'عبدالعزيز:عَبْدُالعَزِيز فهد:فَهْد سلمان:سَلْمَان يوسف:يُوسُف إبراهيم:إِبْرَاهِيم سعود:سُعُود تركي:تُرْكِي ناصر:نَاصِر '
  + 'سلطان:سُلْطَان حمد:حَمَد راشد:رَاشِد لمى:لَمَى رهف:رَهَف غلا:غَلَا شهد:شَهْد رنا:رَنَا دانة:دَانَة حصة:حِصَّة '
  + 'منيرة:مُنِيرَة لطيفة:لَطِيفَة جواهر:جَوَاهِر العنود:العَنُود أمل:أَمَل غيث:غَيْث عباس:عَبَّاس زياد:زِيَاد ياسر:يَاسِر '
  + 'ماجد:مَاجِد بدر:بَدْر مشاري:مِشَارِي نواف:نَوَّاف فيصل:فَيْصَل حسن:حَسَن حسين:حُسَيْن مها:مَهَا نوف:نُوف '
  + 'جنى:جَنَى تالا:تَالَا لين:لِين رغد:رَغَد وعد:وَعْد ديما:دِيمَا هيا:هَيَا نايف:نَايِف بندر:بَنْدَر طلال:طَلَال '
  + 'مازن:مَازِن هاني:هَانِي سامي:سَامِي كريم:كَرِيم مالك:مَالِك آدم:آدَم سلمى:سَلْمَى ملك:مَلَك جمانة:جُمَانَة')
  .split(' ').map(x => x.split(':')));
const withHarakat = name => name.trim().split(/\s+/).map(w => (/[\u064B-\u0652]/.test(w) ? w : HARAKAT[w] ?? w)).join(' ');


// «بطاقة العيدية بالاسم»: an Eid card with the name, “Eid Mubarak” and ornaments.
export const eidCard = {
  nameKey: 'name',
  tabs: [
    tab('الاسم', 'Name',
      txt('name', 'الاسم', 'Name', 'دلال', 20),
      font('font', 'الخط', 'Font', 'ruqaa', ['amiriquran', 'katibeh', 'ruqaa', 'gulzar', 'nastaliq', 'amiri', 'scheherazade', 'lateef', 'mirza', 'qahiri', 'ruwudu', 'harmattan', 'reemkufi', 'kufam', 'rakkas', 'marhey', 'lalezar']),
      sel('harakat', 'تشكيل الاسم (الحركات)', 'Name diacritics', 'auto', [['auto', 'تلقائي للأسماء الشائعة — وأي اسم اكتب حركاته بنفسك', 'Automatic for common names — type them yourself for any other'], ['none', 'بدون تشكيل', 'None']]),
      sel('deco', 'زخرفة حول الاسم', 'Decoration round the name', 'none', [['full', 'كاملة', 'Full'], ['light', 'خفيفة', 'Light'], ['none', 'بدون', 'None']]),
      rng('ns', 'حجم الاسم %', 'Name size %', 100, 60, 130)),
    tab('عيد مبارك', 'Eid Mubarak',
      sel('eid', 'شكل «عيد مبارك»', '“Eid Mubarak” style', 'ruqaa', [['ruqaa', 'رقعة', 'Ruqaa'], ['rakkas', 'مزخرف', 'Decorative'], ['reemkufi', 'كوفي', 'Kufi'], ['lalezar', 'عريض', 'Heavy'], ['marhey', 'مرح', 'Playful']]),
      rng('el', 'طول «عيد مبارك» % (أقل = أقل مطّ)', '“Eid Mubarak” length % (less = less stretch)', 86, 70, 100)),
    tab('المقاس', 'Size',
      rng('W', 'العرض (مم)', 'Width (mm)', 60.5, 55, 75, 0.5),
      rng('L', 'الطول (مم)', 'Length (mm)', 100, 90, 120),
      rng('T', 'السماكة (مم)', 'Thickness (mm)', 1.6, 1.2, 3, 0.1)),
    tab('الألوان', 'Colours', col('c1', 'البطاقة', 'Card', '#f4f1ea'), col('c2', 'الإطار والزخرفة', 'Frame and ornaments', '#1b2a5c'), col('c3', 'الاسم', 'Name', '#b8962e'), col('c4', 'عيد مبارك', 'Eid Mubarak', '#b8962e')),
  ],
  async build(p, S) {
    await Promise.all([S.loadFont(p.font, p.name || 'ا'), S.loadFont(p.eid, 'عيد مبارك')]);
    const { W, L, T } = p, g = S.grid({ x0: -W / 2 - 2, y0: -L / 2 - 2, x1: W / 2 + 2, y1: L / 2 + 2 });
    const cardF = S.draw(g, c => { c.beginPath(); c.roundRect(-W / 2, -L / 2, W, L, 5); c.fill(); });
    // a long slot near one edge holds the folded money
    const card = S.subtract(cardF, S.draw(g, c => { c.beginPath(); c.roundRect(-W / 2 + 5, -L / 2 + 10, 4, L - 20, 2); c.fill(); }));
    const E = fit(S, 'عيد مبارك', p.eid, L * 0.16, (W - 22) * p.el / 100), ey = L / 2 - 8 - E.bh / 2;
    const eid = S.draw(g, c => E.draw(c, 0, ey));
    const nm = p.harakat === 'auto' ? withHarakat(p.name) : p.name.replace(/[\u064B-\u0652]/g, '');
    if (nm !== p.name) await S.loadFont(p.font, nm);
    const N = fit(S, nm, p.font, L * 0.2 * p.ns / 100, Math.min(W - 24, (W - 26) * p.ns / 100)), ny = -L * 0.06;
    const name = N && S.intersect(S.offset(S.draw(g, c => N.draw(c, 0, ny)), 0.2), S.offset(cardF, -4.5));
    const deco = p.deco === 'none' ? [] : [S.subtract(S.offset(cardF, -2.5), S.offset(cardF, -3.5))];
    if (N && p.deco !== 'none') {
      const sx = N.bw / 2 + 5, sy = N.bh / 2 + 4;
      deco.push(S.symbol(g, 'sparkle', [[-sx, ny + sy], [sx, ny - sy]], 7));
      if (p.deco === 'full') {
        deco.push(S.symbol(g, 'star', [[sx, ny + sy], [-sx, ny - sy]], 4.5));
        deco.push(S.symbol(g, 'crescentStar', [[0, -L / 2 + 14]], 12));
        deco.push(S.symbol(g, 'lantern', [[-W / 2 + 10, -L / 2 + 16], [W / 2 - 10, -L / 2 + 16]], 11));
      }
    }
    const decoF = deco.length ? S.subtract(S.intersect(S.union(...deco), S.offset(card, -2.5)), S.offset(name ? S.union(eid, name) : eid, 0.8)) : null;
    return [
      part('البطاقة', 'card', p.c1, S.extrude(card, 0, T)),
      decoF && part('الإطار والزخرفة', 'ornaments', p.c2, S.extrude(decoF, T - SEAM, T + 0.8)),
      name && part('الاسم', 'name', p.c3, S.extrude(name, T - SEAM, T + 1)),
      part('عيد مبارك', 'eid', p.c4, S.extrude(eid, T - SEAM, T + 0.8)),
    ].filter(Boolean);
  },
};
