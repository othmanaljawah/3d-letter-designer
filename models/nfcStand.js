import { ALL_FONTS, KIT_IMAGES, PIC_MODES, PRINT_TAB, SEAM, col, fit, font, img, part, picField, rng, sel, slotStand, sq, tab, txt } from './shared.js';

const ICONS = [['phone', 'هاتف', 'Phone'], ['chat', 'محادثة', 'Chat'], ['globe', 'موقع إلكتروني', 'Website'], ['mail', 'بريد', 'Mail'],
  ['camera', 'كاميرا', 'Camera'], ['pin', 'موقع على الخريطة', 'Map pin'], ['heart', 'قلب', 'Heart'], ['star', 'نجمة', 'Star'],
  ['note', 'نوتة موسيقية', 'Music note'], ['house', 'بيت', 'House'], ['sparkle', 'لمعة', 'Sparkle'], ['gem', 'جوهرة', 'Gem']];

// «ستاند NFC»: an arch plate with a pocket for an NFC sticker, a circle, a line of text and three icon buttons.
export const nfcStand = {
  nameKey: 'title',
  tabs: [
    tab('الشعار', 'Logo',
      img('plateLogo', 'شعارك على اللوحة (PNG شفاف أو صورة بخلفية فاضية) — اختياري', 'Your logo on the plate (transparent PNG or plain background) — optional'),
      { ...sel('plateMode', 'ما يُطبع من الشعار', 'Which parts of the logo', 'dark', PIC_MODES), when: p => !!p.plateLogo },
      rng('plateSize', 'حجم الشعار %', 'Logo size %', 100, 30, 160),
      txt('title', 'نص تحت الدائرة (لو ما فيه شعار)', 'Text under the circle (when there is no logo)', 'قرّب جوالك', 24),
      font('font', 'الخط', 'Font', 'cairo', ALL_FONTS)),
    tab('دائرة القوس', 'Arch circle',
      sel('circle', 'داخل دائرة القوس', 'Inside the arch circle', 'none', [['none', 'فاضية', 'Empty'], ['img', 'شعار (صورة)', 'A logo (picture)']]),
      { ...img('logo', 'ارفع الشعار', 'Upload the logo'), when: p => p.circle === 'img' },
      { ...sel('logoMode', 'ما يُطبع من الشعار', 'Which parts of the logo', 'dark', PIC_MODES), when: p => p.circle === 'img' && !!p.logo },
      { ...rng('logoSize', 'حجم الشعار %', 'Logo size %', 100, 30, 160), when: p => p.circle === 'img' }),
    tab('الأزرار', 'Buttons',
      sel('irot', 'اتجاه أيقونات الأزرار', 'Button icon direction', '0', [['0', '1 — الطبيعي', '1 — upright'], ['1', '2', '2'], ['2', '3', '3'], ['3', '4', '4']]),
      sel('b3', 'الزر اليسار', 'Left button', 'phone', [...ICONS, ['img', 'شعار (صورة)', 'A logo (picture)']]),
      { ...img('b3Pic', 'شعار الزر اليسار', 'Left button logo'), when: p => p.b3 === 'img' },
      sel('b2', 'الزر الوسط', 'Middle button', 'chat', [...ICONS, ['img', 'شعار (صورة)', 'A logo (picture)']]),
      { ...img('b2Pic', 'شعار الزر الوسط', 'Middle button logo'), when: p => p.b2 === 'img' },
      sel('b1', 'الزر اليمين', 'Right button', 'globe', [...ICONS, ['img', 'شعار (صورة)', 'A logo (picture)']]),
      { ...img('b1Pic', 'شعار الزر اليمين', 'Right button logo'), when: p => p.b1 === 'img' }),
    tab('الألوان', 'Colours', col('c1', 'اللوحة', 'Plate', '#ffffff'), col('c2', 'الكتابة والرموز', 'Text and icons', '#893044')),
    PRINT_TAB,
  ],
  async build(p, S) {
    const W = 72, H = 112, T = 4, plateLogo = p.plateLogo && KIT_IMAGES.get('nfcStand.plateLogo');
    const title = plateLogo ? '' : p.title.trim();
    if (title) await S.loadFont(p.font, title);
    const g = S.grid({ x0: -W / 2 - 3, y0: -H / 2 - 3, x1: W / 2 + 3, y1: H / 2 + 3 });
    const plateF = S.plate(g, 'arch', 0, 0, W, H), cy = H / 2 - W / 2, cr = W * 0.32;
    let top = S.subtract(S.circle(g, 0, cy, cr), S.circle(g, 0, cy, cr - 2));
    const pic = p.circle === 'img' && p.logo && KIT_IMAGES.get('nfcStand.logo');
    if (pic) top = S.union(top, S.intersect(picField(S, g, pic, 0, cy, 2 * cr * 0.72 * p.logoSize / 100, p.logoMode), S.circle(g, 0, cy, cr - 3.5)));
    const t = title ? fit(S, title, p.font, 8, W - 14) : null;
    if (t) top = S.union(top, S.draw(g, c => t.draw(c, 0, cy - cr - 9)));
    const by = -H / 2 + 17;
    // the plate logo fills the band between the circle and the buttons
    if (plateLogo) {
      const y0 = by + 11, y1 = cy - cr - 2, w = Math.min(W - 12, (y1 - y0) * 1.6) * p.plateSize / 100;
      top = S.union(top, S.intersect(picField(S, g, plateLogo, 0, (y0 + y1) / 2, w, p.plateMode), sq(S, g, 0, (y0 + y1) / 2, W - 8, y1 - y0)));
    }
    const rot = -Number(p.irot) * Math.PI / 2;
    [-1, 0, 1].forEach((k, i) => {
      const x = -k * 22, b = p['b' + (i + 1)];
      top = S.union(top, S.subtract(S.circle(g, x, by, 9.5), S.circle(g, x, by, 8)));
      const bp = b === 'img' && p[`b${i + 1}Pic`] ? KIT_IMAGES.get(`nfcStand.b${i + 1}Pic`) : null;
      if (bp) top = S.union(top, S.intersect(picField(S, g, bp, x, by, 11.5, 'dark', 50, rot), S.circle(g, x, by, 7)));
      else if (b !== 'img') top = S.union(top, S.symbol(g, b, [[x, by]], 10, rot));
    });
    top = S.intersect(top, S.offset(plateF, -1.5));
    // the NFC sticker (up to 30 mm) goes in a 0.8 mm pocket on the back, behind the circle
    const plate = S.merge([S.extrude(S.subtract(plateF, S.circle(g, 0, cy, 15.5)), 0, 0.8, p.foot), S.extrude(plateF, 0.8 - SEAM, T)]);
    return [
      part('اللوحة', 'plate', p.c1, plate, 'Plate'),
      part('الكتابة والرموز', 'details', p.c2, S.extrude(top, T - SEAM, T + 1), 'Plate'),
      slotStand(S, { W, H, slotW: T + 0.4, bw: 30, bh: 14, sd: 9, clr: 0.2 }, p.c1),
    ].filter(Boolean);
  },
};
