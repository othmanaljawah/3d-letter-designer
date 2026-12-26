import { encodeQR } from '../qr.js';
import { PRINT_TAB, SEAM, btn, chk, col, fit, font, part, plateSel, qrPayload, rng, sel, slotStand, symSel, tab, txt } from './shared.js';

// Decoration lines that follow a plate's outline, `inset` mm in from its edge.
function outlineDeco(S, g, plateF, style, inset, line) {
  const ring = d => S.subtract(S.offset(plateF, -d), S.offset(plateF, -d - line));
  if (style === 'line') return ring(inset);
  if (style === 'double') return S.union(ring(inset), ring(inset + line + 1.4));
  if (style === 'beads' || style === 'dashes') {
    const r = line * 1.1, pts = S.outlinePoints(S.offset(plateF, -inset - r), style === 'beads' ? r * 3 : 3);
    return S.draw(g, c => pts.forEach((q, i) => {
      if (style === 'beads') { c.beginPath(); c.arc(q.x, q.y, r, 0, Math.PI * 2); c.fill(); return; }
      if (i % 2) return;
      c.save(); c.translate(q.x, q.y); c.rotate(q.a); c.fillRect(-0.2, -line / 2, 3.4, line); c.restore();
    }));
  }
  // shapes repeated along the outline: s is their half size, step the spacing
  const along = (s, step, fn) => {
    const pts = S.outlinePoints(S.offset(plateF, -inset - s), step);
    return S.draw(g, c => pts.forEach((q, i) => { c.save(); c.translate(q.x, q.y); c.rotate(q.a); fn(c, i); c.restore(); }));
  };
  const s = line * 1.4;
  if (style === 'triangles') return along(s, s * 2.4, c => { c.beginPath(); c.moveTo(-s, -s * 0.8); c.lineTo(s, -s * 0.8); c.lineTo(0, s * 0.9); c.closePath(); c.fill(); });
  if (style === 'sadu') {
    return S.union(ring(inset + s - line / 4), along(s, s * 2.2, c => { c.beginPath(); c.moveTo(-s, 0); c.lineTo(0, s); c.lineTo(s, 0); c.lineTo(0, -s); c.closePath(); c.fill(); }));
  }
  if (style === 'stars') return S.symbol(g, 'star', S.outlinePoints(S.offset(plateF, -inset - s), s * 3).map(q => [q.x, q.y]), s * 2.2);
  if (style === 'zigzag') {
    const pts = S.outlinePoints(S.offset(plateF, -inset - s), s * 1.2);
    return S.draw(g, c => {
      c.strokeStyle = '#fff'; c.lineWidth = line; c.lineJoin = 'round'; c.beginPath();
      pts.forEach((q, i) => {
        const k = (i % 2 ? 1 : -1) * s * 0.8, x = q.x - Math.sin(q.a) * k, y = q.y + Math.cos(q.a) * k;
        const far = i && Math.hypot(q.x - pts[i - 1].x, q.y - pts[i - 1].y) > s * 3;     // a new contour starts here
        if (!i || far) c.moveTo(x, y); else c.lineTo(x, y);
      });
      c.stroke();
    });
  }
  if (style === 'scallops') {
    // half discs bulging out from a line, like lace
    const r = line * 1.6, pts = S.outlinePoints(S.offset(plateF, -inset - r), r * 1.9);
    const discs = S.draw(g, c => pts.forEach(q => { c.beginPath(); c.arc(q.x, q.y, r, 0, Math.PI * 2); c.fill(); }));
    const bumps = S.subtract(S.subtract(discs, S.offset(discs, -line)), S.offset(plateF, -inset - r));
    return S.union(ring(inset + r - line / 2), S.intersect(bumps, S.offset(plateF, -inset + 0.2)));
  }
  if (style === 'corners') {
    // the line only near the four corners of the plate's box
    const pts = S.outlinePoints(plateF, 2), xs = pts.map(q => q.x), ys = pts.map(q => q.y);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], L = Math.min(x1 - x0, y1 - y0) * 0.28;
    const mask = S.draw(g, c => [[x0, y0], [x1 - L, y0], [x0, y1 - L], [x1 - L, y1 - L]].forEach(([x, y]) => c.fillRect(x, y, L, L)));
    return S.intersect(S.union(ring(inset), ring(inset + line + 1.4)), mask);
  }
  return null;
}

