import { ALL_FONTS, KIT_IMAGES, PIC_MODES, PRINT_TAB, SEAM, assembled, col, fit, font, img, part, picField, rng, sel, tab, txt } from './shared.js';

// the buttons' icons, in the reference's order: the brand marks (Simple Icons, CC0; Amazon is not among them,
// a picture of its logo can be uploaded instead), the plain icons, then a few more of ours and a picture of your own
const ICONS = [['b-instagram', 'انستقرام', 'Instagram'], ['b-whatsapp', 'واتساب', 'WhatsApp'], ['b-tiktok', 'تيك توك', 'TikTok'], ['b-x', 'X (تويتر)', 'X (Twitter)'],
  ['globe', 'موقع (كرة أرضية)', 'Website (globe)'], ['b-facebook', 'فيسبوك', 'Facebook'], ['b-youtube', 'يوتيوب', 'YouTube'], ['b-messenger', 'ماسنجر', 'Messenger'],
  ['mail', 'إيميل', 'Email'], ['heart', 'قلب', 'Heart'], ['b-discord', 'ديسكورد', 'Discord'], ['b-etsy', 'Etsy', 'Etsy'], ['b-ebay', 'eBay', 'eBay'],
  ['b-paypal', 'PayPal', 'PayPal'], ['t-coin', 'دولار', 'Money'], ['b-zelle', 'Zelle', 'Zelle'], ['b-venmo', 'Venmo', 'Venmo'], ['b-klarna', 'Klarna', 'Klarna'],
  ['b-snapchat', 'سناب', 'Snapchat'], ['phone', 'اتصال', 'Call'], ['pin', 'موقع على الخريطة', 'Map pin'], ['star', 'تقييم (نجمة)', 'Review (star)'], ['wifi', 'NFC', 'NFC'],
  ['chat', 'محادثة', 'Chat'], ['camera', 'كاميرا', 'Camera'], ['note', 'نوتة موسيقية', 'Music note'], ['house', 'بيت', 'House'],
  ['sparkle', 'لمعة', 'Sparkle'], ['gem', 'جوهرة', 'Gem'], ['img', 'شعارك (صورة)', 'Your logo (picture)']];

// Measured on the reference (mm): a 170 × 119 base 25 tall, with three round lobes in front holding three
// buttons (Ø34.8, 18.5 tall) tilted back 19.4°; a white back plate (126 × 168, 8 thick) and a coloured arch
// (90 wide, 149 tall, 13 deep) with a Ø62 ring where the phone touches, both standing 4.8 mm into the base;
// two half discs (Ø75 and Ø50, 5 thick) standing in front. The NFC sticker hides in a pocket 4 mm behind the
// ring's face. Front view: x across (left −), h up from the bottom of the tabs.
const TILT = 19.4 * Math.PI / 180, BTN_R = 17.4, BTN_H = 18.5, BTN_X = [-57, 0, 57], BTN_Y = -35.5, BTN_Z = 29;
const TAB = 4.8, LIFT = 25 - TAB, RING = { x: 40, h: 104, ri: 28, ro: 31 };
const PLATE = { x0: -85, x1: 41, h: 168, y: 53.5, T: 8, tabs: [[-78, -50], [-40, -12]] };
const ARCH = { x0: -5, x1: 85, h: 149, y: 40.5, T: 13, face: 5, tabs: [[20, 75]] };
// where the top piece lies in the print layout (as the reference: turned half round, the plate at x 154..280)
const TOP_X = 195, TOP_Y = 84;
const CARDS = [{ r: 37.5, x: -39, y: 15.5 }, { r: 25, x: -19, y: 0 }];

// The back plate's outline in the front view: square below, its top-left corner rounded wide.
function plateOutline(c, x0, x1, h0, h1, r) {
  c.beginPath(); c.moveTo(x0, h0); c.lineTo(x1, h0); c.lineTo(x1, h1 - 4); c.arcTo(x1, h1, x1 - 4, h1, 4);
  c.lineTo(x0 + r, h1); c.arcTo(x0, h1, x0, h1 - r, r); c.closePath(); c.fill();
}
const pill = (c, x0, x1, h0, h1) => { const r = (x1 - x0) / 2; c.beginPath(); c.moveTo(x0, h0); c.lineTo(x1, h0); c.lineTo(x1, h1 - r); c.arc(x0 + r, h1 - r, r, 0, Math.PI); c.closePath(); c.fill(); };

