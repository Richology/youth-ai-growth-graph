/**
 * Cover and spine artwork for the works shelf, painted on 2D canvases.
 *
 * Every book has its own design, drawn from what the work is about. The
 * posters already carry a title and a full scene, so a cover only borrows a
 * title-free crop of its poster as an illustration.
 *
 * Each surface is painted three times with the same shapes: colour, then
 * roughness/metalness, then height. That is what lets one cover mix matte
 * paper, raised spot gloss and foil.
 */
export const CW = 1024;
export const CH = 1536;
const SANS = `'DynaPuff','Noto Sans SC','PingFang SC','Microsoft YaHei',-apple-system,sans-serif`;
const SERIF = `'Noto Serif SC','Songti SC','STSong','SimSun',Georgia,serif`;
/** Families the canvases need loaded before painting. */
export const COVER_FONTS = [`bold 64px 'DynaPuff'`, `900 64px 'Noto Sans SC'`, `800 64px 'Noto Sans SC'`, `600 64px 'Noto Sans SC'`];
/** Every character the covers draw: the web font arrives in per-glyph subsets, so they must be asked for by text. */
export function coverLettering(books) {
    return books.map(book => `${book.title}${book.author ?? ''}${book.category}`).join('')
        + "No.0123456789It's NOT School作者主理人·神宝藏二刷几句本事，心ABC";
}
export async function loadCoverFonts(books, timeout = 2500) {
    const lettering = coverLettering(books);
    try {
        await Promise.race([
            Promise.all(COVER_FONTS.map(font => document.fonts.load(font, lettering))),
            new Promise(resolve => setTimeout(resolve, timeout)),
        ]);
    }
    catch { /* draw with what we have */ }
}
const ROUGH = { matte: .84, satin: .52, gloss: .1, foil: .2 };
const HEIGHT = { matte: 128, satin: 128, gloss: 152, foil: 106 };
const LEFT = 96;
const RIGHT = CW - 96;
const WIDE = RIGHT - LEFT;
function makePen(ctx, pass, image) {
    const ink = (finish, colour) => {
        let value = colour;
        if (pass === 'orm')
            value = `rgb(255,${Math.round(ROUGH[finish] * 255)},${finish === 'foil' ? 255 : 0})`;
        if (pass === 'bump')
            value = `rgb(${HEIGHT[finish]},${HEIGHT[finish]},${HEIGHT[finish]})`;
        ctx.fillStyle = value;
        ctx.strokeStyle = value;
    };
    return {
        ctx,
        pass,
        ink,
        picture(crop, x, y, w, h) {
            if (pass !== 'color' || !image) {
                ink('satin', '#888');
                if (pass === 'orm')
                    ctx.fillStyle = 'rgb(255,82,0)';
                ctx.fillRect(x, y, w, h);
                return;
            }
            let sx = crop[0] * image.naturalWidth;
            let sy = crop[1] * image.naturalHeight;
            let sw = crop[2] * image.naturalWidth;
            let sh = crop[3] * image.naturalHeight;
            const target = w / h;
            if (sw / sh > target) {
                const next = sh * target;
                sx += (sw - next) / 2;
                sw = next;
            }
            else {
                const next = sw / target;
                sy += (sh - next) / 2;
                sh = next;
            }
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(image, sx, sy, sw, sh, x, y, w, h);
        },
        tint(draw) { if (pass === 'color')
            draw(); },
    };
}
function seeded(seed) {
    let state = seed;
    return () => {
        state = (state * 1664525 + 1013904223) % 4294967296;
        return state / 4294967296;
    };
}
function spaced(ctx, value) {
    ctx.letterSpacing = value;
}
function fit(ctx, text, weight, family, size, max) {
    let px = size;
    ctx.font = `${weight} ${px}px ${family}`;
    while (px > 24 && ctx.measureText(text).width > max) {
        px -= 4;
        ctx.font = `${weight} ${px}px ${family}`;
    }
    return px;
}
function rounded(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}
function background(pen, colour) {
    pen.ink('matte', colour);
    pen.ctx.fillRect(0, 0, CW, CH);
}
/** The shared furniture: number and category on top, imprint and byline below. */
function furniture(pen, book, colour) {
    const { ctx } = pen;
    ctx.textBaseline = 'alphabetic';
    pen.ink('matte', colour);
    ctx.textAlign = 'left';
    ctx.font = `800 40px ${SANS}`;
    spaced(ctx, '3px');
    ctx.fillText(`No. ${book.number}`, LEFT, 150);
    ctx.fillText("It's NOT School", LEFT, CH - 92);
    ctx.textAlign = 'right';
    ctx.font = `600 32px ${SANS}`;
    spaced(ctx, '5px');
    ctx.fillText(book.category, RIGHT, 148);
    if (book.byline)
        ctx.fillText(book.byline, RIGHT, CH - 94);
    spaced(ctx, '0px');
}
/** Title with a hard offset shadow, raised in spot gloss. */
function blockTitle(pen, text, x, baseline, size, max, colour, shadow, align = 'left') {
    const { ctx } = pen;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    const px = fit(ctx, text, 900, SANS, size, max);
    if (shadow) {
        pen.ink('satin', shadow);
        ctx.fillText(text, x + px * .055, baseline + px * .055);
    }
    pen.ink('gloss', colour);
    ctx.fillText(text, x, baseline);
    return px;
}
/* ---------- 01 遗星远征: a planet in ultramarine space ---------- */
function lostStar(pen, book) {
    const { ctx } = pen;
    background(pen, '#254e71');
    pen.tint(() => {
        const random = seeded(7);
        ctx.fillStyle = '#fff3df';
        for (let i = 0; i < 46; i += 1) {
            ctx.globalAlpha = .35 + random() * .65;
            ctx.beginPath();
            ctx.arc(random() * CW, 180 + random() * 1180, 2 + random() * 4, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    });
    const orbit = (from, to) => {
        ctx.beginPath();
        ctx.ellipse(540, 660, 520, 170, -.35, from, to);
        ctx.lineWidth = 14;
        pen.ink('gloss', '#f8c656');
        ctx.stroke();
    };
    orbit(Math.PI, Math.PI * 2);
    ctx.save();
    ctx.beginPath();
    ctx.arc(540, 660, 360, 0, Math.PI * 2);
    ctx.clip();
    pen.picture([.4, .1, .6, .9], 180, 300, 720, 720);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(540, 660, 360, 0, Math.PI * 2);
    ctx.lineWidth = 14;
    pen.ink('gloss', '#fff3df');
    ctx.stroke();
    orbit(0, Math.PI);
    ctx.beginPath();
    ctx.arc(889, 674, 38, 0, Math.PI * 2);
    pen.ink('foil', '#f8c656');
    ctx.fill();
    blockTitle(pen, book.title, LEFT, 1270, 204, WIDE, '#fff3df', '#122b44');
    pen.ink('gloss', '#f8c656');
    ctx.fillRect(LEFT, 1338, 210, 16);
    furniture(pen, book, '#fff3df');
}
/* ---------- 02 音律世界: hot pink, a slanted stage and an equaliser ---------- */
function rhythmWorld(pen, book) {
    const { ctx } = pen;
    background(pen, '#bd4256');
    const slab = (dx, dy) => {
        ctx.beginPath();
        ctx.moveTo(LEFT + 100 + dx, 230 + dy);
        ctx.lineTo(RIGHT + dx, 230 + dy);
        ctx.lineTo(RIGHT - 100 + dx, 800 + dy);
        ctx.lineTo(LEFT + dx, 800 + dy);
        ctx.closePath();
    };
    slab(22, 22);
    pen.ink('gloss', '#85d6bb');
    ctx.fill();
    ctx.save();
    slab(0, 0);
    ctx.clip();
    pen.picture([.4, 0, .6, 1], LEFT, 230, WIDE, 570);
    ctx.restore();
    blockTitle(pen, book.title, LEFT, 1030, 204, WIDE, '#fff3df', '#85d6bb');
    const random = seeded(23);
    const bars = 16;
    const gap = 16;
    const width = (WIDE - gap * (bars - 1)) / bars;
    for (let i = 0; i < bars; i += 1) {
        const height = 50 + random() * 250;
        if (i % 5 === 2)
            pen.ink('foil', '#f4f6fa');
        else
            pen.ink('gloss', i % 2 ? '#85d6bb' : '#fff3df');
        rounded(ctx, LEFT + i * (width + gap), 1370 - height, width, height, 10);
        ctx.fill();
    }
    furniture(pen, book, '#fff3df');
}
/* ---------- 03 Space Hopper: yellow, stacked type, platforms and a ball ---------- */
function spaceHopper(pen, book) {
    const { ctx } = pen;
    const ink = '#462721';
    background(pen, '#efb740');
    let baseline = 190;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    book.title.toUpperCase().split(' ').forEach(word => {
        const px = fit(ctx, word, 900, SANS, 300, WIDE);
        baseline += px * .8;
        pen.ink('gloss', ink);
        ctx.fillText(word, LEFT - px * .03, baseline);
        baseline += px * .04;
    });
    ctx.save();
    ctx.translate(520, 820);
    ctx.rotate(-.09);
    pen.ink('satin', ink);
    ctx.fillRect(-300 + 16, -180 + 16, 600, 360);
    pen.picture([.42, .3, .58, .7], -300, -180, 600, 360);
    ctx.lineWidth = 12;
    pen.ink('satin', ink);
    ctx.strokeRect(-300, -180, 600, 360);
    ctx.restore();
    const tile = (cx, cy, colour, side) => {
        const w = 130;
        const h = 62;
        const depth = 44;
        ctx.lineWidth = 9;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - w, cy);
        ctx.lineTo(cx, cy + h);
        ctx.lineTo(cx + w, cy);
        ctx.lineTo(cx + w, cy + depth);
        ctx.lineTo(cx, cy + h + depth);
        ctx.lineTo(cx - w, cy + depth);
        ctx.closePath();
        pen.ink('satin', side);
        ctx.fill();
        pen.ink('satin', ink);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx - w, cy);
        ctx.lineTo(cx, cy - h);
        ctx.lineTo(cx + w, cy);
        ctx.lineTo(cx, cy + h);
        ctx.closePath();
        pen.ink('gloss', colour);
        ctx.fill();
        pen.ink('satin', ink);
        ctx.stroke();
    };
    tile(250, 1270, '#336479', '#1b37b8');
    tile(520, 1170, '#fff3df', '#d9d9d9');
    tile(790, 1070, '#ff4d2e', '#b82f17');
    pen.tint(() => {
        ctx.setLineDash([4, 26]);
        ctx.lineCap = 'round';
        ctx.lineWidth = 10;
        ctx.strokeStyle = ink;
        ctx.beginPath();
        ctx.moveTo(250, 1200);
        ctx.quadraticCurveTo(480, 860, 760, 960);
        ctx.stroke();
        ctx.setLineDash([]);
    });
    ctx.beginPath();
    ctx.arc(790, 968, 50, 0, Math.PI * 2);
    pen.ink('foil', '#f4f6fa');
    ctx.fill();
    ctx.lineWidth = 9;
    pen.ink('satin', ink);
    ctx.stroke();
    furniture(pen, book, ink);
}
/* ---------- 04 单词创世界: pixel sky, letter tiles, grass green ---------- */
function wordWorld(pen, book) {
    const { ctx } = pen;
    background(pen, '#368977');
    const random = seeded(11);
    pen.ink('matte', '#39b8ff');
    for (let x = 0; x < CW; x += 64)
        ctx.fillRect(x, 0, 64, 560 + 64 * Math.floor(random() * 3));
    pen.ink('matte', '#fff3df');
    [[150, 250], [214, 250], [278, 250], [214, 186], [740, 210], [804, 210], [804, 146], [868, 210]].forEach(([x, y]) => ctx.fillRect(x, y, 64, 64));
    const notched = (x, y, w, h, n) => {
        ctx.beginPath();
        ctx.moveTo(x + n, y);
        ctx.lineTo(x + w - n, y);
        ctx.lineTo(x + w - n, y + n);
        ctx.lineTo(x + w, y + n);
        ctx.lineTo(x + w, y + h - n);
        ctx.lineTo(x + w - n, y + h - n);
        ctx.lineTo(x + w - n, y + h);
        ctx.lineTo(x + n, y + h);
        ctx.lineTo(x + n, y + h - n);
        ctx.lineTo(x, y + h - n);
        ctx.lineTo(x, y + n);
        ctx.lineTo(x + n, y + n);
        ctx.closePath();
    };
    notched(LEFT - 18 + 16, 340 - 18 + 16, WIDE + 36, 520 + 36, 32);
    pen.ink('satin', '#0e7a43');
    ctx.fill();
    notched(LEFT - 18, 340 - 18, WIDE + 36, 520 + 36, 32);
    pen.ink('gloss', '#fff3df');
    ctx.fill();
    ctx.save();
    notched(LEFT, 340, WIDE, 520, 24);
    ctx.clip();
    pen.picture([.3, .36, .62, .64], LEFT, 340, WIDE, 520);
    ctx.restore();
    ['A', 'B', 'C'].forEach((letter, index) => {
        ctx.save();
        ctx.translate(210 + index * 176, 930);
        ctx.rotate([-.09, .05, -.04][index]);
        rounded(ctx, -72 + 10, -72 + 10, 144, 144, 22);
        pen.ink('satin', '#0e7a43');
        ctx.fill();
        rounded(ctx, -72, -72, 144, 144, 22);
        pen.ink('gloss', '#ffc83d');
        ctx.fill();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `900 104px ${SANS}`;
        pen.ink('satin', '#7a4a00');
        ctx.fillText(letter, 0, 6);
        ctx.restore();
    });
    blockTitle(pen, book.title, LEFT, 1290, 172, WIDE, '#fff3df', '#0e7a43');
    furniture(pen, book, '#fff3df');
}
/* ---------- 05 Bili Tagger: pale pink, a browser window and loose tags ---------- */
function biliTagger(pen, book) {
    const { ctx } = pen;
    const pink = '#b46474';
    const ink = '#1d1d24';
    background(pen, '#fff1f6');
    const words = book.title.split(' ');
    let baseline = 190;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    words.forEach((word, index) => {
        const px = fit(ctx, word, 900, SANS, 250, WIDE);
        baseline += px * .86;
        pen.ink('gloss', index === words.length - 1 ? pink : ink);
        ctx.fillText(word, LEFT - px * .03, baseline);
        baseline += px * .06;
    });
    ctx.save();
    ctx.translate(512, 990);
    ctx.rotate(.045);
    rounded(ctx, -382 + 18, -240 + 18, 764, 480, 30);
    pen.ink('satin', '#23ade5');
    ctx.fill();
    rounded(ctx, -382, -240, 764, 480, 30);
    pen.ink('satin', '#fff3df');
    ctx.fill();
    ctx.save();
    rounded(ctx, -382, -240, 764, 480, 30);
    ctx.clip();
    pen.picture([.43, .1, .5, .5], -382, -168, 764, 408);
    pen.ink('satin', '#ffdce8');
    ctx.fillRect(-382, -240, 764, 72);
    ['#ff6b6b', '#ffc83d', '#3ddc84'].forEach((colour, index) => {
        ctx.beginPath();
        ctx.arc(-336 + index * 42, -204, 13, 0, Math.PI * 2);
        pen.ink('gloss', colour);
        ctx.fill();
    });
    ctx.restore();
    ctx.restore();
    const tag = (x, y, angle, text, colour) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        const w = 270;
        const h = 104;
        const shape = (dx, dy) => {
            ctx.beginPath();
            ctx.moveTo(dx + 46, dy - h / 2);
            ctx.arcTo(dx + w, dy - h / 2, dx + w, dy + h / 2, 26);
            ctx.arcTo(dx + w, dy + h / 2, dx, dy + h / 2, 26);
            ctx.lineTo(dx + 46, dy + h / 2);
            ctx.lineTo(dx, dy);
            ctx.closePath();
        };
        shape(8, 10);
        pen.ink('satin', ink);
        ctx.fill();
        shape(0, 0);
        pen.ink('gloss', colour);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(48, 0, 13, 0, Math.PI * 2);
        pen.ink('foil', '#f4f6fa');
        ctx.fill();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `900 58px ${SANS}`;
        pen.ink('satin', '#fff3df');
        ctx.fillText(text, 164, 4);
        ctx.restore();
    };
    tag(60, 730, -.13, '神作', pink);
    tag(650, 700, .09, '宝藏', '#ff9f2e');
    tag(610, 1270, -.07, '二刷', '#8b5cf6');
    furniture(pen, book, ink);
}
/* ---------- 06 水星来信: an airmail envelope with a stamp ---------- */
function mercuryLetter(pen, book) {
    const { ctx } = pen;
    const paper = '#fff6e3';
    const red = '#f0443a';
    const blue = '#5880a1';
    background(pen, paper);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, CW, CH);
    ctx.rect(44, 44, CW - 88, CH - 88);
    ctx.clip('evenodd');
    ctx.translate(CW / 2, CH / 2);
    ctx.rotate(-Math.PI / 4);
    for (let i = -24; i < 24; i += 1) {
        if (i % 2)
            continue;
        pen.ink('gloss', (i / 2) % 2 ? blue : red);
        ctx.fillRect(i * 58, -1400, 58, 2800);
    }
    ctx.restore();
    ctx.save();
    ctx.translate(620, 520);
    ctx.rotate(.07);
    pen.ink('satin', '#fff3df');
    ctx.fillRect(-270, -310, 540, 620);
    pen.ink('matte', paper);
    for (let x = -270; x <= 270; x += 45) {
        [-310, 310].forEach(y => { ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.fill(); });
    }
    for (let y = -310 + 44; y < 310; y += 44.3) {
        [-270, 270].forEach(x => { ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.fill(); });
    }
    pen.picture([.14, .02, .72, .7], -226, -266, 452, 532);
    pen.tint(() => {
        // The frame is a dim interior shot; lift it so it reads at stamp size.
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = 'rgba(255,214,170,.3)';
        ctx.fillRect(-226, -266, 452, 532);
        ctx.globalCompositeOperation = 'source-over';
    });
    ctx.restore();
    ctx.lineCap = 'round';
    ctx.lineWidth = 9;
    pen.ink('matte', blue);
    for (let line = 0; line < 5; line += 1) {
        ctx.beginPath();
        for (let x = 330; x <= 640; x += 10) {
            const y = 700 + line * 30 + Math.sin(x / 26) * 9;
            if (x === 330)
                ctx.moveTo(x, y);
            else
                ctx.lineTo(x, y);
        }
        ctx.stroke();
    }
    ctx.lineWidth = 9;
    pen.ink('matte', blue);
    [150, 116].forEach(radius => {
        ctx.beginPath();
        ctx.arc(270, 760, radius, 0, Math.PI * 2);
        ctx.stroke();
    });
    ctx.beginPath();
    ctx.arc(270, 760, 52, 0, Math.PI * 2);
    pen.ink('gloss', '#ff9a3d');
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    fit(ctx, book.title, 900, SERIF, 196, WIDE);
    pen.ink('gloss', '#593649');
    ctx.fillText(book.title, LEFT, 1160);
    ctx.font = `italic 600 68px ${SERIF}`;
    pen.ink('matte', red);
    ctx.fillText('hello, mercury', LEFT + 6, 1262);
    furniture(pen, book, '#593649');
}
/* ---------- 07 岛岛几句: a record sleeve and a speech bubble ---------- */
function islandTalks(pen, book) {
    const { ctx } = pen;
    const ink = '#422a24';
    const cream = '#fff3df';
    background(pen, '#de7640');
    ctx.beginPath();
    ctx.arc(690, 520, 280, 0, Math.PI * 2);
    pen.ink('gloss', ink);
    ctx.fill();
    pen.tint(() => {
        ctx.strokeStyle = 'rgba(255,255,255,.13)';
        ctx.lineWidth = 3;
        for (let radius = 120; radius < 270; radius += 22) {
            ctx.beginPath();
            ctx.arc(690, 520, radius, 0, Math.PI * 2);
            ctx.stroke();
        }
    });
    ctx.beginPath();
    ctx.arc(690, 520, 92, 0, Math.PI * 2);
    pen.ink('foil', '#f8c656');
    ctx.fill();
    ctx.beginPath();
    ctx.arc(690, 520, 14, 0, Math.PI * 2);
    pen.ink('matte', ink);
    ctx.fill();
    rounded(ctx, LEFT + 16, 250 + 16, 540, 540, 30);
    pen.ink('satin', ink);
    ctx.fill();
    ctx.save();
    rounded(ctx, LEFT, 250, 540, 540, 30);
    ctx.clip();
    pen.picture([.0575, .09, .2425, .47], LEFT, 250, 540, 540);
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(170, 1200);
    ctx.lineTo(150, 1322);
    ctx.lineTo(300, 1220);
    ctx.closePath();
    pen.ink('satin', cream);
    ctx.fill();
    rounded(ctx, LEFT, 900, WIDE, 330, 64);
    ctx.fill();
    blockTitle(pen, book.title, CW / 2, 1090, 184, WIDE - 110, ink, undefined, 'center');
    ctx.font = `600 42px ${SANS}`;
    spaced(ctx, '4px');
    pen.ink('matte', ink);
    ctx.fillText('几句本事，几句心事', CW / 2, 1176);
    spaced(ctx, '0px');
    furniture(pen, book, ink);
}
/* ---------- fallback for a work without its own design ---------- */
function plain(pen, book) {
    const { ctx } = pen;
    background(pen, '#336479');
    rounded(ctx, LEFT, 250, WIDE, 520, 28);
    ctx.save();
    ctx.clip();
    pen.picture([0, 0, 1, 1], LEFT, 250, WIDE, 520);
    ctx.restore();
    blockTitle(pen, book.title, LEFT, 1080, 190, WIDE, '#fff3df', '#16309e');
    furniture(pen, book, '#fff3df');
}
const DESIGNS = {
    'lost-star-expedition': { paint: lostStar, board: '#254e71', text: '#fff3df', accent: '#f8c656', onAccent: '#462721' },
    'rhythm-world': { paint: rhythmWorld, board: '#bd4256', text: '#fff3df', accent: '#85d6bb', onAccent: '#462721' },
    'space-hopper': { paint: spaceHopper, board: '#efb740', text: '#462721', accent: '#336479', onAccent: '#fff3df' },
    'word-world': { paint: wordWorld, board: '#368977', text: '#fff3df', accent: '#ffc83d', onAccent: '#462721' },
    'bili-tagger': { paint: biliTagger, board: '#b46474', text: '#fff3df', accent: '#fff1f6', onAccent: '#b46474' },
    'mercury-letter': { paint: mercuryLetter, board: '#fff6e3', text: '#593649', accent: '#f0443a', onAccent: '#fff3df' },
    'island-talks': { paint: islandTalks, board: '#de7640', text: '#422a24', accent: '#fff3df', onAccent: '#422a24' },
};
const FALLBACK = { paint: plain, board: '#336479', text: '#fff3df', accent: '#f8c656', onAccent: '#462721' };
const designOf = (book) => DESIGNS[book.slug] ?? FALLBACK;
export const boardColour = (book) => designOf(book).board;
export function paintCover(ctx, pass, book, image) {
    ctx.save();
    designOf(book).paint(makePen(ctx, pass, image), book);
    ctx.restore();
    if (pass !== 'color') return;
    ctx.save();
    // A cloth hinge and two worn foil rules around each cover.
    const fold = ctx.createLinearGradient(0, 0, 69, 0);
    fold.addColorStop(0, '#160e1588');
    fold.addColorStop(.32, '#fffce744');
    fold.addColorStop(.58, '#25151677');
    fold.addColorStop(1, '#120f1000');
    ctx.fillStyle = fold;
    ctx.fillRect(0,0,69,CH);
    ctx.strokeStyle = designOf(book).accent;
    ctx.globalAlpha = .8;
    ctx.lineWidth = 5;
    ctx.strokeRect(62, 36, CW-98, CH-72);
    ctx.globalAlpha = .45;
    ctx.strokeRect(72, 46, CW-118, CH-92);
    ctx.restore();
}
function vertical(ctx, text, weight, size, x, top, room) {
    ctx.textBaseline = 'middle';
    if (/^[\x20-\x7e]+$/.test(text)) {
        ctx.save();
        ctx.translate(x, top);
        ctx.rotate(Math.PI / 2);
        ctx.textAlign = 'left';
        fit(ctx, text, weight, SANS, size, room);
        ctx.fillText(text, 0, 0);
        ctx.restore();
        return;
    }
    const chars = [...text];
    const step = Math.min(size * 1.12, room / chars.length);
    ctx.font = `${weight} ${Math.min(size, step / 1.06)}px ${SANS}`;
    ctx.textAlign = 'center';
    chars.forEach((char, index) => ctx.fillText(char, x, top + step * (index + .5)));
}
/** One spine layout for the whole shelf; only the colours change. */
export function paintSpine(ctx, pass, book, width) {
    const pen = makePen(ctx, pass);
    const design = designOf(book);
    const centre = width / 2;
    pen.ink('matte', design.board);
    ctx.fillRect(0, 0, width, CH);
    pen.ink('gloss', design.accent);
    ctx.fillRect(0, 0, width, 64);
    ctx.fillRect(0, CH - 176, width, 176);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    pen.ink('matte', design.text);
    ctx.font = `900 ${Math.round(width * .38)}px ${SANS}`;
    ctx.fillText(book.number, centre, 150);
    pen.ink('gloss', design.text);
    vertical(ctx, book.title, 900, Math.min(width * .58, 100), centre, 250, 680);
    if (book.author) {
        pen.ink('matte', design.text);
        vertical(ctx, book.author, 600, Math.min(width * .28, 44), centre, 1010, 300);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    pen.ink('matte', design.onAccent);
    ctx.font = `900 ${Math.round(width * .3)}px ${SANS}`;
    ctx.fillText('NOT', centre, CH - 86);
    if (pass !== 'color') return;
    const light = ctx.createLinearGradient(0, 0, width, 0);
    light.addColorStop(0, '#27140888');
    light.addColorStop(.12, '#27140826');
    light.addColorStop(.54, '#fffbe014');
    light.addColorStop(.92, '#27140836');
    light.addColorStop(1, '#271408a8');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, width, CH);
}
