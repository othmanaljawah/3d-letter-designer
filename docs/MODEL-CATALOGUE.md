# Model catalogue: the settings each model shows

Read from the original site's live panels on 18 Dec 2026 (read-only: each model clicked once, its visible tabs and controls recorded). 33 models. For each model: its tabs, then the controls in each tab as `label: default (min–max)`. Dropdowns list the choices. Colour pickers are counted, not listed. The wording here is a summary, not a copy; when a model is built, its labels will be written fresh.

Shared by many models: a "print fixes" tab with one slider, **first-layer shrink** (elephant-foot compensation) 0.3 mm (0–0.8). Marked ⊕ below.

Build groups (how far each is from what this copy already does: an extruded letter + name, fonts, holes, 3MF/STL export):
- **A: letter and name.** Same engine, more controls: 0, 3, 5, 14, 17
- **B: flat plate with text and symbols.** New 2D shapes (rounded rect, circle, hexagon, shield, arch, heart…), text on a plate, a symbol set: 4, 7, 8, 10, 11, 13, 20, 26, 27, 28, 31
- **C: plate with special content.** Needs a QR encoder or plate-number layout: 6, 9
- **D: own geometry.** Each needs its own generator: 1, 2, 12, 15, 16, 18, 19, 21, 22, 23, 24, 25, 29, 30, 32

## What is built

### Group A: letter and name

| # | Model | Status | Not built from the original's controls |
|---|---|---|---|
| 0 | Bilingual name | Built: Arabic + English names, four slants (incl. straight and as the font writes), Arabic from a font or an imported picture, width, line-fall fix, drawn stretch after the first letter, manual kashida, a second-name font for Arabic, three white-layer modes, automatic placement, standing at the steadiest angle (convex hull) or turned by hand, automatic thickness from the tilt it must survive, cut below the writing line, small flat bottom, the standing test report (four tilt angles, height, weight, footing), colours, first-layer shrink | "approximate lettering height" only sets the drawn stretch thickness (its effect in the original is unclear: it does not change the size there) |
| 3 | Letter frame with name inside | Built: every control listed below | Some letter fonts (Lilita, Luckiest, Bungee, Anton) and name fonts (Yellowtail, Shrikhand): replaced by the closest open fonts we ship |
| 5 | Letter and name | The original engine of this copy, unchanged | — |
| 14 | Letter-and-name keychain | Built: letter, name, sizes, stretch, stroke, rounding, rim, backing, ring and hole, colours | Print mode "two colours on one nozzle" (always multi-part here), gap control, some fonts (Ultra, Rubik) |
| 17 | Big letter with name | Built: classic style (one print or two pieces, raised edge) and the keychain-like style | Separate "style 1" tab values: the keychain-like style reuses the main tab's values; Ultra and Cinzel fonts |

### Group B: flat plates with text and symbols

Shared: 21 plate outlines and 32 symbols (the original offers 26 symbols; ours, 32, are drawn from scratch: heart, star, crescent, crescent and star, sun, crown, gem, flower, leaf, seedling, cloud, drop, music note, paw, sparkle, house, lantern, fork and knife, Wi-Fi, phone handset, map pin, palm, eight-point star, butterfly, bow, tulip, plane, book, coffee cup, game controller, ball, chat bubble).

