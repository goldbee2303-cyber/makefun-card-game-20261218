'use strict';
/* ============================================================
   AETHERFALL art kit — rich procedural card illustration.
   Every creature is painted on canvas: layered gradients,
   rim light, scale/feather/fur texture, glowing eyes and a
   mini sky-isle scene behind it. No image assets.
   ============================================================ */
const ArtKit = (() => {
  const TAU = Math.PI * 2;
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function poly(ctx, pts, fill) {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i];
      if (p.length === 4) ctx.quadraticCurveTo(p[0], p[1], p[2], p[3]);
      else ctx.lineTo(p[0], p[1]);
    }
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  }
  function ell(ctx, x, y, rx, ry, fill, rot) {
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, TAU);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  }
  function grad(ctx, x0, y0, x1, y1, stops) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(s => g.addColorStop(s[0], s[1]));
    return g;
  }
  function eye(ctx, x, y, r, color) {
    ctx.save();
    ctx.shadowColor = color || '#ffb340'; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.arc(x, y, r || 5, 0, TAU);
    ctx.fillStyle = '#fff3c8'; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, (r || 5) * .55, 0, TAU);
    ctx.fillStyle = color || '#ff9d2e'; ctx.fill();
    ctx.restore();
  }
  function rim(ctx, pts, color, w) {
    ctx.save();
    ctx.strokeStyle = color; ctx.lineWidth = w || 4; ctx.lineCap = 'round';
    ctx.shadowColor = color; ctx.shadowBlur = 9;
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i];
      if (p.length === 4) ctx.quadraticCurveTo(p[0], p[1], p[2], p[3]);
      else ctx.lineTo(p[0], p[1]);
    }
    ctx.stroke(); ctx.restore();
  }
  // deterministic pseudo-random from a seed so card art is stable
  function rng(seed) {
    let a = seed * 2654435761 >>> 0;
    return () => { a ^= a << 13; a ^= a >> 17; a ^= a << 5; a >>>= 0; return a / 4294967296; };
  }
  function seedOf(str) { let h = 7; for (const c of str) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }

  /* ---------- mini-scene behind the creature ---------- */
  function drawScene(ctx, card, x, y, w, h) {
    const hue = card.hue, R = rng(seedOf(card.id));
    const night = ['serpent', 'wolf', 'wyrm', 'draw'].includes(card.id);
    const sky = grad(ctx, 0, y, 0, y + h, night
      ? [[0, `hsl(${hue},72%,13%)`], [.55, `hsl(${hue},68%,30%)`], [1, `hsl(${(hue + 40) % 360},72%,42%)`]]
      : [[0, `hsl(${(hue + 30) % 360},88%,72%)`], [.5, `hsl(${hue},82%,50%)`], [1, `hsl(${hue},74%,28%)`]]);
    ctx.fillStyle = sky; ctx.fillRect(x, y, w, h);
    // stars / sparkles
    for (let i = 0; i < (night ? 90 : 34); i++) {
      const sx = x + R() * w, sy = y + R() * h * .72, r = .8 + R() * 2.1;
      ctx.globalAlpha = .35 + R() * .65;
      ctx.fillStyle = '#fff8e0';
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.fill();
      if (R() > .82) { // four-point sparkle
        ctx.fillRect(sx - r * 3.4, sy - .8, r * 6.8, 1.6);
        ctx.fillRect(sx - .8, sy - r * 3.4, 1.6, r * 6.8);
      }
    }
    ctx.globalAlpha = 1;
    // sun or moon with halo + rays
    const mx = x + w * (.76 + R() * .1), my = y + h * .24;
    const halo = ctx.createRadialGradient(mx, my, 4, mx, my, 118);
    halo.addColorStop(0, night ? 'rgba(220,235,255,.85)' : 'rgba(255,240,190,.95)');
    halo.addColorStop(.35, night ? 'rgba(170,200,255,.28)' : 'rgba(255,214,130,.42)');
    halo.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = halo; ctx.fillRect(mx - 120, my - 120, 240, 240);
    if (!night) {
      ctx.save(); ctx.translate(mx, my); ctx.rotate(R());
      ctx.fillStyle = 'rgba(255,232,170,.30)';
      for (let i = 0; i < 12; i++) {
        ctx.rotate(TAU / 12);
        poly(ctx, [[0, -9], [128, 0], [0, 9]], 'rgba(255,232,170,.26)');
      }
      ctx.restore();
    }
    ctx.beginPath(); ctx.arc(mx, my, night ? 34 : 40, 0, TAU);
    ctx.fillStyle = night ? '#eef4ff' : '#fff6d8'; ctx.fill();
    if (night) { // crescent shadow + craters
      ctx.beginPath(); ctx.arc(mx + 17, my - 9, 30, 0, TAU);
      ctx.fillStyle = `hsl(${hue},70%,22%)`; ctx.fill();
    }
    // distant floating isles, two depth layers
    const isle = (ix, iy, iw, alpha, light) => {
      ctx.globalAlpha = alpha;
      const top = grad(ctx, 0, iy - 14, 0, iy + iw * .55,
        [[0, `hsl(${hue},52%,${light}%)`], [1, `hsl(${hue},58%,${light - 18}%)`]]);
      poly(ctx, [[ix - iw / 2, iy], [ix + iw / 2, iy], [ix + iw * .18, iy + iw * .34],
        [ix, iy + iw * .58], [ix - iw * .2, iy + iw * .3]], top);
      ell(ctx, ix, iy - 3, iw / 2, iw * .085, `hsl(${(hue + 60) % 360},55%,${light + 13}%)`);
      // tiny tree / crystal on top
      ctx.fillStyle = `hsl(${(hue + 90) % 360},60%,${light + 6}%)`;
      poly(ctx, [[ix - 5, iy - 6], [ix, iy - iw * .3], [ix + 5, iy - 6]]);
      ctx.globalAlpha = 1;
    };
    isle(x + w * .14, y + h * .62, 118, .55, 34);
    isle(x + w * .88, y + h * .56, 92, .5, 32);
    isle(x + w * .5, y + h * .88, 210, .8, 26);
    isle(x + w * .06, y + h * .9, 130, .85, 24);
    isle(x + w * .96, y + h * .92, 140, .85, 24);
    // drifting cloud bands
    const cloud = (cx, cy, cw, alpha) => {
      ctx.fillStyle = `rgba(255,246,235,${alpha})`;
      [[0, 0, .5], [-.32, .08, .34], [.32, .06, .38], [.1, -.14, .3]].forEach(p =>
        ell(ctx, cx + p[0] * cw, cy + p[1] * cw * .3, cw * p[2], cw * .13, `rgba(255,246,235,${alpha})`));
    };
    cloud(x + w * .2, y + h * .3, 150, .5);
    cloud(x + w * .82, y + h * .44, 170, .42);
    cloud(x + w * .34, y + h * .97, 300, .66);
    cloud(x + w * .8, y + h * 1.0, 320, .6);
    // vignette
    const vg = ctx.createRadialGradient(x + w / 2, y + h / 2, h * .34, x + w / 2, y + h / 2, h * .86);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,4,30,.42)');
    ctx.fillStyle = vg; ctx.fillRect(x, y, w, h);
  }

  /* ---------- shared creature painters ---------- */
  function featherWing(ctx, s, c1, c2, c3, big) {
    // three rows of overlapping feathers sweeping up and out
    const rows = [
      { n: 6, len: big ? 168 : 138, lift: -118, w: 30, col: c1 },
      { n: 6, len: big ? 132 : 108, lift: -88, w: 27, col: c2 },
      { n: 5, len: big ? 96 : 78, lift: -56, w: 24, col: c3 },
    ];
    rows.forEach((row, ri) => {
      for (let i = 0; i < row.n; i++) {
        const t = i / (row.n - 1);
        const ang = (-.32 - t * .95) * s;              // fan angle
        const bx = s * (16 + t * 26), by = -18 + ri * 22 + t * 30;
        const tx = bx + Math.sin(ang) * -row.len * s * .0 + s * Math.cos(t * 1.15) * row.len * .82;
        const ty = by + row.lift * (1 - t * .55) + t * 66;
        const mx = (bx + tx) / 2 + s * 14, my = (by + ty) / 2 - 16;
        const g = grad(ctx, bx, by, tx, ty, [[0, row.col], [1, c3]]);
        poly(ctx, [[bx, by], [mx - s * row.w * .4, my], [tx, ty],
          [mx + s * row.w * .34, my + 12], [bx + s * 10, by + 16]], g);
        ctx.strokeStyle = 'rgba(40,10,10,.35)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(bx, by + 4);
        ctx.quadraticCurveTo(mx, my, tx, ty); ctx.stroke();
      }
    });
  }
  function batWing(ctx, s, membrane, bone, big) {
    const L = big ? 1.14 : .94;
    const tip = [s * 158 * L, -132 * L];
    const g = grad(ctx, 0, -30, tip[0], tip[1],
      [[0, membrane], [.6, membrane], [1, 'rgba(255,190,120,.92)']]);
    // scalloped membrane
    poly(ctx, [[s * 18, -34], [s * 84, -104 * L], tip,
      [s * 118 * L, -44], [s * 150 * L, -8], [s * 98, 22], [s * 122, 62],
      [s * 58, 46], [s * 26, 58]], g);
    // finger bones
    ctx.strokeStyle = bone; ctx.lineWidth = 6; ctx.lineCap = 'round';
    [[s * 84, -104 * L], tip, [s * 118 * L, -44], [s * 98, 22]].forEach(p => {
      ctx.beginPath(); ctx.moveTo(s * 22, -26);
      ctx.quadraticCurveTo((s * 22 + p[0]) / 2, (p[1] - 26) / 2 - 14, p[0], p[1]); ctx.stroke();
    });
    // wing claw at the joint
    poly(ctx, [[s * 80, -108 * L], [s * 104, -128 * L], [s * 92, -92 * L]], '#fff3c8');
    rim(ctx, [[s * 18, -34], [s * 84, -104 * L], tip], 'rgba(255,226,160,.95)', 4.5);
  }
  function scales(ctx, cx, cy, w, h, hue, alpha) {
    ctx.save();
    ctx.strokeStyle = `hsla(${hue},80%,82%,${alpha})`; ctx.lineWidth = 2.6;
    const rows = 6, cols = 5;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = cx - w / 2 + (c + (r % 2) * .5) * (w / cols);
      const y = cy - h / 2 + r * (h / rows);
      ctx.beginPath(); ctx.arc(x, y, w / cols * .52, .15, Math.PI - .15); ctx.stroke();
    }
    ctx.restore();
  }
  function fur(ctx, x, y, w, h, color, n, seed) {
    const R = rng(seed);
    ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const fx = x + (R() - .5) * w, fy = y + (R() - .5) * h;
      ctx.beginPath(); ctx.moveTo(fx, fy);
      ctx.quadraticCurveTo(fx + 5, fy + 8, fx + 2 + R() * 6, fy + 15 + R() * 8); ctx.stroke();
    }
    ctx.restore();
  }

  function drawDragon(ctx, card, hue) {
    const wyrm = card.id === 'wyrm';
    const body1 = `hsl(${hue},72%,30%)`, body2 = `hsl(${hue},78%,46%)`;
    const belly = wyrm ? '#e9d8ff' : '#ffe3b0';
    const membrane = wyrm ? 'hsla(280,78%,44%,.96)' : 'hsla(14,86%,46%,.96)';
    // tail curling around with spade tip
    ctx.strokeStyle = body1; ctx.lineCap = 'round'; ctx.lineWidth = 30;
    ctx.beginPath(); ctx.moveTo(-6, 96);
    ctx.bezierCurveTo(-96, 128, -138, 66, -104, 6); ctx.stroke();
    ctx.strokeStyle = body2; ctx.lineWidth = 13;
    ctx.beginPath(); ctx.moveTo(-6, 92);
    ctx.bezierCurveTo(-88, 118, -126, 64, -100, 12); ctx.stroke();
    poly(ctx, [[-104, -16], [-78, 16], [-112, 22], [-128, 44], [-122, 2]], '#ffd76e');
    // wings behind body
    batWing(ctx, -1, membrane, body1, wyrm);
    batWing(ctx, 1, membrane, body1, wyrm);
    // haunches + legs with claws
    [-1, 1].forEach(s => {
      ell(ctx, s * 46, 84, 30, 40, grad(ctx, s * 20, 44, s * 74, 124, [[0, body2], [1, body1]]), s * .3);
      poly(ctx, [[s * 34, 112], [s * 74, 112], [s * 78, 132], [s * 30, 132]], body1);
      ctx.strokeStyle = '#fff3c8'; ctx.lineWidth = 5;
      [-14, 0, 14].forEach(o => {
        ctx.beginPath(); ctx.moveTo(s * 56 + o, 128); ctx.lineTo(s * 60 + o, 146); ctx.stroke();
      });
    });
    // torso with belly plates
    ell(ctx, 0, 30, 47, 76, grad(ctx, -46, -40, 46, 104, [[0, body2], [.55, body1], [1, `hsl(${hue},70%,20%)`]]));
    ell(ctx, 0, 44, 29, 58, grad(ctx, 0, -12, 0, 102, [[0, belly], [1, wyrm ? '#b79ae8' : '#e8a558']]));
    ctx.strokeStyle = 'rgba(90,50,20,.45)'; ctx.lineWidth = 3.4;
    [-2, 22, 46, 70].forEach(y => {
      ctx.beginPath(); ctx.arc(0, y, 26, .3, Math.PI - .3); ctx.stroke();
    });
    scales(ctx, 0, 6, 74, 66, hue, .5);
    // arms
    [-1, 1].forEach(s => {
      ctx.strokeStyle = body1; ctx.lineWidth = 19; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(s * 38, 2);
      ctx.quadraticCurveTo(s * 74, 22, s * 66, 56); ctx.stroke();
      ctx.strokeStyle = '#fff3c8'; ctx.lineWidth = 4.6;
      [-11, 0, 11].forEach(o => {
        ctx.beginPath(); ctx.moveTo(s * 66 + o, 56); ctx.lineTo(s * 72 + o, 74); ctx.stroke();
      });
    });
    // neck + head
    poly(ctx, [[-24, -34], [24, -34], [30, -74], [-30, -74]],
      grad(ctx, -26, -76, 26, -30, [[0, body2], [1, body1]]));
    // back spikes down the neck
    [-58, -38, -16, 8].forEach((y, i) =>
      poly(ctx, [[-8, y], [0, y - 26 + i * 3], [10, y]], '#ffd76e'));
    ell(ctx, 0, -88, 36, 34, grad(ctx, -34, -120, 34, -56, [[0, body2], [1, body1]]));
    // swept horns + frill fins
    [-1, 1].forEach(s => {
      poly(ctx, [[s * 22, -108], [s * 72, -148], [s * 66, -104], [s * 36, -92]],
        grad(ctx, s * 22, -108, s * 72, -148, [[0, '#fff3c8'], [1, '#c98f3d']]));
      poly(ctx, [[s * 32, -84], [s * 74, -72], [s * 40, -52]], membrane);
      poly(ctx, [[s * 30, -66], [s * 62, -44], [s * 34, -38]], membrane);
    });
    // snout, jaw, teeth, nostril smoke
    poly(ctx, [[-24, -76], [24, -76], [30, -52], [12, -42], [-14, -42], [-30, -52]],
      grad(ctx, 0, -78, 0, -42, [[0, body2], [1, body1]]));
    poly(ctx, [[-20, -50], [20, -50], [14, -36], [-14, -36]], `hsl(${hue},66%,22%)`);
    ctx.fillStyle = '#ffffff';
    [-16, -6, 6, 16].forEach(x => poly(ctx, [[x - 4, -52], [x + 4, -52], [x, -38]]));
    [-11, 11].forEach(x => poly(ctx, [[x - 3.4, -38], [x + 3.4, -38], [x, -48]]));
    ell(ctx, -11, -66, 4.4, 3.2, 'rgba(20,8,20,.8)');
    ell(ctx, 11, -66, 4.4, 3.2, 'rgba(20,8,20,.8)');
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 3.4;
    [-1, 1].forEach(s => {
      ctx.beginPath(); ctx.moveTo(s * 13, -70);
      ctx.bezierCurveTo(s * 30, -88, s * 18, -104, s * 34, -122); ctx.stroke();
    });
    // brow ridges + glowing eyes
    [-1, 1].forEach(s => {
      poly(ctx, [[s * 6, -102], [s * 30, -100], [s * 26, -88], [s * 8, -90]], body1);
      eye(ctx, s * 16, -92, 5.6, wyrm ? '#d8a8ff' : '#ffb340');
    });
    rim(ctx, [[-44, -6], [-40, 52], [-26, 96]], 'rgba(255,226,160,.85)', 4);
    rim(ctx, [[44, -6], [40, 52], [26, 96]], 'rgba(255,226,160,.55)', 3.4);
  }

  function drawPhoenix(ctx, card, hue) {
    const deep = '#c93a12', mid = '#f2762e', gold = '#ffb340', pale = '#ffe9a8';
    // flowing tail ribbons with eye spots
    [-62, -34, -10, 14, 40, 66].forEach((x, i) => {
      const col = [deep, mid, gold][i % 3];
      poly(ctx, [[x * .34, 62], [x - 12, 118], [x, 158], [x + 13, 116], [x * .34 + 13, 66]],
        grad(ctx, 0, 60, 0, 158, [[0, col], [1, pale]]));
      ell(ctx, x, 128, 7.5, 11, '#7a1e5e');
      ell(ctx, x, 128, 3.6, 5.6, pale);
    });
    featherWing(ctx, -1, deep, mid, gold, true);
    featherWing(ctx, 1, deep, mid, gold, true);
    // body: layered breast feathers
    ell(ctx, 0, 22, 42, 68, grad(ctx, -40, -44, 40, 92, [[0, gold], [.55, mid], [1, deep]]));
    for (let r = 0; r < 5; r++) for (let c = -2; c <= 2; c++) {
      const x = c * 15 + (r % 2) * 7, y = -6 + r * 19;
      if (Math.abs(x) > 30 - r * 2) continue;
      poly(ctx, [[x - 10, y], [x, y + 15], [x + 10, y]],
        r % 2 ? 'rgba(255,233,168,.5)' : 'rgba(201,58,18,.32)');
    }
    // talons
    [-1, 1].forEach(s => {
      ctx.strokeStyle = '#8a5a12'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(s * 18, 82); ctx.lineTo(s * 24, 108); ctx.stroke();
      ctx.strokeStyle = '#3a2408'; ctx.lineWidth = 4.4;
      [-13, 0, 13].forEach(o => {
        ctx.beginPath(); ctx.moveTo(s * 24 + o * .6, 108);
        ctx.quadraticCurveTo(s * 24 + o, 120, s * 20 + o, 128); ctx.stroke();
      });
    });
    // neck + head + crest plumes
    poly(ctx, [[-17, -30], [17, -30], [14, -72], [-14, -72]],
      grad(ctx, -16, -72, 16, -28, [[0, gold], [1, mid]]));
    [-38, -19, 0, 19, 38].forEach((x, i) => {
      poly(ctx, [[x * .3 - 6, -98], [x, -152 - (i === 2 ? 16 : 0)], [x * .3 + 8, -96]],
        grad(ctx, 0, -96, 0, -160, [[0, mid], [1, pale]]));
      ell(ctx, x, -140 - (i === 2 ? 16 : 0), 5.4, 8.4, '#ff5d7a');
    });
    ell(ctx, 0, -82, 27, 30, grad(ctx, -26, -110, 26, -54, [[0, pale], [.6, gold], [1, mid]]));
    // cheek feather tufts
    [-1, 1].forEach(s => poly(ctx, [[s * 20, -78], [s * 46, -58], [s * 22, -50]], mid));
    // hooked beak
    poly(ctx, [[-13, -74], [13, -74], [7, -50], [0, -42], [-7, -50]],
      grad(ctx, 0, -76, 0, -42, [[0, '#ffd76e'], [1, '#c96a12']]));
    poly(ctx, [[-8, -56], [8, -56], [0, -42]], '#8a4208');
    eye(ctx, -13, -88, 5.4, '#ff7a2e');
    eye(ctx, 13, -88, 5.4, '#ff7a2e');
    rim(ctx, [[-40, -8], [-38, 44], [-24, 82]], 'rgba(255,240,190,.9)', 4);
  }

  function drawGolem(ctx, card, hue) {
    const titan = card.id === 'titan', colossus = card.id === 'colossus';
    const rock1 = `hsl(${hue},34%,30%)`, rock2 = `hsl(${hue},40%,46%)`, rock3 = `hsl(${hue},30%,20%)`;
    const glow = colossus ? '#54d8ff' : titan ? '#8dffb0' : '#ffb340';
    const plate = (pts, l) => {
      poly(ctx, pts, grad(ctx, -70, -90, 70, 120,
        [[0, `hsl(${hue},42%,${l + 14}%)`], [.6, `hsl(${hue},38%,${l}%)`], [1, `hsl(${hue},36%,${l - 12}%)`]]));
      ctx.strokeStyle = 'rgba(12,8,24,.55)'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      pts.slice(1).forEach(p => ctx.lineTo(p[0], p[1])); ctx.closePath(); ctx.stroke();
    };
    // legs like broken pillars
    [-1, 1].forEach(s => {
      plate([[s * 16, 66], [s * 58, 60], [s * 64, 128], [s * 22, 134]], 30);
      plate([[s * 12, 126], [s * 70, 122], [s * 78, 146], [s * 8, 148]], 24);
    });
    // massive arms + boulder fists
    [-1, 1].forEach(s => {
      plate([[s * 52, -34], [s * 98, -52], [s * 112, 6], [s * 76, 34], [s * 52, 16]], 36);
      plate([[s * 76, 26], [s * 112, 4], [s * 122, 62], [s * 92, 96], [s * 68, 70]], 30);
      plate([[s * 70, 84], [s * 118, 74], [s * 126, 122], [s * 88, 144], [s * 62, 118]], 38);
      // knuckle cracks
      ctx.strokeStyle = 'rgba(12,8,24,.6)'; ctx.lineWidth = 3;
      [-16, 2, 20].forEach(o => {
        ctx.beginPath(); ctx.moveTo(s * 94 + o, 88); ctx.lineTo(s * 92 + o, 128); ctx.stroke();
      });
      // shoulder crystal / moss
      if (colossus || !titan) {
        poly(ctx, [[s * 66, -58], [s * 88, -104], [s * 102, -52], [s * 82, -38]],
          grad(ctx, 0, -104, 0, -38, [[0, '#e6fbff'], [.5, glow], [1, `hsl(${hue},80%,34%)`]]));
      } else {
        ell(ctx, s * 80, -52, 30, 15, 'rgba(84,190,90,.9)');
        ell(ctx, s * 62, -60, 18, 11, 'rgba(120,220,110,.9)');
      }
    });
    // torso plates
    plate([[-56, -44], [56, -44], [70, 44], [40, 92], [-40, 92], [-70, 44]], 34);
    plate([[-56, -44], [0, -58], [8, 8], [-40, 30], [-64, -6]], 44);
    plate([[56, -44], [0, -58], [-8, 8], [40, 30], [64, -6]], 40);
    plate([[-40, 34], [40, 34], [34, 90], [-34, 90]], 28);
    // glowing core in a cracked socket
    ctx.save(); ctx.shadowColor = glow; ctx.shadowBlur = 30;
    poly(ctx, [[0, -2], [21, 24], [0, 56], [-21, 24]],
      grad(ctx, 0, -2, 0, 56, [[0, '#ffffff'], [.45, glow], [1, `hsl(${hue},85%,36%)`]]));
    ctx.restore();
    ctx.strokeStyle = glow; ctx.lineWidth = 3; ctx.globalAlpha = .85;
    [[-20, 24, -52, 8], [20, 24, 54, 4], [0, 54, -8, 86], [-14, 6, -38, -30], [14, 6, 40, -32]]
      .forEach(l => { ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(l[2], l[3]); ctx.stroke(); });
    ctx.globalAlpha = 1;
    // head: heavy brow, jaw, crown spikes
    plate([[-34, -108], [34, -108], [40, -52], [20, -38], [-20, -38], [-40, -52]], 38);
    plate([[-40, -86], [40, -86], [36, -70], [-36, -70]], 26);
    plate([[-24, -52], [24, -52], [18, -34], [-18, -34]], 30);
    [-30, -12, 8, 28].forEach((x, i) =>
      plate([[x - 9, -104], [x + 2, -140 - (i % 2) * 14], [x + 13, -102]], 42));
    eye(ctx, -16, -76, 6, glow);
    eye(ctx, 16, -76, 6, glow);
    ctx.strokeStyle = glow; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(-14, -44); ctx.lineTo(14, -44); ctx.stroke();
    if (titan) { // tiny pine forest on the shoulders
      [-88, -64, 66, 90].forEach(x => {
        poly(ctx, [[x - 9, -66], [x, -96], [x + 9, -66]], '#2e7d46');
        poly(ctx, [[x - 7, -82], [x, -106], [x + 7, -82]], '#3fa55c');
      });
    }
    rim(ctx, [[-56, -44], [-70, 44], [-40, 92]], 'rgba(255,232,180,.75)', 4);
  }

  function drawWolf(ctx, card, hue) {
    const fur1 = `hsl(${hue},54%,36%)`, fur2 = `hsl(${hue},60%,54%)`, fur3 = `hsl(${hue},74%,78%)`;
    // plume tail
    poly(ctx, [[-84, 6], [-152, -52], [-138, 6], [-158, 34], [-104, 40], [-126, 72], [-78, 48]],
      grad(ctx, -150, -50, -70, 60, [[0, fur3], [.6, fur2], [1, fur1]]));
    // far legs
    [[-52, 62], [44, 62]].forEach(p => {
      poly(ctx, [[p[0] - 12, p[1]], [p[0] + 12, p[1]], [p[0] + 8, p[1] + 66], [p[0] - 8, p[1] + 66]], fur1);
      ell(ctx, p[0] + 4, p[1] + 70, 15, 8, fur1);
    });
    // body with jagged belly fur
    poly(ctx, [[-92, -6], [-60, -38], [10, -48], [66, -34], [88, 2], [70, 44],
      [52, 30], [38, 52], [20, 34], [2, 56], [-16, 36], [-34, 54], [-52, 34], [-72, 46], [-88, 26]],
      grad(ctx, -80, -48, 80, 56, [[0, fur2], [.55, fur1], [1, `hsl(${hue},55%,17%)`]]));
    fur(ctx, -6, 2, 130, 66, 'rgba(210,235,255,.28)', 34, 41);
    ell(ctx, -8, 26, 58, 24, 'rgba(230,244,255,.34)'); // pale chest/belly
    // near legs + paws + claws
    [[-30, 58], [64, 54]].forEach(p => {
      poly(ctx, [[p[0] - 14, p[1]], [p[0] + 14, p[1]], [p[0] + 10, p[1] + 72], [p[0] - 10, p[1] + 72]],
        grad(ctx, p[0], p[1], p[0], p[1] + 72, [[0, fur2], [1, fur1]]));
      ell(ctx, p[0] + 6, p[1] + 76, 17, 9, fur1);
      ctx.strokeStyle = '#eaf4ff'; ctx.lineWidth = 3.4;
      [-6, 4, 14].forEach(o => {
        ctx.beginPath(); ctx.moveTo(p[0] + o, p[1] + 80); ctx.lineTo(p[0] + o + 6, p[1] + 88); ctx.stroke();
      });
    });
    // mane ruff
    poly(ctx, [[52, -52], [96, -78], [88, -38], [118, -44], [96, -6], [120, 8], [84, 22],
      [92, 52], [58, 34], [44, 58], [36, 10], [30, -34]],
      grad(ctx, 40, -70, 110, 50, [[0, fur3], [1, fur2]]));
    // head in profile: ears, snout, jaw, fang
    poly(ctx, [[62, -64], [58, -116], [88, -82]], fur1);
    poly(ctx, [[66, -74], [64, -104], [82, -82]], '#ffb8c8');
    poly(ctx, [[88, -70], [98, -118], [112, -74]], fur2);
    ell(ctx, 92, -46, 40, 36, grad(ctx, 56, -80, 128, -12, [[0, fur2], [1, fur1]]));
    poly(ctx, [[112, -58], [156, -34], [152, -16], [108, -18]],
      grad(ctx, 108, -56, 156, -18, [[0, fur2], [1, fur3]]));
    ell(ctx, 150, -30, 10, 8, '#14102a');
    poly(ctx, [[104, -18], [148, -16], [132, 2], [104, -2]], fur1);
    poly(ctx, [[128, -16], [138, -16], [132, 2]], '#ffffff');
    poly(ctx, [[112, -14], [119, -14], [115, 0]], '#ffffff');
    eye(ctx, 100, -54, 5.6, '#aee6ff');
    rim(ctx, [[-88, -12], [-56, -40], [12, -50], [64, -36]], 'rgba(210,235,255,.9)', 4.4);
    // breath mist
    ctx.fillStyle = 'rgba(220,240,255,.4)';
    ell(ctx, 160, -8, 20, 9, 'rgba(220,240,255,.38)');
    ell(ctx, 146, 6, 14, 7, 'rgba(220,240,255,.3)');
  }

  function drawSerpent(ctx, card, hue) {
    const s1 = `hsl(${hue},66%,26%)`, s2 = `hsl(${hue},74%,46%)`, s3 = `hsl(${(hue + 50) % 360},88%,72%)`;
    // coiled base
    ell(ctx, 0, 112, 108, 34, grad(ctx, 0, 78, 0, 146, [[0, s2], [1, s1]]));
    ell(ctx, 0, 96, 82, 27, grad(ctx, 0, 70, 0, 124, [[0, s3], [.5, s2], [1, s1]]));
    scales(ctx, 0, 104, 170, 44, hue, .55);
    // rising S body with gradient shading (drawn as tapering segments)
    const spine = [];
    for (let i = 0; i <= 26; i++) {
      const t = i / 26;
      spine.push([Math.sin(t * 4.4) * 52 * (1 - t * .35), 104 - t * 196, 34 - t * 13]);
    }
    for (let i = spine.length - 1; i >= 0; i--) {
      const [x, y, r] = spine[i];
      ell(ctx, x, y, r, r * .92,
        grad(ctx, x - r, y, x + r, y, [[0, s3], [.38, s2], [1, s1]]));
    }
    // belly bands along the spine
    ctx.strokeStyle = 'rgba(240,230,255,.5)'; ctx.lineWidth = 3;
    spine.forEach((p, i) => {
      if (i % 2) return;
      ctx.beginPath(); ctx.arc(p[0] - p[2] * .18, p[1], p[2] * .72, .5, Math.PI - .9); ctx.stroke();
    });
    scales(ctx, 6, 6, 76, 150, hue, .4);
    // dorsal fin spines
    spine.forEach((p, i) => {
      if (i % 3 || i < 3) return;
      poly(ctx, [[p[0] + p[2] * .55, p[1] + 8], [p[0] + p[2] + 26, p[1] - 16],
        [p[0] + p[2] * .7, p[1] - 4]], s3);
    });
    // hood fins behind head
    const hx = spine[26][0], hy = spine[26][1];
    [-1, 1].forEach(s => {
      poly(ctx, [[hx + s * 14, hy + 6], [hx + s * 78, hy - 34], [hx + s * 66, hy + 26],
        [hx + s * 84, hy + 44], [hx + s * 30, hy + 44]],
        grad(ctx, hx, hy - 34, hx + s * 80, hy + 44,
          [[0, `hsla(${hue},88%,66%,.95)`], [1, `hsla(${(hue + 60) % 360},90%,52%,.9)`]]));
      ctx.strokeStyle = 'rgba(30,10,60,.45)'; ctx.lineWidth = 2.6;
      for (let f = 0; f < 3; f++) {
        ctx.beginPath(); ctx.moveTo(hx + s * 18, hy + 12);
        ctx.quadraticCurveTo(hx + s * 52, hy - 6 + f * 20, hx + s * (72 - f * 6), hy - 22 + f * 30);
        ctx.stroke();
      }
    });
    // head: elongated skull, horns, jaw, fangs, forked tongue
    ell(ctx, hx, hy - 8, 31, 36, grad(ctx, hx - 30, hy - 44, hx + 30, hy + 26, [[0, s3], [.5, s2], [1, s1]]), -.14);
    [-1, 1].forEach(s => {
      poly(ctx, [[hx + s * 16, hy - 36], [hx + s * 48, hy - 78], [hx + s * 34, hy - 30]],
        grad(ctx, hx, hy - 36, hx + s * 48, hy - 78, [[0, '#fff3c8'], [1, '#b79ae8']]));
    });
    poly(ctx, [[hx - 20, hy + 8], [hx + 22, hy + 4], [hx + 14, hy + 30], [hx - 12, hy + 32]], s1);
    ctx.fillStyle = '#ffffff';
    poly(ctx, [[hx - 15, hy + 12], [hx - 7, hy + 12], [hx - 11, hy + 30]]);
    poly(ctx, [[hx + 8, hy + 10], [hx + 16, hy + 10], [hx + 12, hy + 28]]);
    ctx.strokeStyle = '#ff5d7a'; ctx.lineWidth = 5.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(hx + 2, hy + 28); ctx.lineTo(hx + 4, hy + 56);
    ctx.moveTo(hx + 4, hy + 56); ctx.lineTo(hx - 10, hy + 72);
    ctx.moveTo(hx + 4, hy + 56); ctx.lineTo(hx + 18, hy + 70); ctx.stroke();
    eye(ctx, hx - 14, hy - 16, 5.6, '#d8a8ff');
    eye(ctx, hx + 15, hy - 18, 5.6, '#d8a8ff');
    rim(ctx, spine.filter((_, i) => i % 4 === 0).map(p => [p[0] - p[2] * .82, p[1]]),
      'rgba(235,220,255,.85)', 4);
  }

  function drawSprite(ctx, card, hue) {
    const skin = '#ffe3c8', dress1 = `hsl(${hue},86%,58%)`, dress2 = `hsl(${(hue + 50) % 360},92%,72%)`;
    // translucent layered wings with veins
    [-1, 1].forEach(s => {
      [[118, -108, .62], [104, -34, .5], [82, 34, .42]].forEach((w, i) => {
        const g = grad(ctx, 0, -20, s * w[0], w[1],
          [[0, `hsla(${hue},95%,82%,${w[2]})`], [1, `hsla(${(hue + 70) % 360},95%,70%,${w[2] * .55})`]]);
        poly(ctx, [[s * 12, -24 + i * 16], [s * w[0] * .62, w[1] - 34], [s * w[0], w[1]],
          [s * w[0] * .7, w[1] + 40], [s * 18, 6 + i * 18]], g);
        ctx.strokeStyle = `hsla(${hue},90%,90%,.75)`; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(s * 14, -18 + i * 16);
        ctx.quadraticCurveTo(s * w[0] * .6, w[1] - 12, s * w[0] * .96, w[1] + 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(s * 14, -12 + i * 16);
        ctx.quadraticCurveTo(s * w[0] * .55, w[1] + 22, s * w[0] * .68, w[1] + 38); ctx.stroke();
      });
    });
    // petal dress skirt
    [-52, -30, -10, 12, 34, 54].forEach((x, i) => {
      poly(ctx, [[x * .32, 22], [x - 15, 92], [x, 128 - Math.abs(x) * .5], [x + 16, 90], [x * .32 + 13, 24]],
        grad(ctx, 0, 22, 0, 126, [[0, i % 2 ? dress2 : dress1], [1, `hsla(${hue},90%,80%,.75)`]]));
    });
    // legs + slippers
    [-1, 1].forEach(s => {
      ctx.strokeStyle = skin; ctx.lineWidth = 13; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(s * 13, 84);
      ctx.quadraticCurveTo(s * 22, 116, s * 15, 140); ctx.stroke();
      poly(ctx, [[s * 6, 138], [s * 30, 136], [s * 34, 150], [s * 8, 152]], dress1);
    });
    // torso + sash
    poly(ctx, [[-21, -34], [21, -34], [17, 30], [-17, 30]],
      grad(ctx, -20, -34, 20, 30, [[0, dress2], [1, dress1]]));
    ctx.strokeStyle = '#ffd76e'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(-19, 8); ctx.quadraticCurveTo(0, 18, 19, 8); ctx.stroke();
    ell(ctx, 0, 14, 7, 7, '#ffe27a');
    // arms: one raised with a sparkle wand
    ctx.strokeStyle = skin; ctx.lineWidth = 12; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-18, -24);
    ctx.quadraticCurveTo(-52, -6, -62, 26); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(18, -24);
    ctx.quadraticCurveTo(50, -44, 66, -74); ctx.stroke();
    ctx.strokeStyle = '#c98f3d'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(58, -58); ctx.lineTo(84, -104); ctx.stroke();
    ctx.save(); ctx.shadowColor = '#ffe27a'; ctx.shadowBlur = 26;
    poly(ctx, [[84, -132], [92, -108], [116, -104], [96, -90], [102, -66],
      [84, -80], [66, -66], [72, -90], [52, -104], [76, -108]], '#ffe27a');
    ctx.restore();
    // head, hair swirls, face
    ell(ctx, 0, -64, 27, 30, grad(ctx, -26, -92, 26, -36, [[0, '#fff0dc'], [1, skin]]));
    const hair = grad(ctx, 0, -104, 0, -40, [[0, dress2], [1, dress1]]);
    poly(ctx, [[-28, -70], [-34, -108], [0, -122], [34, -108], [28, -70],
      [16, -92], [0, -84], [-16, -92]], hair);
    [-1, 1].forEach(s => {
      poly(ctx, [[s * 24, -84], [s * 44, -40], [s * 34, 6], [s * 22, -30]], hair);
      ell(ctx, s * 15, -64, 4.6, 6.4, '#26306e');
      ell(ctx, s * 16.6, -66.6, 1.7, 2.2, '#ffffff');
      ell(ctx, s * 19, -52, 6.4, 4, 'rgba(255,140,160,.65)');
    });
    ctx.strokeStyle = '#c25a7a'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, -54, 8, .35, Math.PI - .35); ctx.stroke();
    // orbiting sparkles
    const R = rng(97);
    for (let i = 0; i < 22; i++) {
      const a = R() * TAU, rad = 74 + R() * 58;
      const x = Math.cos(a) * rad, y = Math.sin(a) * rad * .92 - 12, r = 2 + R() * 4;
      ctx.fillStyle = 'rgba(255,240,180,.95)';
      poly(ctx, [[x, y - r * 2], [x + r * .7, y - r * .7], [x + r * 2, y],
        [x + r * .7, y + r * .7], [x, y + r * 2], [x - r * .7, y + r * .7],
        [x - r * 2, y], [x - r * .7, y - r * .7]]);
    }
  }

  function drawKnight(ctx, card, hue) {
    const archer = card.shape === 'archer';
    const steel1 = `hsl(${hue},42%,34%)`, steel2 = `hsl(${hue},52%,58%)`, steel3 = `hsl(${hue},66%,80%)`;
    const cloth = `hsl(${hue},78%,40%)`, cloth2 = `hsl(${(hue + 36) % 360},86%,56%)`;
    // flowing cape behind
    poly(ctx, [[-38, -34], [-104, 30], [-88, 132], [-38, 104], [-16, 140], [4, 92],
      [30, 138], [66, 102], [96, 130], [88, 22], [40, -36], [0, -12]],
      grad(ctx, 0, -36, 0, 140, [[0, cloth2], [1, `hsl(${hue},72%,22%)`]]));
    // legs: armored greaves + sabatons
    [-1, 1].forEach(s => {
      poly(ctx, [[s * 8, 62], [s * 36, 62], [s * 34, 118], [s * 12, 118]],
        grad(ctx, s * 8, 62, s * 36, 118, [[0, steel2], [1, steel1]]));
      poly(ctx, [[s * 10, 116], [s * 40, 116], [s * 52, 136], [s * 8, 138]], steel1);
      ell(ctx, s * 23, 66, 15, 13, steel3);
    });
    // faulds (skirt plates) + belt
    [0, 1, 2].forEach(i => {
      poly(ctx, [[-40 + i * 3, 34 + i * 15], [40 - i * 3, 34 + i * 15],
        [34 - i * 3, 52 + i * 15], [-34 + i * 3, 52 + i * 15]],
        grad(ctx, 0, 34 + i * 15, 0, 54 + i * 15, [[0, steel2], [1, steel1]]));
    });
    ctx.fillStyle = '#5a3a12'; ctx.fillRect(-38, 26, 76, 13);
    rr(ctx, -11, 25, 22, 15, 3); ctx.fillStyle = '#ffd76e'; ctx.fill();
    // breastplate with central ridge + emblem
    poly(ctx, [[-44, -40], [44, -40], [40, 30], [0, 46], [-40, 30]],
      grad(ctx, -44, -40, 44, 44, [[0, steel3], [.45, steel2], [1, steel1]]));
    poly(ctx, [[-44, -40], [0, -52], [0, 46], [-40, 30]],
      'rgba(255,255,255,.28)');
    ctx.strokeStyle = 'rgba(20,26,54,.5)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -50); ctx.lineTo(0, 44); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -12, 17, 0, TAU);
    ctx.fillStyle = cloth; ctx.fill();
    ctx.lineWidth = 3.4; ctx.strokeStyle = '#ffd76e'; ctx.stroke();
    ctx.fillStyle = '#ffe9a8'; ctx.font = '900 24px Georgia,serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(archer ? '➶' : '✦', 0, -11);
    // pauldrons (layered shoulder plates)
    [-1, 1].forEach(s => {
      [0, 1, 2].forEach(i => {
        ell(ctx, s * (46 + i * 4), -38 + i * 15, 25 - i * 3, 17,
          grad(ctx, s * 26, -56, s * 72, -6, [[0, steel3], [1, steel1]]), s * .35);
      });
    });
    if (!archer) {
      // shield arm: big heater shield with sun emblem
      poly(ctx, [[-104, -34], [-44, -46], [-40, 44], [-72, 104], [-100, 52]],
        grad(ctx, -104, -46, -40, 104, [[0, steel3], [.5, cloth], [1, steel1]]));
      ctx.lineWidth = 5; ctx.strokeStyle = '#ffd76e';
      ctx.beginPath(); ctx.moveTo(-104, -34); ctx.lineTo(-44, -46); ctx.lineTo(-40, 44);
      ctx.lineTo(-72, 104); ctx.lineTo(-100, 52); ctx.closePath(); ctx.stroke();
      ctx.save(); ctx.translate(-72, 6); ctx.shadowColor = '#ffb340'; ctx.shadowBlur = 18;
      for (let i = 0; i < 8; i++) {
        ctx.rotate(TAU / 8);
        poly(ctx, [[-5, -14], [0, -36], [5, -14]], '#ffd76e');
      }
      ell(ctx, 0, 0, 14, 14, '#ffe9a8');
      ctx.restore();
      // sword arm raised
      ctx.strokeStyle = steel1; ctx.lineWidth = 20; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(52, -26);
      ctx.quadraticCurveTo(84, -6, 92, -44); ctx.stroke();
      ell(ctx, 93, -48, 12, 12, steel2);
      const blade = grad(ctx, 92, -52, 138, -152, [[0, '#dfeaff'], [.5, '#ffffff'], [1, '#9fc4ff']]);
      poly(ctx, [[86, -56], [132, -158], [146, -162], [104, -48]], blade);
      poly(ctx, [[132, -158], [150, -176], [146, -162]], '#ffffff');
      ctx.strokeStyle = '#ffd76e'; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(72, -66); ctx.lineTo(112, -34); ctx.stroke();
      ell(ctx, 90, -44, 8, 8, '#ff5d7a');
    } else {
      // bow arm extended, string drawn, glowing arrow nocked
      ctx.strokeStyle = steel1; ctx.lineWidth = 19; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(50, -26);
      ctx.quadraticCurveTo(86, -22, 104, -18); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-48, -24);
      ctx.quadraticCurveTo(-72, 6, -34, 16); ctx.stroke();
      ctx.strokeStyle = '#7a4a1e'; ctx.lineWidth = 11;
      ctx.beginPath(); ctx.arc(58, -18, 104, -1.22, 1.22); ctx.stroke();
      ctx.strokeStyle = '#c98f3d'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(58, -18, 104, -1.22, 1.22); ctx.stroke();
      const bx = 58 + Math.cos(-1.22) * 104, by = -18 + Math.sin(-1.22) * 104;
      ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(-30, -14); ctx.lineTo(bx, -36 - by + 0); ctx.stroke();
      ctx.save(); ctx.shadowColor = '#ffe27a'; ctx.shadowBlur = 16;
      ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(-34, -14); ctx.lineTo(158, -14); ctx.stroke();
      poly(ctx, [[158, -14], [130, -26], [130, -2]], '#fff3c8');
      ctx.restore();
      poly(ctx, [[-34, -14], [-58, -28], [-50, -14], [-58, 0]], cloth2);
      // quiver on the back
      poly(ctx, [[-58, -30], [-38, -40], [-24, 34], [-44, 42]],
        grad(ctx, -58, -40, -24, 42, [[0, '#a86a2e'], [1, '#5a3a12']]));
      [-52, -42].forEach(x => {
        ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(x, -36); ctx.lineTo(x - 8, -66); ctx.stroke();
        poly(ctx, [[x - 8, -66], [x - 20, -52], [x - 2, -54]], cloth2);
      });
    }
    // helmet / hood
    if (!archer) {
      ell(ctx, 0, -78, 31, 36, grad(ctx, -30, -112, 30, -44, [[0, steel3], [.55, steel2], [1, steel1]]));
      poly(ctx, [[-31, -92], [31, -92], [24, -116], [-24, -116]], steel2);
      // plume
      poly(ctx, [[-6, -112], [30, -152], [64, -146], [26, -104], [52, -96], [10, -96]],
        grad(ctx, 0, -152, 60, -96, [[0, cloth2], [1, cloth]]));
      // visor slit with glowing eyes + breath holes
      rr(ctx, -27, -88, 54, 17, 8); ctx.fillStyle = '#10142e'; ctx.fill();
      eye(ctx, -12, -79.5, 4.6, '#aee6ff');
      eye(ctx, 12, -79.5, 4.6, '#aee6ff');
      ctx.fillStyle = 'rgba(16,20,46,.75)';
      [-14, -5, 5, 14].forEach(x => { ctx.beginPath(); ctx.arc(x, -58, 2.8, 0, TAU); ctx.fill(); });
      ctx.strokeStyle = '#ffd76e'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, -114); ctx.lineTo(0, -92); ctx.stroke();
    } else {
      poly(ctx, [[-34, -58], [-38, -104], [0, -126], [38, -104], [34, -58],
        [18, -84], [0, -78], [-18, -84]],
        grad(ctx, 0, -126, 0, -56, [[0, cloth2], [1, cloth]]));
      ell(ctx, 0, -74, 24, 28, grad(ctx, -22, -100, 22, -48, [[0, '#fff0dc'], [1, '#f2c49b']]));
      poly(ctx, [[-24, -88], [24, -88], [14, -104], [-14, -104]], cloth);
      [-1, 1].forEach(s => {
        ell(ctx, s * 10, -76, 4, 5.6, '#26306e');
        ell(ctx, s * 11.4, -78.4, 1.5, 2, '#ffffff');
      });
      ctx.strokeStyle = '#a85a3a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, -64, 7, .4, Math.PI - .4); ctx.stroke();
      // feather in the hood
      poly(ctx, [[20, -104], [58, -142], [52, -100], [30, -88]],
        grad(ctx, 20, -104, 58, -142, [[0, '#8dffb0'], [1, '#2e9d6e']]));
    }
    rim(ctx, [[-44, -40], [-40, 30]], 'rgba(255,240,200,.8)', 3.6);
  }

  /* ---------- spell art ---------- */
  function drawSpell(ctx, card, hue) {
    const R = rng(seedOf(card.id));
    if (card.shape === 'bolt') {
      // storm cloud the bolt falls from
      [[-70, -118, 56], [0, -134, 68], [72, -116, 54], [-34, -102, 48], [40, -100, 50]]
        .forEach(c => ell(ctx, c[0], c[1], c[2], c[2] * .52,
          grad(ctx, 0, c[1] - 30, 0, c[1] + 30, [[0, '#6a5a9e'], [1, '#2c2154']])));
      ctx.fillStyle = 'rgba(255,240,200,.85)';
      for (let i = 0; i < 26; i++) { // rain streaks
        const x = -130 + R() * 260, y = -80 + R() * 190;
        ctx.save(); ctx.translate(x, y); ctx.rotate(.32);
        ctx.globalAlpha = .25 + R() * .5; ctx.fillRect(0, 0, 2.6, 17); ctx.restore();
      }
      ctx.globalAlpha = 1;
      // branching lightning: glow pass, core pass (classic zigzag silhouette)
      const boltPath = [[44, -134], [-38, -18], [2, -22], [-52, 96], [-14, 88],
        [-44, 150], [58, 18], [16, 12], [66, -78], [26, -70]];
      // layered glow (no shadowBlur: it erases clipped canvas in software renderers)
      poly(ctx, boltPath.map(p => [p[0] * 1.5, p[1]]), 'rgba(255,190,60,.34)');
      poly(ctx, boltPath.map(p => [p[0] * 1.24, p[1]]), 'rgba(255,215,110,.55)');
      poly(ctx, boltPath, '#ffcf4d');
      poly(ctx, boltPath.map(p => [p[0] * .55 + 4, p[1]]), '#fffbe8');
      ctx.strokeStyle = 'rgba(255,230,160,.95)'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
      [[-8, -30, -76, 6, -104, -8], [30, -58, 96, -34, 124, -58],
       [-16, 52, -84, 88, -112, 76], [16, 22, 78, 58, 108, 48]].forEach(b => {
        ctx.beginPath(); ctx.moveTo(b[0], b[1]);
        ctx.lineTo(b[2], b[3]); ctx.lineTo(b[4], b[5]); ctx.stroke();
      });
      // impact starburst at the strike point
      ctx.save(); ctx.translate(-38, 146);
      for (let i = 0; i < 9; i++) {
        ctx.rotate(TAU / 9);
        poly(ctx, [[-6, 0], [58 + R() * 26, 0], [-6, 7]], 'rgba(255,233,168,.9)');
      }
      ctx.restore();
    } else if (card.shape === 'heal') {
      // radiant sun-cross with rays, doves and leaves
      ctx.save(); ctx.rotate(.2);
      for (let i = 0; i < 16; i++) {
        ctx.rotate(TAU / 16);
        poly(ctx, [[0, -26], [150, 0], [0, 26]], `rgba(190,255,205,${i % 2 ? .16 : .3})`);
      }
      ctx.restore();
      ctx.save(); ctx.shadowColor = '#8dffb0'; ctx.shadowBlur = 44;
      const cg = grad(ctx, 0, -128, 0, 128, [[0, '#eaffea'], [.5, '#8dffb0'], [1, '#2e9d6e']]);
      const cgH = grad(ctx, -128, 0, 128, 0, [[0, '#2e9d6e'], [.5, '#a8ffc4'], [1, '#2e9d6e']]);
      rr(ctx, -126, -31, 252, 62, 20); ctx.fillStyle = cgH; ctx.fill();
      rr(ctx, -31, -126, 62, 252, 20); ctx.fillStyle = cg; ctx.fill();
      ctx.restore();
      ctx.lineWidth = 4.4; ctx.strokeStyle = 'rgba(255,255,255,.95)';
      rr(ctx, -126, -31, 252, 62, 20); ctx.stroke();
      rr(ctx, -31, -126, 62, 252, 20); ctx.stroke();
      ell(ctx, 0, 0, 27, 27, '#ffffff');
      ell(ctx, 0, 0, 17, 17, '#ffd76e');
      // ring of orbiting leaves + sparkles
      for (let i = 0; i < 14; i++) {
        const a = i / 14 * TAU, x = Math.cos(a) * 138, y = Math.sin(a) * 138;
        ctx.save(); ctx.translate(x, y); ctx.rotate(a + .8);
        poly(ctx, [[0, -15], [9, 0], [0, 15], [-9, 0]],
          i % 2 ? '#8dffb0' : '#ffd76e');
        ctx.restore();
      }
      // two doves
      [[-92, -92, 1], [96, -80, -1]].forEach(d => {
        ctx.save(); ctx.translate(d[0], d[1]); ctx.scale(d[2], 1);
        ell(ctx, 0, 0, 27, 15, '#ffffff', -.25);
        ell(ctx, 24, -11, 10, 9, '#ffffff');
        poly(ctx, [[32, -12], [46, -8], [32, -4]], '#ffb340');
        poly(ctx, [[-6, -6], [-34, -40], [-16, -2], [-38, -14], [-12, 8]],
          'rgba(240,248,255,.95)');
        poly(ctx, [[-24, 4], [-52, 16], [-26, 16]], '#dfeaff');
        ell(ctx, 26, -13, 2.4, 2.4, '#26306e');
        ctx.restore();
      });
    } else if (card.shape === 'draw') {
      // oracle eye ringed by runes, cards fanning below
      ctx.save(); ctx.shadowColor = '#e08aff'; ctx.shadowBlur = 30;
      ctx.strokeStyle = 'rgba(255,215,130,.95)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, -52, 96, 0, TAU); ctx.stroke();
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(0, -52, 78, 0, TAU); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#ffd76e'; ctx.font = '900 25px Georgia,serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const runes = '✦◆✧▲●☾✦◆✧▲●☾';
      for (let i = 0; i < runes.length; i++) {
        const a = i / runes.length * TAU;
        ctx.save(); ctx.translate(Math.cos(a) * 87, -52 + Math.sin(a) * 87);
        ctx.rotate(a + Math.PI / 2); ctx.fillText(runes[i], 0, 0); ctx.restore();
      }
      // the eye itself
      poly(ctx, [[-72, -52], [-30, -92], [30, -92], [72, -52], [30, -14], [-30, -14]],
        grad(ctx, 0, -94, 0, -12, [[0, '#ffffff'], [1, '#d8c8ff']]));
      ctx.save();
      ctx.beginPath(); ctx.arc(0, -52, 34, 0, TAU); ctx.clip();
      const iris = ctx.createRadialGradient(0, -52, 4, 0, -52, 36);
      iris.addColorStop(0, '#ffe9ff'); iris.addColorStop(.45, '#c45cff'); iris.addColorStop(1, '#4a1e8f');
      ctx.fillStyle = iris; ctx.fillRect(-36, -88, 72, 72);
      ell(ctx, 0, -52, 13, 19, '#160a30');
      ell(ctx, -9, -64, 6, 6, '#ffffff');
      ctx.restore();
      ctx.strokeStyle = '#ffd76e'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-72, -52);
      ctx.quadraticCurveTo(0, -104, 72, -52);
      ctx.quadraticCurveTo(0, -2, -72, -52); ctx.stroke();
      // fanned glowing cards below
      [-1, 0, 1].forEach(i => {
        ctx.save(); ctx.translate(i * 58, 92); ctx.rotate(i * .34);
        ctx.shadowColor = '#c45cff'; ctx.shadowBlur = 22;
        rr(ctx, -42, -62, 84, 126, 11);
        ctx.fillStyle = grad(ctx, 0, -62, 0, 64,
          [[0, `hsl(${hue},80%,62%)`], [1, `hsl(${hue},76%,30%)`]]); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.lineWidth = 3.6; ctx.strokeStyle = '#ffe9a8'; ctx.stroke();
        ctx.fillStyle = '#fff3c8'; ctx.font = '900 46px Georgia,serif';
        ctx.fillText('✦', 0, 2);
        ctx.restore();
      });
    } else { // nova
      ctx.save(); ctx.rotate(.16);
      for (let i = 0; i < 18; i++) {
        ctx.rotate(TAU / 18);
        poly(ctx, [[0, -17], [162, 0], [0, 17]],
          `rgba(255,150,220,${i % 2 ? .14 : .3})`);
      }
      ctx.restore();
      // orbiting shards
      for (let i = 0; i < 11; i++) {
        const a = i / 11 * TAU + .4, rad = 104 + (i % 3) * 22;
        const x = Math.cos(a) * rad, y = Math.sin(a) * rad * .94;
        ctx.save(); ctx.translate(x, y); ctx.rotate(a + 1.2);
        poly(ctx, [[0, -22], [11, 8], [0, 22], [-11, 8]],
          grad(ctx, 0, -22, 0, 22, [[0, '#ffe9ff'], [.5, '#ff5dd2'], [1, '#8f1e6e']]));
        ctx.restore();
      }
      // star core: layered spikes
      const star = (n, r1, r2, fill, rot) => {
        ctx.save(); ctx.rotate(rot || 0);
        for (let i = 0; i < n; i++) {
          ctx.rotate(TAU / n);
          poly(ctx, [[-r1 * .32, -r1 * .4], [0, -r2], [r1 * .32, -r1 * .4]], fill);
        }
        ctx.restore();
      };
      ctx.save(); ctx.shadowColor = '#ff5dd2'; ctx.shadowBlur = 46;
      star(12, 62, 148, '#c2187a', 0);
      star(12, 52, 122, '#ff5dd2', .26);
      star(8, 42, 92, '#ffb8ec', .1);
      ctx.restore();
      const core = ctx.createRadialGradient(-12, -14, 4, 0, 0, 56);
      core.addColorStop(0, '#ffffff'); core.addColorStop(.5, '#ffe9a8'); core.addColorStop(1, '#ff9d2e');
      ell(ctx, 0, 0, 48, 48, core);
      ell(ctx, 0, 0, 26, 26, '#ffffff');
      // shockwave rings
      ctx.strokeStyle = 'rgba(255,184,236,.8)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(0, 6, 146, 52, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,233,168,.55)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 10, 166, 62, 0, 0, TAU); ctx.stroke();
    }
  }

  /* ---------- dispatcher ---------- */
  function drawCreature(ctx, card, cx, cy, s) {
    const hue = card.hue;
    const fit = card.shape === 'wolf' ? .9 : card.shape === 'knight' ? .96 : 1;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(s * fit, s * fit);
    // aura halo + ground glow ellipse
    const aura = ctx.createRadialGradient(0, -16, 12, 0, -16, 168);
    aura.addColorStop(0, `hsla(${hue},96%,74%,.62)`);
    aura.addColorStop(.55, `hsla(${hue},92%,60%,.26)`);
    aura.addColorStop(1, 'hsla(0,0%,0%,0)');
    ctx.fillStyle = aura; ctx.fillRect(-180, -196, 360, 392);
    ell(ctx, 0, 138, 104, 20, 'rgba(16,6,36,.42)');
    ell(ctx, 0, 134, 76, 14, `hsla(${hue},92%,70%,.34)`);
    paint(ctx, card, hue);
    ctx.restore();
  }
  function paint(ctx, card, hue) {
    switch (card.shape) {
      case 'dragon': drawDragon(ctx, card, hue); break;
      case 'phoenix': drawPhoenix(ctx, card, hue); break;
      case 'golem': case 'titan': drawGolem(ctx, card, hue); break;
      case 'wolf': drawWolf(ctx, card, hue); break;
      case 'serpent': drawSerpent(ctx, card, hue); break;
      case 'sprite': drawSprite(ctx, card, hue); break;
      case 'knight': case 'archer': drawKnight(ctx, card, hue); break;
      default: drawSpell(ctx, card, hue);
    }
  }

  return { drawScene, drawCreature, rr };
})();
