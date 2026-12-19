import { PRINT_TAB, SEAM, chk, col, font, letter, part, rng, sel, tab } from './shared.js';


// «حرف برجلين متحركة»: a thick letter with legs (and arms) that swing on printed pegs.
export const letterLegs = {
  letterKey: 'letter',
  tabs: [
    tab('الحرف', 'Letter',
      letter('letter', 'الحرف', 'Letter', 'A'), font('font', 'الخط', 'Font', 'poppins', ['lemonada', 'fredoka', 'lilita', 'titan', 'luckiest', 'bungee', 'bebas', 'anton', 'righteous', 'russo', 'chewy', 'bangers', 'poppins', 'rubik', 'baloo', 'shrikhand', 'lobster2', 'lobster', 'pacifico', 'marker', 'blackops', 'abril', 'playfair', 'cinzel', 'rakkas', 'lalezar', 'cairo', 'changa', 'kufam', 'baloobh', 'marhey', 'ruqaa', 'reemkufi', 'mada']),
      rng('H', 'الارتفاع (مم)', 'Height (mm)', 100, 50, 180, 5),
      rng('sx', 'عرض الحرف', 'Letter width', 1, 0.8, 1.5, 0.05),
      rng('depth', 'السماكة (مم)', 'Depth (mm)', 20, 8, 40)),
    tab('الأرجل والأيدي', 'Legs & arms',
      rng('ls', 'حجم الأرجل', 'Leg size', 1.3, 0.8, 2.2, 0.05),
      rng('spread', 'تباعد الأرجل (مم)', 'Leg spread (mm)', 0, 0, 60),
      chk('arms', 'أيدٍ', 'Arms', true),
      { ...rng('as', 'حجم الأيدي', 'Arm size', 2.2, 1, 4, 0.1), when: p => p.arms },
      { ...rng('sh', 'ارتفاع الكتفين % من الحرف', 'Shoulder height, % of the letter', 48, 8, 60), when: p => p.arms },
      { ...rng('hd', 'بُعد الكف عن الحرف (مم)', 'Hand distance from the letter (mm)', 14, 0, 40), when: p => p.arms },
      { ...rng('turn', 'لفّة الكف (درجة)', 'Hand turn (degrees)', 0, -60, 60), when: p => p.arms },
      sel('bow', 'زينة', 'Decoration', 'tie', [['none', 'بدون', 'None'], ['tie', 'ربطة عنق في الوسط', 'Bow tie in the middle'], ['hair', 'فيونكة شعر في الأعلى', 'Hair bow on top']])),
    tab('الألوان', 'Colours', col('c1', 'الحرف', 'Letter', '#f1e3b5'), col('c2', 'الأرجل والمسامير', 'Legs and pegs', '#f1e3b5'), col('c3', 'الأيدي', 'Arms', '#f1e3b5'), col('c4', 'الفيونكة', 'Bow', '#a0522d')),
    PRINT_TAB,
  ],
  async build(p, S) {
    await S.loadFont(p.font, p.letter);
    const L = S.textItem(p.letter, p.font, { height: p.H, sx: p.sx }), f = p.ls * p.H / 60, a = p.as * p.H / 60;   // limbs grow with the letter
    const g = S.grid({ x0: -L.w / 2 - 30, y0: -L.h / 2 - 5, x1: L.w / 2 + 30, y1: L.h / 2 + 5 });
    const Lf = S.draw(g, c => L.draw(c, 0, 0));
    // the nearest point to (tx, ty) with at least 4.5 mm of letter around it
    const seat = (tx, ty) => {
      for (let r = 0; r < 40; r += 0.5) for (let k = 0; k < 24; k++) {
        const x = tx + r * Math.cos(k * Math.PI / 12), y = ty + r * Math.sin(k * Math.PI / 12);
        if (S.sample(Lf, x, y) >= 4.5) return [x, y];
      }
      return null;
    };
    const legs = [-1, 1].map(s => seat(s * (L.w * 0.27 + p.spread / 2), -L.h / 2 + 7)).filter(Boolean);
    const arms = p.arms ? [-1, 1].map(s => seat(s * (L.w / 2 - 6), -L.h / 2 + L.h * p.sh / 100)).filter(Boolean) : [];
    const pins = [...legs, ...arms], dep = p.depth, holeD = Math.min(8, dep - 3);
    let face = Lf;
    for (const [x, y] of pins) face = S.subtract(face, S.circle(g, x, y, 2.05));
    const out = [part('الحرف', 'letter', p.c1, S.merge([S.extrude(Lf, 0, dep - holeD, p.foot), S.extrude(face, dep - holeD - SEAM, dep)]), 'Letter')];
    if (p.bow !== 'none') {
      const [bx, by] = p.bow === 'hair' ? [0, L.h / 2 - 9] : [0, -L.h * 0.05];
      const bw = p.bow === 'hair' ? 30 : 24;
      const bow = S.draw(g, c => {
        c.beginPath(); c.moveTo(bx, by); c.lineTo(bx - bw / 2, by + bw * 0.3); c.lineTo(bx - bw / 2, by - bw * 0.3); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + bw / 2, by + bw * 0.3); c.lineTo(bx + bw / 2, by - bw * 0.3); c.closePath(); c.fill();
        c.beginPath(); c.arc(bx, by, bw * 0.12, 0, Math.PI * 2); c.fill();
      });
      out.push(part('الفيونكة', 'bow', p.c4, S.extrude(S.intersect(bow, S.offset(Lf, -1)), dep - SEAM, dep + 1.6), 'Letter'));
    }
    // swinging pieces, laid out below the letter: a ring round the peg, then the limb
    const PT = 4, py = -L.h / 2 - 20, step = Math.max(30, 16 * f, 14 + 4 * a + (6 + p.hd) * p.H / 100);
    const gp = S.grid({ x0: -2.5 * step, y0: py - 24 * f - 40, x1: 2.5 * step, y1: py + 8 + 3 * a });
    const piece = (x, y, limb) => S.subtract(S.union(S.circle(gp, x, y, 5), S.draw(gp, c => limb(c, x, y))), S.circle(gp, x, y, 2.35));
    const legF = legs.map((_, i) => piece((i - 1.5) * step, py, (c, x, y) => {
      c.fillRect(x - 1.6 * f, y - 16 * f, 3.2 * f, 16 * f);
      c.beginPath(); c.ellipse(x + (i ? 1 : -1) * 3 * f, y - 16 * f, 6 * f, 3 * f, 0, 0, Math.PI * 2); c.fill();
    }));
    const ay = py - 24 * f - 12;
    // arm: from the peg (about 6 mm inside the letter's edge) out to a mitten hand hd mm past the edge
    const armLen = (6 + p.hd) * p.H / 100 + 1.5 * a, turn = p.turn * Math.PI / 180;
    const armF = arms.map((_, i) => piece((i + 0.5) * step, py, (c, x, y) => {
      const s = i ? 1 : -1, hx = x + s * armLen;
      c.fillRect(Math.min(x, hx), y - 1.3, armLen, 2.6);
      c.save(); c.translate(hx, y); c.rotate(s * turn); c.scale(s, 1);
      c.beginPath(); c.ellipse(0.4 * a, 0, 1.6 * a, 1.25 * a, 0, 0, Math.PI * 2); c.fill();           // palm
      c.beginPath(); c.ellipse(-0.1 * a, 1.25 * a, 0.45 * a, 0.75 * a, -0.5, 0, Math.PI * 2); c.fill(); // thumb
      c.restore();
    }));
    const un = fs => fs.reduce((A, B) => S.union(A, B));
    if (legF.length) out.push(part('الأرجل', 'legs', p.c2, S.extrude(un(legF), 0, PT, p.foot), 'Pieces'));
    if (armF.length) out.push(part('الأيدي', 'arms', p.c3, S.extrude(un(armF), 0, PT, p.foot), 'Pieces'));
    // pegs, printed standing: head, then a shaft through the piece into the letter's hole
    const pegs = pins.map((_, i) => [(i - (pins.length - 1) / 2) * 10, ay]);
    if (pegs.length) {
      const head = un(pegs.map(([x, y]) => S.circle(gp, x, y, 3.6))), shaft = un(pegs.map(([x, y]) => S.circle(gp, x, y, 1.95)));
      out.push(part('المسامير', 'pegs', p.c2, S.merge([S.extrude(head, 0, 1.4), S.extrude(shaft, 1.4 - SEAM, 1.4 + PT + 0.4 + holeD - 0.5)]), 'Pieces'));
    }
    return out.filter(Boolean);
  },
};
