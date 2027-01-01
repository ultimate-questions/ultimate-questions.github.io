// Adapted from ultimate-questions/research website/app.js at fe013b2.
function drawOrbits({layout, branches, color, nameOf, formatCount}) {
  const $ = selector => document.querySelector(selector);
  // Seeded star field and small, shaded worlds. Only redraw when the map resizes.
  function randomStream(seed) {
    return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  }
  function planet(id, i) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 240;
    const ctx = canvas.getContext('2d'),
      tone = color(id),
      random = randomStream(i + 50);
    ctx.translate(120, 120);
    ctx.rotate(((i % 3) - 1) * 0.36);
    const ring = id === 'q-cosmos' || id === 'q-purpose';
    function rings(start) {
      for (let r = 64; r < 107; r += 1.2) {
        ctx.beginPath();
        ctx.ellipse(0, 0, r, r * 0.23, 0, start, start + Math.PI);
        ctx.strokeStyle = tone;
        ctx.globalAlpha = 0.25 + 0.65 * random();
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    if (ring) rings(Math.PI);
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, 50, 0, 2 * Math.PI);
    ctx.clip();
    ctx.fillStyle = tone;
    ctx.fill();
    for (let j = 0; j < 2000; j++) {
      ctx.fillStyle = random() > 0.5 ? '#fff' : '#0a0d34';
      ctx.globalAlpha = random() * 0.14;
      const x = random() * 100 - 50,
        y = random() * 100 - 50;
      ctx.beginPath();
      ctx.ellipse(x, y, random() * (ring ? 55 : 12), random() * 2.5, 0, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const light = ctx.createRadialGradient(-26, -32, 0, -20, -24, 79);
    for (const [offset, shade] of [
      [0, '#ffffffba'],
      [0.28, '#ffffff14'],
      [0.51, '#0b10301a'],
      [0.82, '#040619e0'],
      [0.94, '#020419ef'],
      [1, tone + '66'],
    ])
      light.addColorStop(offset, shade);
    ctx.fillStyle = light;
    ctx.fillRect(-50, -50, 100, 100);
    ctx.restore();
    if (ring) rings(0);
    return canvas;
  }
  if (layout.length > 12) $('#space').style.setProperty('--grid', '1');
  const buttons = layout.map((id, i) => {
    const button = document.createElement('button');
    button.dataset.q = id;
    button.style.setProperty('--tone', color(id));
    button.append(planet(id, i));
    const label = document.createElement('strong');
    const count = branches[id].items.length;
    label.textContent = nameOf(id);
    button.append(label);
    const sub = document.createElement('span');
    sub.textContent = formatCount(count);
    button.append(sub);
    $('#nodes').append(button);
    return button;
  });
  function draw() {
    const w = $('#space').clientWidth,
      h = $('#space').clientHeight;
    if (!w || !h) return;
    const canvas = $('#space > canvas'),
      ctx = canvas.getContext('2d'),
      rand = randomStream(195);
    const ratio = Math.min(window.devicePixelRatio, 2);
    canvas.width = w * ratio;
    canvas.height = h * ratio;
    ctx.scale(ratio, ratio);
    function glow(x, y, r, shade) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, shade);
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 450; i++) {
      const x = rand() * w,
        y = h * (0.87 - (0.74 * x) / w) + h * (rand() + rand() - 1) * 0.32;
      glow(x, y, rand() * 85 + 8, rand() > 0.48 ? '#3722600c' : '#12447a0d');
    }
    for (let i = 0; i < (w * h) / 170; i++) {
      const x = rand() * w,
        y = rand() * h,
        r = rand() ** 5;
      ctx.globalAlpha = 0.2 + rand() * 0.65;
      ctx.fillStyle = i % 4 ? '#b7ceff' : '#fff2dc';
      ctx.beginPath();
      ctx.arc(x, y, 0.3 + r * 0.85, 0, Math.PI * 2);
      ctx.fill();
      if (r > 0.94) {
        glow(x, y, 6, '#88aaff66');
        ctx.fillRect(x - 0.35, y - 3, 0.7, 6);
        ctx.fillRect(x - 3, y - 0.35, 6, 0.7);
      }
    }
    ctx.globalAlpha = 1;
    const cx = w * 0.5,
      cy = h * 0.47,
      compact = w < 510 || buttons.length > 12;
    if (compact) {
      const step = (h - 85) / 3;
      if (buttons.length === 9 && step >= 118) {
        ctx.strokeStyle = '#aacaff4a';
        for (let row = 0; row < 3; row++) {
          const y = 55 + step * (row + 0.5) - 25;
          ctx.beginPath();
          ctx.moveTo(w / 6, y);
          ctx.lineTo((w * 5) / 6, y);
          ctx.stroke();
        }
      }
      return;
    }
    for (let j = 1; j <= 5; j++) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, w * 0.092 * j, h * 0.082 * j, -0.09, 0, 2 * Math.PI);
      ctx.setLineDash(j % 2 ? [2, 6] : []);
      ctx.strokeStyle = '#a7c0ff2b';
      ctx.stroke();
    }
    ctx.setLineDash([]);
    buttons.forEach((button, i) => {
      const angle = (2 * Math.PI * (i - 2.25)) / buttons.length;
      const x = cx + w * 0.39 * Math.cos(angle),
        y = cy + h * 0.34 * Math.sin(angle);
      const radius =
        Math.min(w / 36, h / 24, 28) * [1.26, 1, 0.9, 1.04, 1.15, 0.75, 0.91, 0.86, 0.94][i % 9];
      button.style.left = x + 'px';
      button.style.top = y + 'px';
      button.style.setProperty('--radius', radius + 'px');
      const shade = color(layout[i]);
      const line = ctx.createLinearGradient(cx, cy, x, y);
      line.addColorStop(0, '#ffeaba99');
      line.addColorStop(1, shade + 'aa');
      ctx.strokeStyle = line;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.quadraticCurveTo((x + cx) / 2 - (y - cy) * 0.12, (y + cy) / 2 + (x - cx) * 0.12, x, y);
      ctx.stroke();
      glow(x, y, radius * 2.8, shade + '51');
    });
    const r = Math.min(w, h) * 0.056;
    glow(cx, cy, r * 3.8, '#ff822366');
    glow(cx, cy, r * 1.9, '#ff9c39ff');
    for (let i = 0; i < 380; i++) {
      const a = rand() * Math.PI * 2,
        d = r * (1 + rand() ** 4 * 1.18);
      ctx.strokeStyle = '#ffd58135';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.sin(a) * d, cy + Math.cos(a) * d);
      ctx.stroke();
    }
    ctx.fillStyle = '#fff5cd';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.87, 0, Math.PI * 2);
    ctx.fill();
  }
  const resize = new ResizeObserver(draw);
  resize.observe($('#space'));

  return () => resize.disconnect();
}