// «ستاند NFC»
export const nfcStand = {
  nameKey: 'title',
  tabs: [
    tab('الشعار', 'Logo',
      img('plateLogo', 'ارفع شعارك على اللوحة البيضاء (PNG شفاف أو صورة بخلفية فاضية) — اختياري', 'Your logo on the white plate (transparent PNG or plain background) — optional'),
      { ...sel('plateMode', 'ما يُطبع من الشعار', 'Which parts of the logo', 'dark', PIC_MODES), when: p => !!p.plateLogo },
      rng('plateSize', 'حجم الشعار %', 'Logo size %', 100, 30, 160),
      txt('title', 'أو نص على اللوحة البيضاء (لو ما فيه شعار)', 'Or a line of text on the white plate (when there is no logo)', '', 24),
      font('font', 'الخط', 'Font', 'cairo', ALL_FONTS)),
    tab('دائرة القوس', 'Arch circle',
      sel('circle', 'داخل دائرة القوس', 'Inside the arch circle', 'none', [['none', 'فاضية مثل التصميم الأصلي', 'Empty, as the original design'], ['img', 'شعار (صورة)', 'A logo (picture)']]),
      { ...img('logo', 'ارفع الشعار', 'Upload the logo'), when: p => p.circle === 'img' },
      { ...sel('logoMode', 'ما يُطبع من الشعار', 'Which parts of the logo', 'dark', PIC_MODES), when: p => p.circle === 'img' && !!p.logo },
      { ...rng('logoSize', 'حجم الشعار %', 'Logo size %', 100, 30, 160), when: p => p.circle === 'img' }),
    tab('الأزرار', 'Buttons',
      sel('irot', 'اتجاه أيقونات الأزرار', 'Button icon direction', '0', [['0', '1 — الطبيعي', '1 — upright'], ['1', '2', '2'], ['2', '3', '3'], ['3', '4', '4']]),
      sel('b3', 'الزر اليسار', 'Left button', 'mail', ICONS),
      { ...img('b3Pic', 'شعار الزر اليسار', 'Left button logo'), when: p => p.b3 === 'img' },
      sel('b2', 'الزر الوسط', 'Middle button', 'heart', ICONS),
      { ...img('b2Pic', 'شعار الزر الوسط', 'Middle button logo'), when: p => p.b2 === 'img' },
      sel('b1', 'الزر اليمين', 'Right button', 'b-facebook', ICONS),
      { ...img('b1Pic', 'شعار الزر اليمين', 'Right button logo'), when: p => p.b1 === 'img' }),
    tab('الألوان', 'Colours',
      col('c1', 'اللون الأبيض (القاعدة، اللوحة، أيقونات الأزرار)', 'The white (base, plate, button icons)', '#ffffff'),
      col('c2', 'اللون الثاني (القوس، النصين، الأزرار)', 'The second colour (arch, half discs, buttons)', '#893044')),
    PRINT_TAB,
  ],
  async build(p, S) {
    const clr = 0.2, foot = p.foot;
    // ---- the base: its outline, then 0.6 mm layers from the buttons' lowest point up, each with the tilted
    // pockets' cross-section (an ellipse moving back as it rises, cut off by the button's bottom) and the slots
    const gb = S.grid({ x0: -88, y0: -63, x1: 88, y1: 63 }, 700, 6);
    const outline = S.draw(gb, c => {
      c.beginPath(); c.roundRect(-85, BTN_Y, 170, 59.5 - BTN_Y, [4, 4, 6, 6]); c.fill();
      for (const x of BTN_X) { c.beginPath(); c.arc(x, BTN_Y, 24, 0, 2 * Math.PI); c.fill(); }
    });
    const R = BTN_R + clr, sinT = Math.sin(TILT), cosT = Math.cos(TILT), tanT = Math.tan(TILT), bottom = BTN_H + clr;
    const cutsAt = z => S.draw(gb, c => {
      const yc = BTN_Y + tanT * (BTN_Z - z), ymax = (cosT * (z - BTN_Z) + bottom) / sinT + BTN_Y;
      for (const x of BTN_X) { c.save(); c.beginPath(); c.rect(x - R - 1, -70, 2 * R + 2, ymax + 70); c.clip(); c.beginPath(); c.ellipse(x, yc, R, R / cosT, 0, 0, 2 * Math.PI); c.fill(); c.restore(); }
      if (z >= LIFT) {
        for (const [a, b] of PLATE.tabs) c.fillRect(a - clr, PLATE.y - PLATE.T - clr, b - a + 2 * clr, PLATE.T + 2 * clr);
        for (const [a, b] of ARCH.tabs) {
          c.fillRect(a - clr, ARCH.y - clr, b - a + 2 * clr, ARCH.face + 2 * clr);
          c.fillRect(Math.max(a, PLATE.x1) - clr, ARCH.y - clr, b - Math.max(a, PLATE.x1) + 2 * clr, ARCH.T + 2 * clr);
        }
      }
      if (z >= 22) for (const k of CARDS) c.fillRect(k.x - k.r - clr, k.y - clr, 2 * k.r + 2 * clr, 5 + 2 * clr);
    });
    // only the areas round the pockets (1 mm layers) and the slots (the top 5 mm) are built in layers;
    // the rest is one solid
    const zoneP = S.intersect(outline, S.draw(gb, c => { for (const x of BTN_X) c.fillRect(x - R - 2, -58, 2 * R + 4, 52); }));
    const zoneS = S.intersect(outline, S.draw(gb, c => {
      c.fillRect(-86, PLATE.y - ARCH.T - 2, 172, ARCH.T + 4);
      for (const k of CARDS) c.fillRect(k.x - k.r - 2, k.y - 2, 2 * k.r + 4, 9);
    }));
    const zLow = BTN_Z - BTN_H * cosT - R * sinT - 0.3, steps = Math.ceil(25 - zLow), layers = [];
    const grow = z => S.intersect(S.offset(z, SEAM), outline), inP = grow(zoneP), inS = grow(zoneS);
    const baseGeo = [S.extrude(outline, 0, zLow, foot), S.extrude(S.subtract(S.subtract(outline, zoneP), zoneS), zLow - SEAM, 25),
      S.extrude(inS, zLow - SEAM, LIFT)];
    for (let i = 0; i < steps; i++) {
      const z0 = zLow + (25 - zLow) * i / steps, z1 = zLow + (25 - zLow) * (i + 1) / steps;
      layers.push(S.extrude(S.subtract(inP, cutsAt((z0 + z1) / 2)), z0 - SEAM, z1));
    }
    for (const [z0, z1] of [[LIFT, 22], [22, 25]]) layers.push(S.extrude(S.subtract(inS, cutsAt((z0 + z1) / 2)), z0 - SEAM, z1));
    // ---- the half discs, each with a 3 mm tab standing in its slot
    const gc = S.grid({ x0: -40, y0: -1, x1: 40, y1: 42 }, 500, 8);
    const card = r => S.extrude(S.draw(gc, c => { c.fillRect(-r, 0, 2 * r, 3); c.beginPath(); c.arc(0, 3, r, 0, Math.PI); c.fill(); }), 0, 5, foot);
    // ---- the plate and the arch, in the front view: one top piece, as the reference, printed on its back
    // (depth z from the back plane; the plate 8 deep, the arch 13, beside the plate and 5 in front of it)
    const gv = S.grid({ x0: -88, y0: -1, x1: 88, y1: PLATE.h + 2 }, 1100, 6);
    const tabs = (list, c) => { for (const [a, b] of list) c.fillRect(a, 0, b - a, TAB + 0.5); };
    const plateF = S.draw(gv, c => { plateOutline(c, PLATE.x0, PLATE.x1, TAB, PLATE.h, 45); tabs(PLATE.tabs, c); });
    const archF = S.draw(gv, c => { pill(c, ARCH.x0, ARCH.x1, TAB, ARCH.h); tabs(ARCH.tabs, c); });
    const ring = S.subtract(S.circle(gv, RING.x, RING.h, RING.ro), S.circle(gv, RING.x, RING.h, RING.ri));
    const sticker = S.circle(gv, RING.x, RING.h, 15.5);
    const archBack = S.subtract(archF, plateF);
    let faceArt = ring;
    const pic = p.circle === 'img' && p.logo && KIT_IMAGES.get('nfcStand.logo');
    if (pic) faceArt = S.union(faceArt, S.intersect(picField(S, gv, pic, RING.x, RING.h, 2 * RING.ri * 0.72 * p.logoSize / 100, p.logoMode), S.circle(gv, RING.x, RING.h, RING.ri - 2.5)));
    // the NFC sticker's pocket: a round hole from the back, through the plate, to 4 mm behind the face, so the
    // sticker goes in from the back after printing; the ring (and a logo in it) stands 2 mm out of the face
    const FT = PLATE.T, AT = ARCH.T, pz = AT - 4;
    const archGeo = S.merge([S.extrude(S.subtract(archBack, sticker), 0, FT, foot), S.extrude(S.subtract(archF, sticker), FT - SEAM, pz),
      S.extrude(archF, pz - SEAM, AT)]);
    const art = S.extrude(S.intersect(faceArt, archF), AT - SEAM, AT + 2);
    // the plate's own art: a logo, or a line of text, in the white part left of the arch
    const plateLogo = p.plateLogo && KIT_IMAGES.get('nfcStand.plateLogo'), title = plateLogo ? '' : p.title.trim();
    const wx = (PLATE.x0 + ARCH.x0) / 2 - 2, ww = ARCH.x0 - PLATE.x0 - 14, wy = PLATE.h * 0.58;
    let plateArt = null;
    if (plateLogo) plateArt = picField(S, gv, plateLogo, wx, wy, ww * p.plateSize / 100, p.plateMode);
    else if (title) { await S.loadFont(p.font, title); const t = fit(S, title, p.font, 12, ww); if (t) plateArt = S.draw(gv, c => t.draw(c, wx, wy)); }
    if (plateArt) plateArt = S.intersect(plateArt, S.offset(S.subtract(plateF, archF), -3));
    // ---- the buttons: printed face down, the icon set into the face (mirrored, so it reads from the front)
    const gbtn = S.grid({ x0: -19, y0: -19, x1: 19, y1: 19 }, 400, 12), disc = S.circle(gbtn, 0, 0, BTN_R), rot = -Number(p.irot) * Math.PI / 2;
    const button = i => {
      const b = p['b' + (3 - i)], bp = b === 'img' && p[`b${3 - i}Pic`] ? KIT_IMAGES.get(`nfcStand.b${3 - i}Pic`) : null;
      let icon = bp ? picField(S, gbtn, bp, 0, 0, 22, 'dark', 50, rot) : b !== 'img' ? S.symbol(gbtn, b, [[0, 0]], 22, rot) : null;
      if (icon) icon = mirror(S, icon);
      if (icon) icon = S.intersect(icon, S.offset(disc, -2.5));
      const body = S.merge([S.extrude(icon ? S.subtract(disc, icon) : disc, 0, 1.6, foot), S.extrude(disc, 1.6 - SEAM, BTN_H)]);
      return [body, icon && !S.isEmpty(icon) ? S.extrude(icon, 0, 1.6, foot) : null];
    };
    // ---- print layout: the base with the half discs in front; the plate and the arch to its right; the buttons beyond
    const out = [part('القاعدة', 'base', p.c1, S.merge([...baseGeo, ...layers]), 'Base'),
      part('نص الدائرة الكبير', 'card', p.c2, card(CARDS[0].r).translate(-40, -107.8, 0), 'Half disc (large)'),
      part('نص الدائرة الصغير', 'card2', p.c2, card(CARDS[1].r).translate(42, -95.5, 0), 'Half disc (small)'),
      ...[['اللوحة البيضاء', 'plate', p.c1, S.extrude(S.subtract(plateF, sticker), 0, FT, foot)],
        plateArt && ['شعار اللوحة', 'plateArt', p.c2, S.extrude(plateArt, FT - SEAM, FT + 1.2)],
        ['القوس', 'arch', p.c2, archGeo], ['إطار الدائرة', 'ring', p.c1, art]]
        .filter(Boolean).map(([l, f, c, g]) => part(l, f, c, g.rotateZ(Math.PI).translate(TOP_X, TOP_Y, 0), 'Top piece'))];
    BTN_X.forEach((x, i) => {
      const [body, icon] = button(i), at = [328 + i * 42, 30];
      out.push(part(`زر ${i + 1}`, `btn${i}`, p.c2, body.translate(...at, 0), `Button ${i + 1}`), icon && part(`أيقونة ${i + 1}`, `ic${i}`, p.c1, icon.translate(...at, 0), `Button ${i + 1}`));
    });
    // put together: everything in its place on the base
    const stand = (g, y, z) => g.rotateX(Math.PI / 2).translate(0, y, z);
    return assembled(out, (f, g) => {
      if (f === 'base') return g;
      if (f === 'card' || f === 'card2') { const k = CARDS[f === 'card' ? 0 : 1]; g.translate(f === 'card' ? 40 : -42, f === 'card' ? 107.8 : 95.5, 0); return stand(g, k.y + 5, 22).translate(k.x, 0, 0); }
      // the top piece: turned back, then stood up with its back on the plate's back line
      if (['plate', 'plateArt', 'arch', 'ring'].includes(f)) return stand(g.translate(-TOP_X, -TOP_Y, 0).rotateZ(Math.PI), PLATE.y, LIFT);
      const i = +f.slice(f.startsWith('btn') ? 3 : 2);
      return g.translate(-(328 + i * 42), -30, 0).rotateY(Math.PI).rotateX(TILT).translate(BTN_X[i], BTN_Y, BTN_Z);
    });
  },
};
// a field mirrored left to right (about x = 0)
function mirror(S, a) {
  const { W, H } = a.g, f = new Float32Array(W * H);
  for (let r = 0; r < H; r++) for (let i = 0; i < W; i++) f[r * W + i] = a.f[r * W + (W - 1 - i)];
  return { g: a.g, f };
}