const QR_TYPES = [['url', 'رابط أو نص', 'Link or text'], ['wifi', 'شبكة Wi-Fi', 'Wi-Fi network'], ['whatsapp', 'واتساب', 'WhatsApp'],
  ['phone', 'رقم هاتف', 'Phone number'], ['email', 'بريد إلكتروني', 'Email'], ['map', 'موقع على الخريطة', 'Map location'],
  ['vcard', 'بطاقة تواصل', 'Contact card'], ['social', 'حساب تواصل اجتماعي', 'Social account']];
// Each ready-made set also resets the layout, so picking one after another doesn't mix them.
const QR_LAYOUT = { shape: 'squircle', code: 70, margin: 8, hole: 'none', border: 'line', base: false, logo: 'none', title: '', caption: '', capPre: 'none' };
const QR_PRESETS = Object.fromEntries(Object.entries({
  cafe: { type: 'url', url: 'https://example.com/menu', title: 'المنيو', caption: 'امسح لعرض المنيو', logo: 'symbol', logoSym: 'coffee' },
  restaurant: { type: 'url', url: 'https://example.com/menu', title: 'قائمة الطعام', caption: 'امسح لعرض المنيو', logo: 'symbol', logoSym: 'forkKnife' },
  wifi: { type: 'wifi', title: 'Wi-Fi', caption: 'امسح للاتصال بالشبكة', logo: 'symbol', logoSym: 'wifi' },
  review: { type: 'url', url: 'https://example.com/review', title: 'قيّمنا', caption: 'رأيك يهمنا', logo: 'symbol', logoSym: 'star' },
  whatsapp: { type: 'whatsapp', title: 'واتساب', caption: 'راسلنا على واتساب', logo: 'symbol', logoSym: 'chat' },
  social: { type: 'social', title: 'تابعنا', logo: 'symbol', logoSym: 'heart' },
  table: { type: 'url', url: 'https://example.com/order?table=1', title: 'طاولة 1', caption: 'امسح للطلب', base: true },
  contact: { type: 'vcard', caption: 'احفظ رقمي', logo: 'symbol', logoSym: 'handset' },
  location: { type: 'map', title: 'موقعنا', caption: 'امسح للوصول', logo: 'symbol', logoSym: 'pin' },
  property: { type: 'url', url: 'https://example.com/listing', title: 'للبيع', caption: 'امسح للتفاصيل', shape: 'square', code: 90, hole: 'two', logo: 'symbol', logoSym: 'house' },
  wedding: { type: 'url', url: 'https://example.com/invite', title: 'حياكم الله', caption: 'امسح لموقع الحفل', shape: 'arch', border: 'scallops', logo: 'symbol', logoSym: 'heart' },
  saudi: { type: 'url', caption: 'امسح الرمز', shape: 'square', border: 'sadu', logo: 'symbol', logoSym: 'palm' },
  wall: { type: 'url', caption: 'امسح الرمز', code: 90, hole: 'two', border: 'double' },
  keychain: { type: 'url', code: 30, margin: 4, hole: 'top', border: 'none' },
  magnet: { type: 'url', code: 45, margin: 5, caption: 'امسح الرمز' },
  coaster: { type: 'wifi', shape: 'circle', code: 50, border: 'beads', caption: 'Wi-Fi' },
  pay: { type: 'url', url: 'https://example.com/pay', title: 'ادفع هنا', caption: 'امسح للدفع', base: true },
  stamp: { type: 'url', shape: 'seal', code: 50, caption: 'امسح الرمز', logo: 'symbol', logoSym: 'coffee' },
  bubble: { type: 'whatsapp', shape: 'bubble', caption: 'راسلنا', logo: 'symbol', logoSym: 'chat' },
  capsule: { type: 'vcard', shape: 'pill', code: 40, caption: 'احفظ رقمي', border: 'none' },
}).map(([k, v]) => [k, { ...QR_LAYOUT, ...v }]));
const QR_CAPTIONS = { scan: 'امسح الرمز', scanme: 'SCAN ME', menu: 'المنيو', follow: 'تابعنا', wifi: 'Wi-Fi', pay: 'ادفع هنا', rate: 'قيّمنا' };
const isType = (...t) => p => t.includes(p.type);