| # | Model | Not built from the original's controls |
|---|---|---|
| 4 | Phone grip disc | — (the original has the same on/off recess) |
| 7 | Name keychain | — (all the original's controls and fonts are built). Built: the original's fonts per style (8 classic, 9 puffy and sticker); each style's own set of controls and starting values (classic: Arabic fonts, stroke, symbol; puffy and sticker: capitals, rounded fonts, puff or bolding, letters raised above the base); letters-only body with link width and joining bar for classic |
| 8 | Plaque with shapes | — |
| 10 | Plant markers | — (12 names in 2 columns are taller than most beds; the size check says so) |
| 11 | Calligraphy plaque | The phrase list is our own six phrases. Built: print expansion compensation |
| 13 | Standing word sign | — (all the original's controls are built). Built: the writing bent back round its bottom edge by the bend angle (30–88°), so it thickens towards the top and needs no supports; backing auto / always / none, auto adding it only when a piece would not reach the base; the letters and icon go through the backing in their own colours; base in its own colour. Our extra: thickness at the bottom of the writing |
| 20 | Round ornament | — (the pattern is our own rosette, three densities) |
| 26 | Game-style badge | — |
| 27 | Block-letter keychain | — (our own 5×7 block alphabet; cracks are random grooves seeded by the name) |
| 28 | Charger cable tag | — (built as the original: two pieces that slide together round the cable with a 30° dovetail and a round channel, printed without supports; gap between the pieces, extra cap thickness, exploded view. Also: level a sloping Arabic name, lower the last Arabic letter) |
| 31 | Eid card | Styles 1–3 are drawn with fonts; styles 4–5 (the card turned on its side, with a crescent and star band or star roses in the corners) use our own drawn patterns, not the original's pictures. Built: automatic diacritics for about 80 common names (a name typed with its own marks is kept) |

### Group C: QR plaque and car-plate keychain

The QR code is made by our own encoder (`qr.js`: byte mode, UTF-8, versions 1–10, levels L/M/Q/H, up to about 270 characters at level L). When the chosen level leaves room in the same code size, it moves up a level for free. With a logo in the middle it always uses H. Checked with an independent reader, jsQR: 38 test texts across all four levels and versions 1–10 decoded, and 15 plaque settings decoded from the built 3D parts seen from above.

| # | Model | Not built from the original's controls |
|---|---|---|
| 6 | QR plaque | Logo symbols are ours, not the original's drawings. Built: the 20 ready-made sets, the ready caption list, a separate caption font, the 11 border styles, the stand's own colour |
| 9 | Car-plate keychain | "Real plate glyphs" for the letters (copies the original's reference picture, so it is left out); the plate-size presets set the height ratio only. Built: the original's font lists (Latin: Barlow Condensed, Archivo, Roboto, Inter, Cairo; Arabic: Noto Kufi in four weights, IBM Plex Sans Arabic, Almarai, Cairo, Reem Kufi; earlier fonts kept), Arabic digits drawn round and wide (our own strokes) or from the font, Saudi sport plate, size presets, width up to 520 with splitting into pieces that fit the chosen printer plus back pieces to glue across the joins, Arabic/Latin/free typing with separate-letter boxes, Qatar and Kuwait top text, Arabic letter order, thinner digits, KSA position, divider gap, frame inset and height, two tabs, corner loop with an arm, edge round the hole and loop, mounting holes |

The plates are simplified look-alikes for a keychain, not copies of real plates: no national emblems, and the side strip has a plain circle or triangle mark.

### Group D: models with their own geometry

New in the engine for this group: pictures traced into shapes (picked in the page, never uploaded or saved; see "Pictures" below), boxes stacked in thin slices (the two-way name), a turned surface built directly as a mesh (the vase), and hinges along the y axis (the hinged keychain).

| # | Model | Not built from the original's controls |
|---|---|---|
| 1 | Key-button name keychain | — (built as the original: a ribbed or plain case with a 14 mm hole per key switch, separate keycaps with a cross socket and stem clearance, a dividing line option, and the heart/star in a fourth colour) |
| 2 | Desk organiser | — (show-letters switch, and a slider that raises the letters over their place in the front; at 0 they lie beside it for printing) |
| 12 | Newborn plaque | Background margin and offset. English script fonts: 4 of 6. Built: the big-letter style as in the original (a thick letter with a coloured face inside a rim, the name tilted across it, the details, small drawings, stars, moon and cloud laid out in the free room; height, stretch, rounding, name width, position and tilt, depth, rim width, moon and cloud); also the original's default style, a thick name standing on a base with the English name, birth details and small icons on the base front, as one piece or a name with a tab in a slot |
| 15 | Key-button clicker | Flags and emoji; your own font file; icon search; the on-screen editor that moves, turns and splits the design across several keys;  more than one switch; test-fit piece; keyring position by angle or a hole in the base; switch preview and exploded view. Built: a picture printed in its own colours (automatic or 2–12 colours, keep-detail and edge-smoothing), automatic background removal with a strength slider, keep the whole picture, crop and the seven picture adjustments, a sticker-style outline, a colour picker for each picture colour with «picture's own colours / fewer / more» buttons; up to 5 lines of text over the picture, each with its own font, colour, size and place; wall shape round the picture (follows it / rounded rectangle with corner rounding / pill / circle / hexagon) and wall thickness; button top edge and base edges rounded or chamfered; side wall texture (knurled, honeycomb, brick, vertical lines, waves, carbon, round dimples, scales) |
| 16 | Name on a spider web | — |
| 18 | NFC stand | Brand icons: 15 of the original's 16 (Simple Icons, CC0; Amazon is not in that set, so its logo goes in as a picture); own picture per button; icon direction; a second logo for the white plate (one logo, inside the circle) |
| 19 | Letter with moving legs | Legs and arms are separate pieces on printed pegs, not print-in-place. Built: hand distance and hand turn |
| 21 | Block-letter name | — (the grass is a jagged outline, not separate blades) |
| 22 | Name readable both ways | Arabic: Latin letters and digits only, because each letter has to stand on its own |
| 23 | Design your vase | — (tea-light holder type: solid, with a 40 mm pocket 17 mm deep) |
| 24 | Two letters and a heart | — |
| 25 | Espresso tray | — (keep-background: the picture becomes a raised tile with its traced parts cut through) |
| 29 | Wrapped-sweet box | The side name is a flat plate to glue on. Built: rim wave |
| 30 | Ramadan countdown | — (the file holds the frame and all 30 slices, each its own object; "One slice" builds a single day instead. Each slice prints in two colours: a lower layer in the frame colour shows through the engraved number and window (slices 1.4 mm thick and numbers 1.0 mm deep by default, set by "Slice thickness" and "Number depth", with at least 0.4 mm left under the number); a switch makes it one colour). How the original builds its slices was not visible, so this is our own design: a pointed-arch frame with the Eid phrase inside, and 30 numbered slices that stack in it, one taken out each day |
| 32 | Articulated name keychain | — |

None of these has been printed. The hinges (0.45 mm round the pin, 0.5 mm elsewhere), the pegs, the switch fit of the clicker and the slots are first guesses that need a test print.

**Pictures.** A picture is read with the browser's own image decoder (`createImageBitmap`) and turned into a shape in the page. It is not sent anywhere and not saved with the design, so after a reload it has to be picked again.

Trademark note: four models are named after brands (a game, a phone grip, keyboard keycaps). The copy must use generic names, such as "block letters", "phone grip disc", "key-button keychain".

---

## 0 · Bilingual name (A)
- **Names:** Arabic name «جود»; tilt (left / straight / right / as the font writes it); source (font / import image or SVG + black threshold 140 (20–240) + invert); Arabic font (19 fonts, default Aref Ruqaa); Arabic width 250 mm (100–400); approx. letter height 58 (30–120); flatten baseline on/off + angle 6° (0–25); drawn kashida on/off + length 40% (0–60); manual kashida 0 (0–12); after letter no. 1 (1–4); English name «Joud»; English script font (6, default Pacifico); fallback font if second name is Arabic (6); English size 32 mm (16–80)
- **Assembly:** white layers (through the whole depth / after the red / red to the end, only the raised part white); auto-place English on/off; move English −150…150; auto-rest on the steadiest angle on/off; raise English −20…40; manual tilt −20…20°; English stands out 2.5 mm (0.5–8); max English width 55% (15–80)
- **Thickness & stability:** auto thickness on/off; target stability angle 15° (8–35); Arabic depth 20 mm (6–40); max auto depth 40 (20–70); English depth outside the Arabic 5 (3–12, only with the white after the red: otherwise the whole English is the Arabic depth + the stand-out); trim descenders on/off; cut a flat bottom on/off + max cut 6% (0–20) + min flat width 35% (20–80)
- **Colours:** 2 · ⊕

## 1 · Key-button name keychain (D)
- **Name:** letters, one key per letter («M♥A», ♥ and ★ allowed); font (30); letter size 70% (40–90)
- **Type:** key style (chunky ribbed / smooth flat); key height 7 mm (5–10); letter relief 1 (0.4–2); separators (none / wall between keys); body decoration (ribs / plain); stem clearance 0.06 (0–0.2); ring on/off; ring side L/R
- **Colours:** 4

## 2 · Desk organiser with name (D)
- **Name:** text «Olivia»; font (6 rounded fonts)
- **Sizes:** width 210 mm (80–300); height 85 (40–140); depth 70 (30–140)
- **Letters & frame:** outline width 3 (1–8); letter bold 0.15 (0–2); spacing 0 (−3–8)
- **Compartments:** columns 3 (1–8); wall height 40 (15–100); wall/floor thickness 2 (1.2–4)
- **Finish:** 2 colours; pocket depth 1.6 (0.6–3); letter relief 1.6 (0.6–3); clearance 0.2 (0–0.6); explode letters 0 (0–40); show letters on/off

## 3 · Letter frame with name inside (A)
- **Letter & name:** letter «M»; shape (drawn wide / from font); name «ماريا»; letter font (30); name font (30, scripts and Arabic); letter height 190 (60–210), width = 1.2 × height; letter depth 14 (6–20); rim thickness 6 (3–12); corner rounding 5 (1–9); name size 0.8 of letter width (0.5–1.1); name bold 1.2 (0–3); dark outline around name 2.4 (0.8–5); coloured name relief 3 (1–4)
- **Colours:** 3

## 4 · Phone grip disc with name (B)
- **Name & shape:** name «LUNA» (space = two lines); font (8); shape (flower / circle / heart / soft square); diameter 42 (34–56)
- **Print:** disc thickness 3 (2.4–5); back recess on/off
- **Colours:** 3

## 5 · Letter and name (A, what this copy builds today)
- **Presets:** 4 buttons (Arabic luxury / newborn / gift / perforated)
- **Text:** letter «A»; letter font (6); name «عائشة»; name font (8); name bold 0.6 (0–1.5)
- **Shape & size:** auto-place name on/off; max letter size 90 (40–200); letter depth 25 (2.4–30); name size 75% (30–130); name tilt −9° (−40–40); name vertical 2 (−40–40); name horizontal 0 (−40–40); cut a flat base on/off + min contact 40% (20–70); auto-thicken for stability on/off + target 20° (10–40)
- **Pocket & assembly:** pocket on/off; join dots on/off; name printed separately on/off; clearance 0.15 (0–0.4); pocket depth 1.2 (0.6–2.5); decoration height 0.4 (0–1.5); name height 2.4 (1–6)
- **Decoration:** raised rim on/off + width 2.5 + height 1.2; inner border on/off; pattern on/off + style (10: diamonds, zigzag, dots, lines, Sadu, Najdi triangles, waves, diagonals, stars, hearts) + rows 1 (1–3) + position 72% + size 100% + line 1 mm; crescent on/off + size; palm on/off + size
- **Colours:** 3 · ⊕

## 6 · QR plaque (C)
- **Ready-made:** 18 one-tap presets (café menu, Wi-Fi, WhatsApp, review, table numbers, …)
- **Content:** type (link-text / Wi-Fi / WhatsApp / phone / email / map location / contact card / social account) with the fields for each type; error correction L/M/Q/H; title above; caption below or a preset caption (8); caption font (8)
- **Code style:** modules (square / rounded / dots); eyes (square / rounded / round); inlay (raised / flush); centre logo (none / symbol (25) / up to 3 letters) + size 22% (14–30) + ring on/off
- **Shape & size:** plate shape (10: rounded square, square, circle, hexagon, octagon, shield, arch, scalloped seal, pill, speech bubble); code size 70 (30–100); margin 8 (4–14); plate 2.4 (1.6–5); code height 1 (0.4–2); hanging hole (none / top / corner / two); border (11 styles) + size 3.6
- **Stand:** table stand on/off; base depth 34; base height 14; slot depth 9; clearance 0.1
- **Colours:** 5 · ⊕

## 7 · Name medallion (B)
- **Text:** style (classic / puffy bubble / flat sticker); each style has its own controls: capitals on/off; name «نورة»; font (8–9); letter size 18 (10–40) or 32 (8–60); puff or bold; spacing; letter height above base; edge width; base thickness; ring position (left / top / right / none); hole radius; symbol beside the name (26) + where (one side / both) + size 80%
- **Shape:** body (letters only + ring / base following letters + ring); thickness 3 (1.6–5); link width 1 (0–3); base margin 2 (1–5); name relief 0.8 (0.3–2.5); ring L/R/none; hole radius 2.2; ring wall 2; joining bar on/off
- **Colours:** 2 (per style) · ⊕

## 8 · Plaque with shapes (B)
- **Shape:** plate shape (15: rounded rect, pill, circle-oval, hexagon, octagon, diamond, heart, star, shield, arch, cloud, seal, house, speech bubble, …); width 70 (30–120); height 46 (20–100); base 2.4 (1.6–5); hole (none / top / left); raised rim on/off + width 1.8 + height 1
- **Text:** main text «اسمك» + font (19) + size 16 (6–40) + vertical 0; second line + font + size 8 + vertical −14; text height 1.2 (0.4–2.5)
- **Symbol:** symbol (26) + size 12 + vertical 12 + height 1.2
- **Colours:** 4 · ⊕

## 9 · Car-plate keychain (C)
- **Country & numbers:** country (Saudi / US / Saudi sport / Qatar / Kuwait / UAE); numbers «1234»; letters typed in (Arabic / English / free); separate letters on/off; plate letters «ا ب ج» (allowed set shown); free Arabic «وطن» and English «KSA»; code «12»; emirate (8); top text «قطر»
- **Shape & size:** plate size (Saudi normal / wide / long / US 12×6); width 75 (50–520, 520 = real size); split if bigger than the bed on/off; height 46% of width (15–70); thickness 3; letter height 1.2; corner radius 6; frame line 1.2; divider lines 0.8; frame inset 0; double frame on/off; frame height 1; Latin font (6); Arabic font (8); Arabic letter order (match / real mirrored); Arabic digits (drawn / font); bolden 0.4; thin digits 0.45
- **Saudi strip:** strip position (right / middle); KSA vertical 0%; vehicle mark (none / circle / triangle); cell dividers on/off; real plate glyphs on/off; gap 9%
- **Keyring:** type (none / solid tab / two tabs / corner ring / corner ring + extra); side R/L; black edge (both / hole / outside / none); tab size 10; tab height 10; corner radius 3.5; hole radius 2; extra length 9; mounting holes on/off
- **Colours:** 4 · ⊕

## 10 · Plant markers (B)
- **Names:** plant names, comma-separated, up to 12, «a | b» for a second line; symbol on each (26, default seedling); font (19); size 9 (5–16)
- **Marker shape:** head shape (9: rounded rect, circle, leaf, tag, heart, cloud, seal, house, bubble); raised frame on/off; head width 34 (20–60); head height 26 (16–50); stake length 90 (40–160); stake width 7 (4–12); thickness 2.4 (1.6–4); text height 0.8; columns on the bed 2 (1–6)
- **Colours:** 2 · ⊕

## 11 · Arabic calligraphy plaque (B)
- **Text:** ready phrase (12, or own text); line 1 «بسم الله الرحمن الرحيم»; line 2; line 3; font (12 Arabic); sizes 26 / 16 / 12; vertical offset 0 (−40–40)
- **Shape:** plate (arch / rounded rect / oval / shield / octagon / hexagon); width 180 (100–260); height 240 (120–300); thickness 4 (3–8)
- **Decoration:** frame (double / single / beads / dashes / none); frame line 1.2; frame inset 8; corners (arcs / stars / none); divider under line 1 on/off; top symbol (26, default star)
- **Base:** slot-in base on/off; extra width 0 (0–40); base width 34; base height 16; slot depth 10; clearance 0.1; base colour
- **Print quality:** text bold 0.4 (0–1.2); expansion compensation 0.1 (0–0.3)
- **Heights & colours:** text height 1.6; decoration height 0.8; 3 colours · ⊕

## 12 · Newborn plaque (D)
- **Type & name:** style (name on a base / arch and circle / big letter / moon and cloud); Arabic name «أمل» + font (19); English name «Ghala» + script font (6); for the letter style: letter «K» + font (14) + height 190 + stretch 1.15 + rounding 4 + name width 118% + name position 57% + tilt −6° + moon on/off + depth 18 + white rim 2.6 + cloud on/off + small stars 6 (0–10)
- **Birth details:** date «2026-4-8»; time «16:17»; length «41 cm»; weight «1700 gr»; number font (5); small icons on/off
- **Sizes:** one piece on/off (else name with a tab in a slot); name width 150; max name height 130; name depth 20; front name relief 2.5; background margin 2.5; background offset x −2, y 0; plate width 170, height 165, thickness 5; min base length 190; base height 34; base depth 24; base text size 11; text relief 1.2; slot clearance 0.25
- **Colours:** 3 · ⊕

## 13 · Standing word sign (B)
- **Writing:** line 1 «KEEP CALM» + height 16 (8–40); line 2 «CARRY ON» + height 16; line gap −0.5 (−3–6); font (30); letter bold 0.4 (0–2); spacing 0
- **Icon:** icon (30: heart, star, moon, sun, crown, diamond, flower, leaf, …); position (left / right / both); size 26 (8–50)
- **Shape:** lean back 14° (0–30); bend angle 88° (30–88); backing (auto / always / none) + margin 0.4 + smoothing 2.5; base (rounded rect / pill); base thickness 2.4; base margin 4
- **Colours:** 4

## 14 · Letter-and-name keychain (A)
- **Letter & name:** letter «N»; letter font (10 collegiate and others); height 48 (30–90); stretch 1.25 (1–1.6); letter bold 1 (−6–3); corner rounding 1 (0–3); curve smoothing 0 (0–8); diagonal stroke ±0.75; vertical strokes ±−0.35; name «Name»; name font (10 scripts); name width 88% (60–140); name position 62% (30–85); tilt 6° (−20–20); name bold 0.3 (0–1.2)
- **Shape:** print mode (one multi-colour print / two prints that fit together); fit gap 0.15; letter thickness 2 (0.8–5); raised rim 0.5 (0–1.6) + width 1.1; white backing round the name 1.8; name height 0.6; ring on top on/off + hole radius 2.2
- **Colours:** 3

## 15 · Key-button clicker (D: image processing)
- **Design:** mode cards (flag / letter / word / upload image / icon search); flag (30 countries) + emoji look + wave 0.45 + outline; image upload + auto background removal + sensitivity + keep whole image; letter (1–2) + font (30) + size + bold + outline; word (/ = new line) + font (30) + piece shape (auto / letters / pill) + size + bold + spacing + import own TTF/OTF; icon search; outline width 1.8 + colour; rotate 0–360, move x/y ±80
- **Image edit:** crop (free / 1:1 / 4:3 / 3:2 / 16:9); exposure, contrast, saturation, brightness, white balance, highlights, shadows
- **Colours:** auto count on/off + count 4 (2–12); keep fine detail 0.85; edge smoothing 0.15; up to 10 detected colours; chamfer raised parts on/off; button/base colour scheme (6) + 2 colours
- **Shape & size:** button shape (outline / circle / square / hexagon / heart / star / egg); design size 35 (20–160); wall shape (follow / rect / pill / circle / hexagon); wall rounding 4; wall thickness auto; side texture (9: knurl, honeycomb, brick, ribs, waves, carbon, dimples, scales) + depth + scale; top thickness 1.5; colour depth 0.8; top edge (none / fillet / chamfer) + amount; base edges + amount
- **Switch & fit:** number of switches (auto / 1–8); button clearance; stem clearance; first-layer compensation 0.2; test-fit piece on/off
- **Keyring:** add ring on/off; type (outer loop / hole in base); position (24 angles, or drag); side offset; hole diameter 5.2
- **View:** show an MX switch; exploded view

## 16 · Name on a spider web (D)
- **Name:** «Ali»; font (30); max width 80 (40–160); max letter height 34 (15–60); spacing 0; dark outline 3 (1.5–6)
- **Web:** radius 65 (40–110); sides 6 (5–12); rings 3 (2–6); tilt 12° (−30–30); inward sag 0.72 (0.5–1); thread 2.8 (1.4–4); web height 6 (2–10)
- **Layers & base:** dark layer 1.6; letter relief 1; base length 110 (40–200); base height 12; base depth 24
- **Colours:** 4

## 17 · Big letter with name, 22 cm (A)
- **Letter & name:** style (like model 14 / classic letter with a thick stuck-on name); letter «N»; font (7); height 220 (220–250); stretch 1; corner rounding 0.5; name «Nicolas»; script font (10); width 105% (60–150); position 64%; tilt 12° (−20–25); name bold 0.8 (0–3)
- **Style 1:** its own font, stretch, name font, width, position, tilt, print mode, raised edges on/off + height 2.2, depth 8, white backing 8, name height 2.5, 3 colours
- **Shape:** print mode (two parts glued / one print); letter depth 20 (8–30); name thickness 6 (2–10); raised edges on/off + height 1.6 + width 3
- **Colours:** 2

## 18 · NFC stand (D)
- **Logo:** upload a logo for the white plate (optional); logo size 100% (30–160)
- **Arch circle:** inside the arch circle (empty / logo image) + upload
- **Buttons:** icon direction (4); left / middle / right button icon (30 each: Instagram, WhatsApp, TikTok, X, website, Facebook, YouTube, Messenger, email, heart, Discord, Etsy, eBay, PayPal, money, Zelle, Venmo, Klarna, Snapchat, call, map pin, star, NFC, and 6 more; default email / heart / Facebook) + own logo for each
- **Colours:** 2

## 19 · Letter with moving legs (D)
- **Letter:** letter «A»; font (30); height 100 (50–180); stretch 1; depth 20 (8–40)
- **Legs & arms:** leg size 1.3 (0.8–2.2); leg spread 0 (0–60); arms on/off; arm size 2.2 (1–4); shoulder height 48% (8–60); hand distance 14 (0–40); hand turn 0° (±60); bow (none / bow tie in the middle / hair bow on top)
- **Colours:** 4

## 20 · Round ornament with name (B)
- **Design:** use (hanging / small favour 50 mm with ring / coaster); shape (round / star flower / hexagon / 12-petal flower / eight-point star); name «ريم»; ornament density (normal / extra / most); font (6); name size 100% (60–110); diameter 90 (60–160); hanging hole on/off
- **Thicknesses:** base 2.4 (1.6–5); lines 1.3 (0.8–2.4); gap round the name 0.8 (0–2)
- **Colours:** 4

## 21 · Block-letter name (D)
- **Name:** Latin letters and digits «ALEX»; height 24 (15–60); width 1.25 (1–1.8); depth 16 (5–30); gap 1.5 (0–3)
- **Shape:** soft edges 0.6 (0–2); stone cracks on/off; grass-and-dirt base (printed separately) on/off; grass edge seed 3 (1–30); base slot gap 0.3
- **Colours:** 3

## 22 · Name readable from two sides (D)
- **Names:** first «KHALID» (read from the left); second «AIMA» (read from the right); font (6); letter height 30 (18–60); gap 2.5 (0–10); filler for the shorter name (heart / star / flower / crescent / dot)
- **Base & quality:** base on/off; base thickness 3; resolution (normal / high / very high)
- **Colours:** 2

## 23 · Design your vase (D)
- **Type & shape:** preset (8: ribbed vase, twisted, waves, gem, pen holder, planter, candle holder, custom); type (hollow vase / solid for spiral-vase mode / holder / tea-light); profile (bottle / bulb / cylinder / taper / flare / gem); height 160 (30–250); diameter 100 (40–160); neck (narrow / medium / wide); bulge position 0.5; lip flare 0
- **Pattern:** surface (soft ribs / sharp ribs / waves / dots / facets / smooth); ribs 36 (6–90); depth 2.2 (0–5); twist 0° (±360); wall 1.8; floor 2.4
- **Colour:** 1

## 24 · Two letters and a heart (D)
- **Letters:** «JR» (2–3 letters); font (8); height 100 (50–180); depth 14 (6–30); gap −4 (−20–15, negative overlaps)
- **Heart:** width 70% of letters (60–160); height factor 0.95; raise 6 (−20–80); style (brush / hand-drawn / classic); line 6 (3–14); tilt 0° (±25)
- **Pocket & fit:** heart thickness 4; pocket depth 2; fit gap 0.25
- **Colours:** 2

## 25 · Espresso tray (D)
- **Size:** shape (rect / capsule / oval / cut corners / scooped corners); auto size from cup count on/off; length 230, width 150; cups 4 (1–12), per row 2; cup diameter 62; gap 8; corner radius 8
- **Rim & thickness:** rim height 10; base 3; rim wall 2.4
- **Writing:** text (optional); font (6); mode (raised / engraved and filled / engraved); size 12; rotation; x / y position; relief 1.2; engrave depth 1.4
- **Your logo:** logo on/off; upload; keep background on/off; size 40; x / y
- **Colours:** 6

## 26 · Game-style badge keychain (B)
- **Writing:** line 1 «WANTED»; line 2; size 24 (14–48); tilt 0° (±15); align line 2 and stars (centre / left / right)
- **Stars:** count 0 (0–6); position (above / below)
- **Keychain:** ring on/off; hole side L/R; dark frame 1.5; frame shadow 1.3; base 2.4; text relief 1.6
- **Colours:** 4

## 27 · Block-letter keychain (B)
- **Name:** Latin letters and digits «NAME»; height 26 (16–50); width 1.2; gap 1.5; stone cracks on/off
- **Keychain:** ring on/off; dark frame 2.4; base 2.4; name relief 2
- **Colours:** 2

## 28 · Charger cable name tag (B + cable clip)
- **Name:** style (classic / puffy / flat sticker); name «عباس»; font (8 Arabic or 9 rounded); capitals on/off; size 14 (8–30); level an Arabic baseline 0.8 (0–1); drop the last letter 0 (0–3); border 1.8; name relief 0.8; letter height 0.6; puff 0.6
- **Cable & fit:** cable diameter 3.4 mm (2–9, measure it); fit gap 0.1 (0.08–0.2); base 1.6; cap extra 1.2
- **Colours:** 2 · **View:** exploded on/off

## 29 · Wrapped-sweet box (D)
- **Size:** body length 90, width 86, height 78; wrapper end radius 42; wall 1.6
- **Shape:** wrinkle depth 2.6; rim wave 0; wrinkle seed 3 (1–30)
- **Name:** placement (tag on a string / stuck on the side / none); name «غيث»; font (30); tag width 120
- **Colours:** 3

## 30 · Ramadan countdown calendar (D)
- **Plaque:** preview day 30 (1–30); Eid phrase style (3 calligraphy styles / English text); palette (sunset / night); word 1 «Eid»; word 2 «Mubarak»; font (15)
- **Size:** slice width 134 (110–150); slice thickness 1 (1–1.6); pointed-arch window on/off
- **Colours:** 1

## 31 · Eid gift card with name (B)
- **Name:** name «دلال»; font (17 Arabic calligraphy fonts); auto diacritics (common names / none); decoration around the name (full / light / none); size 100% (60–130)
- **Eid Mubarak:** style (7: three stacked or in one line, two in other fonts, and the two across styles); length 86% (70–100)
- **Size:** width 60.5 (55–75); length 100 (90–120)
- **Colours:** 4

## 32 · Articulated name keychain (D: print-in-place hinges)
- **Name:** Latin letters or digits, up to 8 «SANAD»; font (6); letter height 14.8 (12–22); ring on/off
- **Colours:** 2

---

## The models in this copy today

All 33 models have their own tabs, controls and 3D generator (`kits.js`, `shapes.js`, `qr.js`). The "What is built" section above lists, per model, the original's controls that were left out.