// «لوحة رمز مسح»: a plate with a scannable QR code, title, caption, logo and optional stand.
export const qrPlaque = {
  nameKey: 'title', carryName: false,   // not a person's name: the name typed in another model is not put here
  tabs: [
    tab('جاهز للاستخدام', 'Ready to use',
      // one button per ready-made design: it fills several fields, then adjust them
      ...[['cafe', 'منيو الكافيه', 'Café menu'], ['restaurant', 'منيو المطعم', 'Restaurant menu'], ['wifi', 'واي فاي', 'Wi-Fi'], ['review', 'تقييم قوقل', 'Map review'], ['whatsapp', 'واتساب', 'WhatsApp'], ['social', 'حسابات التواصل', 'Social accounts'], ['table', 'أرقام الطاولات', 'Table numbers'], ['contact', 'بطاقة اتصال', 'Contact card'], ['location', 'موقع المحل', 'Shop location'], ['property', 'لوحة عقار', 'Property sign'], ['wedding', 'زواج ومناسبات', 'Weddings and events'], ['saudi', 'طابع سعودي', 'Saudi style'], ['wall', 'لوحة جدار', 'Wall plaque'], ['keychain', 'ميدالية', 'Keychain'], ['magnet', 'مغناطيس ثلاجة', 'Fridge magnet'], ['coaster', 'كوستر واي فاي', 'Wi-Fi coaster'], ['pay', 'ادفع هنا', 'Pay here'], ['stamp', 'ختم المقهى', 'Café stamp'], ['bubble', 'فقاعة رسالة', 'Message bubble'], ['capsule', 'بطاقة كبسولة', 'Capsule card']]
        .map(([k, ar, en]) => btn(`qp-${k}`, ar, en, () => ({ ...QR_PRESETS[k] })))),
    tab('المحتوى', 'Content',
      sel('type', 'نوع المحتوى', 'Content type', 'url', QR_TYPES),
      { ...txt('url', 'الرابط أو النص', 'Link or text', 'https://example.com', 200), raw: true, when: isType('url') },
      { ...txt('ssid', 'اسم الشبكة (SSID)', 'Network name (SSID)', 'MyNetwork', 32), raw: true, when: isType('wifi') },
      { ...txt('pass', 'كلمة المرور (تُطبع داخل الكود وتُحفظ في هذا المتصفح فقط)', 'Password (printed in the code; kept in this browser only)', '', 63), raw: true, when: isType('wifi'), secret: true },
      { ...sel('enc', 'التشفير', 'Encryption', 'WPA', [['WPA', 'WPA / WPA2', 'WPA / WPA2'], ['WEP', 'WEP', 'WEP'], ['nopass', 'بدون كلمة مرور', 'No password']]), when: isType('wifi') },
      { ...txt('waNum', 'رقم واتساب مع رمز الدولة', 'WhatsApp number, international format', '966500000000', 20), raw: true, when: isType('whatsapp') },
      { ...txt('waMsg', 'رسالة جاهزة (اختياري)', 'Ready message (optional)', '', 80), raw: true, when: isType('whatsapp') },
      { ...txt('tel', 'رقم الهاتف', 'Phone number', '+966500000000', 20), raw: true, when: isType('phone') },
      { ...txt('email', 'البريد', 'Email address', 'name@example.com', 80), raw: true, when: isType('email') },
      { ...txt('subject', 'الموضوع (اختياري)', 'Subject (optional)', '', 60), raw: true, when: isType('email') },
      { ...txt('body', 'نص الرسالة (اختياري)', 'Message text (optional)', '', 120), raw: true, when: isType('email') },
      { ...txt('lat', 'خط العرض (مثال 21.5433)', 'Latitude (e.g. 21.5433)', '24.7136', 12), raw: true, when: isType('map') },
      { ...txt('lng', 'خط الطول (مثال 39.1728)', 'Longitude (e.g. 39.1728)', '46.6753', 12), raw: true, when: isType('map') },
      { ...txt('vName', 'الاسم', 'Name', 'الاسم', 40), raw: true, when: isType('vcard') },
      { ...txt('vOrg', 'الجهة / الشركة', 'Organisation / company', '', 60), raw: true, when: isType('vcard') },
      { ...txt('vTel', 'الجوال', 'Mobile', '', 20), raw: true, when: isType('vcard') },
      { ...txt('vEmail', 'البريد', 'Email', '', 60), raw: true, when: isType('vcard') },
      { ...txt('vWeb', 'الموقع', 'Website', '', 80), raw: true, when: isType('vcard') },
      { ...sel('net', 'المنصة', 'Platform', 'instagram', [['instagram', 'Instagram', 'Instagram'], ['x', 'X', 'X'], ['tiktok', 'TikTok', 'TikTok'], ['snapchat', 'Snapchat', 'Snapchat'], ['youtube', 'YouTube', 'YouTube']]), when: isType('social') },
      { ...txt('handle', 'اسم الحساب', 'Account name', 'username', 40), raw: true, when: isType('social') },
      sel('ecl', 'تصحيح الأخطاء (مع شعار في الوسط يصبح H)', 'Error correction (always H with a logo)', 'M', [['L', 'منخفض L', 'Low L'], ['M', 'متوسط M', 'Medium M'], ['Q', 'عالٍ Q', 'High Q'], ['H', 'الأعلى H', 'Highest H']]),
      txt('title', 'عنوان فوق الرمز (اختياري)', 'Title above the code (optional)', '', 30),
      txt('caption', 'اسم المتجر أو عبارة (اختياري)', 'Shop name or a phrase (optional)', '', 40),
      { k: 'capPre', type: 'sel', label: ['عبارة جاهزة تحت الرمز (لو تركت الخانة فوق فاضية)', 'Ready phrase under the code (when the box above is empty)'], def: 'none', when: p => !p.caption.trim(),
        opts: [['none', 'بدون', 'None'], ...Object.entries(QR_CAPTIONS).map(([k, v]) => [k, v, v])] },
      font('tfont', 'خط العنوان', 'Title font', 'ruqaa', ['ruqaa', 'reemkufi', 'lalezar', 'amiri', 'cairo', 'elmessiri', 'mada', 'rakkas']),
      font('cfont', 'خط السطر', 'Line font', 'cairo', ['ruqaa', 'reemkufi', 'lalezar', 'amiri', 'cairo', 'elmessiri', 'mada', 'rakkas'])),
    tab('شكل الكود', 'Code style',
      sel('mod', 'شكل المربعات', 'Module shape', 'square', [['square', 'مربعات (الأضمن للقراءة)', 'Squares (most reliable to scan)'], ['rounded', 'مربعات مدوّرة', 'Rounded squares'], ['dots', 'نقاط', 'Dots']]),
      sel('eye', 'شكل العيون (الزوايا الثلاث)', 'Eye shape (the three corners)', 'square', [['square', 'مربع (الأضمن)', 'Square (most reliable)'], ['rounded', 'مدوّر خفيف', 'Slightly rounded'], ['round', 'دائري (تجريبي: بعض القارئات ما تقرأه)', 'Round (experimental: some readers miss it)']]),
      sel('inlay', 'التنفيذ', 'Finish', 'raised', [['raised', 'مرتفع فوق اللوحة', 'Raised on the plate'], ['flush', 'مدفون بمستوى اللوحة (أنيق)', 'Flush with the plate (neat)']]),
      sel('logo', 'شعار في الوسط', 'Logo in the middle', 'none', [['none', 'بدون', 'None'], ['symbol', 'رمز', 'Symbol'], ['letters', 'حروف (حتى 3)', 'Letters (up to 3)']]),
      { ...symSel('logoSym', 'الرمز', 'Symbol', 'crescentStar'), when: p => p.logo === 'symbol' },
      { ...txt('logoText', 'الحروف (حتى 3)', 'Letters (up to 3)', 'QR', 3), when: p => p.logo === 'letters' },
      { ...rng('logoSize', 'حجم الشعار % من الكود', 'Logo size, % of the code', 22, 14, 30), when: p => p.logo !== 'none' },
      { ...chk('logoRing', 'حلقة حول الشعار', 'Ring round the logo', true), when: p => p.logo !== 'none' }),
    tab('الشكل والمقاس', 'Shape & size',
      plateSel('shape', 'شكل اللوحة', 'Plate shape', 'squircle', ['squircle', 'square', 'circle', 'hexagon', 'octagon', 'shield', 'arch', 'seal', 'pill', 'bubble']),
      rng('code', 'مقاس الرمز (مم)', 'Code size (mm)', 70, 30, 100),
      rng('margin', 'هامش اللوحة (مم)', 'Plate margin (mm)', 8, 4, 14),
      rng('T', 'سماكة اللوحة (مم)', 'Plate thickness (mm)', 2.4, 1.6, 5, 0.2),
      rng('h', 'ارتفاع الرمز (مم)', 'Code height (mm)', 1, 0.4, 2, 0.1),
      sel('hole', 'فتحة التعليق', 'Hanging hole', 'none', [['none', 'بدون فتحة', 'No hole'], ['top', 'أعلى الوسط', 'Top middle'], ['corner', 'زاوية', 'Corner'], ['two', 'فتحتان في الأعلى', 'Two at the top']]),
      sel('border', 'الإطار والزخرفة', 'Border and ornament', 'none', [['none', 'بدون', 'None'], ['line', 'خط بسيط', 'Line'], ['double', 'خطّين', 'Double line'], ['dashes', 'خط متقطع', 'Dashes'],
        ['beads', 'نقاط', 'Dots'], ['triangles', 'مثلثات', 'Triangles'], ['zigzag', 'زقزاق', 'Zigzag'], ['sadu', 'سدو (معيّنات)', 'Sadu (diamonds)'],
        ['scallops', 'أقواس (دانتيل)', 'Scallops (lace)'], ['corners', 'زوايا فقط', 'Corners only'], ['stars', 'نجوم', 'Stars']]),
      { ...rng('bs', 'حجم الزخرفة (مم)', 'Ornament size (mm)', 3.6, 2.4, 6, 0.2), when: p => p.border !== 'none' }),
    tab('الستاند', 'Stand',
      chk('base', 'ستاند طاولة (لسان وقاعدة بفتحة)', 'Table stand (a tab and a slotted base)', false),
      { ...rng('bw', 'عمق القاعدة (مم)', 'Stand depth (mm)', 34, 24, 70), when: p => p.base },
      { ...rng('bh', 'ارتفاع القاعدة (مم)', 'Stand height (mm)', 14, 10, 30), when: p => p.base },
      { ...rng('sd', 'عمق الفتحة (مم)', 'Slot depth (mm)', 9, 5, 20), when: p => p.base },
      { ...rng('clr', 'خلوص التركيب (مم)', 'Fit clearance (mm)', 0.1, 0.05, 0.6, 0.05), when: p => p.base }),
    tab('الألوان', 'Colours', col('c1', 'اللوحة', 'Plate', '#f7f3e8'), col('c2', 'الرمز', 'Code', '#1b2a41'), col('c7', 'العيون (الزوايا الثلاث)', 'Eyes (the three corners)', '#1b2a41'), col('c3', 'الإطار', 'Border', '#1b2a41'),
      col('c4', 'الكتابة', 'Text', '#1b2a41'), col('c5', 'الشعار', 'Logo', '#e0b84c'), col('c6', 'الستاند', 'Stand', '#1b2a41')),
    PRINT_TAB,
  ],
  async build(p, S) {
    const payload = qrPayload(p);
    if (!payload) return [];
    const q = encodeQR(payload, p.logo !== 'none' ? 'H' : p.ecl);   // a logo hides part of the code: only H recovers that reliably
    if (!q) throw Object.assign(new Error('QR content too long'), { kitMsg: 'qr.tooLong' });
    const title = p.title.trim(), caption = p.caption.trim() || (QR_CAPTIONS[p.capPre] ?? '');
    await Promise.all([title ? S.loadFont(p.tfont, title) : null, caption ? S.loadFont(p.cfont, caption) : null]);
    if (p.logo === 'letters' && p.logoText.trim()) await S.loadFont('titan', p.logoText);
    const N = q.size, m = p.code / N, quiet = Math.max(p.margin, 2 * m);
    const tH = title ? Math.max(5, p.code * 0.11) : 0, cH = caption ? Math.max(4, p.code * 0.08) : 0;
    const edge = p.border !== 'none' ? p.bs + 2.6 : 1, holeRoom = p.hole !== 'none' ? 8 : 0;
    const cw = p.code + 2 * (quiet + edge), up = (title ? tH + 2 : 0) + holeRoom, down = caption ? cH + 2 : 0;
    const ch = p.code + 2 * (quiet + edge) + up + down;
    // plate big enough for the content box (cw × ch) in each shape, and where the box sits in it
    const hyp = Math.hypot(cw, ch);
    const [W, H, dy] = {
      circle: [hyp, hyp, 0], seal: [hyp * 1.08, hyp * 1.08, 0], hexagon: [hyp * 1.12, hyp * 1.12, 0], octagon: [hyp * 1.06, hyp * 1.06, 0],
      shield: [cw * 1.1, ch * 1.35, ch * 0.14], arch: [cw * 1.1, ch + cw * 0.45, -cw * 0.2], pill: [cw + ch * 0.5, ch, 0], bubble: [cw, ch / 0.8, ch * 0.1],
    }[p.shape] ?? [cw, ch, 0];
    const cy = dy + (down - up) / 2;                       // code centre
    const g = S.grid({ x0: -W / 2 - 2, y0: -H / 2 - 2, x1: W / 2 + 2, y1: H / 2 + 2 });
    let plateF = S.plate(g, p.shape, 0, 0, W, H);
    const x0 = -p.code / 2, top = cy + p.code / 2;
    const X = x => x0 + x * m, Y = y => top - (y + 1) * m;   // module (x, y) → lower-left corner in mm
    // logo area cleared from the code
    const ls = p.code * p.logoSize / 100, logo = p.logo !== 'none';
    const zone = logo ? S.draw(g, c => { c.beginPath(); c.roundRect(-ls / 2, cy - ls / 2, ls, ls, ls * 0.22); c.fill(); }) : null;
    let mods = S.draw(g, c => {
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        if (!q.dark(x, y) || q.finder(x, y)) continue;
        if (p.mod === 'dots') { c.beginPath(); c.arc(X(x) + m / 2, Y(y) + m / 2, m * 0.46, 0, Math.PI * 2); c.fill(); } else c.fillRect(X(x) - 0.02, Y(y) - 0.02, m + 0.04, m + 0.04);
      }
    });
    if (p.mod === 'rounded') mods = S.round(mods, m * 0.3);
    const eyes = S.draw(g, c => {
      for (const [ex, ey] of [[0, 0], [N - 7, 0], [0, N - 7]]) {
        const cx = X(ex) + 3.5 * m, cyy = Y(ey) + m - 3.5 * m;
        const shape = (r, rr) => { c.beginPath(); if (p.eye === 'round') c.arc(cx, cyy, r, 0, Math.PI * 2); else c.roundRect(cx - r, cyy - r, 2 * r, 2 * r, p.eye === 'rounded' ? rr : 0); c.fill(); };
        shape(3.5 * m, 1.8 * m);
        c.globalCompositeOperation = 'destination-out'; shape(2.5 * m, 1.2 * m); c.globalCompositeOperation = 'source-over';
        shape(1.5 * m, 0.7 * m);
      }
    });
    // the eyes are a part of their own, so they can take their own colour
    let code = mods, eyeF = eyes;
    if (zone) { code = S.subtract(code, S.offset(zone, m * 0.5)); eyeF = S.subtract(eyeF, S.offset(zone, m * 0.5)); }
    // holes in the top strip
    const holes = p.hole === 'none' ? [] : { top: [[0]], corner: [[-W / 2 + 7]], two: [[-W / 2 + 7], [W / 2 - 7]] }[p.hole]
      .map(([hx]) => [hx, top + quiet + edge + up - 4.5]);          // up includes the 8 mm hole strip
    let keep = null;
    for (const [hx, hy] of holes) {
      plateF = S.subtract(plateF, S.circle(g, hx, hy, 2.4));
      keep = keep ? S.union(keep, S.circle(g, hx, hy, 4.6)) : S.circle(g, hx, hy, 4.6);
    }
    let border = outlineDeco(S, g, plateF, p.border, p.bs, 1.2);
    if (border && keep) border = S.subtract(border, keep);
    const tItem = title ? fit(S, title, p.tfont, tH, p.code + quiet) : null;
    const cItem = caption ? fit(S, caption, p.cfont, cH, p.code + quiet) : null;
    const text = tItem || cItem ? S.draw(g, c => {
      tItem?.draw(c, 0, top + quiet + 1 + tH / 2);
      cItem?.draw(c, 0, top - p.code - quiet - 1 - cH / 2);
    }) : null;
    let logoF = null;
    if (logo) {
      const li = p.logo === 'letters' && p.logoText.trim() ? fit(S, p.logoText, 'titan', ls * 0.42, ls * 0.74) : null;
      logoF = p.logo === 'symbol' ? S.symbol(g, p.logoSym, [[0, cy]], ls * 0.68) : li ? S.offset(S.draw(g, c => li.draw(c, 0, cy)), 0.2) : null;
      if (p.logoRing) { const ring = S.subtract(zone, S.offset(zone, -Math.max(0.8, m * 0.45))); logoF = logoF ? S.union(logoF, ring) : ring; }
    }
    const { T, h } = p, flush = p.inlay === 'flush';
    const out = [
      part('اللوحة', 'plate', p.c1, S.extrude(flush ? S.subtract(plateF, S.union(code, eyeF)) : plateF, 0, T, p.foot), 'Plaque'),
      part('الكود', 'code', p.c2, flush ? S.extrude(code, 0, T, p.foot) : S.extrude(code, T - SEAM, T + h), 'Plaque'),
      part('العيون', 'eyes', p.c7, flush ? S.extrude(eyeF, 0, T, p.foot) : S.extrude(eyeF, T - SEAM, T + h), 'Plaque'),
      border && part('الإطار', 'border', p.c3, S.extrude(border, T - SEAM, T + h), 'Plaque'),
      text && part('الكتابة', 'text', p.c4, S.extrude(text, T - SEAM, T + h), 'Plaque'),
      logoF && part('الشعار', 'logo', p.c5, S.extrude(logoF, T - SEAM, T + h), 'Plaque'),
    ];
    if (p.base) out.push(slotStand(S, { W, H, slotW: T + 2 * p.clr + h, bw: p.bw, bh: p.bh, sd: p.sd, clr: p.clr }, p.c6));
    return out.filter(Boolean);
  },
};
