/* Анимация упражнений: схематичная фигурка (вид сбоку), интерполяция между двумя позами.
   Работающие сегменты подсвечены акцентным цветом. Не требует интернета. */
(function () {
  const stand = {sh:[100,45], hip:[100,90], kn:[100,118], ft:[100,146], el:[100,65], hd:[102,90]};
  const P = (o) => Object.assign({}, stand, o);
  const floor = '<line x1="10" y1="150" x2="190" y2="150" class="fl"/>';
  const bench = (y, x1, x2) => `<rect x="${x1}" y="${y}" width="${x2-x1}" height="7" rx="3" class="eq"/><line x1="${x1+10}" y1="${y+7}" x2="${x1+10}" y2="150" class="eq2"/><line x1="${x2-10}" y1="${y+7}" x2="${x2-10}" y2="150" class="eq2"/>`;
  const barH = (y) => `<line x1="60" y1="${y}" x2="140" y2="${y}" class="eq2"/>`;

  const A = {
    bench:    {hl:['torso','arm'], deco: floor + bench(110,40,165),
      A:{sh:[58,103],hip:[105,103],kn:[140,96],ft:[150,148],el:[70,94],hd:[60,86]},
      B:{el:[60,72],hd:[58,42]}},
    incline:  {hl:['torso','arm'], deco: floor + '<polygon points="40,125 95,118 95,126 40,128" class="eq"/><line x1="95" y1="124" x2="95" y2="150" class="eq2"/>',
      A:{sh:[62,84],hip:[95,116],kn:[130,104],ft:[134,148],el:[78,92],hd:[70,76]},
      B:{el:[66,60],hd:[62,34]}},
    row:      {hl:['torso','arm'], deco: floor,
      A:{sh:[62,62],hip:[112,84],kn:[104,116],ft:[100,148],el:[66,92],hd:[66,120]},
      B:{el:[96,70],hd:[84,92]}},
    seatrow:  {hl:['torso','arm'], deco: floor + '<line x1="60" y1="102" x2="105" y2="102" class="eq"/><line x1="185" y1="70" x2="150" y2="74" class="eq2"/>',
      A:{sh:[82,58],hip:[82,98],kn:[122,96],ft:[126,146],el:[112,68],hd:[142,74]},
      B:{el:[76,80],hd:[108,78]}},
    ohp:      {hl:['arm'], deco: floor + '<line x1="82" y1="96" x2="118" y2="96" class="eq"/>',
      A:{sh:[100,48],hip:[100,92],kn:[134,92],ft:[138,146],el:[112,68],hd:[108,44]},
      B:{el:[104,38],hd:[102,10]}},
    pulldown: {hl:['torso','arm'], deco: floor + '<line x1="60" y1="8" x2="150" y2="8" class="eq2"/>',
      A:{sh:[100,62],hip:[100,102],kn:[134,100],ft:[136,146],el:[106,36],hd:[110,10]},
      B:{el:[86,78],hd:[110,56]}},
    pullup:   {hl:['torso','arm'], deco: '<line x1="50" y1="12" x2="150" y2="12" class="eq2"/>',
      A:{sh:[100,52],hip:[100,96],kn:[104,124],ft:[100,148],el:[100,32],hd:[100,12]},
      B:{sh:[100,24],hip:[100,66],kn:[106,94],ft:[100,120],el:[112,40]}},
    lat:      {hl:['arm'], deco: floor,
      A:{el:[100,66],hd:[108,90]},
      B:{el:[126,48],hd:[150,46]}},
    curl:     {hl:['arm'], deco: floor,
      A:{el:[102,68],hd:[106,94]},
      B:{el:[106,68],hd:[124,44]}},
    pushdown: {hl:['arm'], deco: floor + '<line x1="70" y1="8" x2="150" y2="8" class="eq2"/>',
      A:{el:[104,68],hd:[122,50]},
      B:{el:[100,68],hd:[104,96]}},
    skull:    {hl:['arm'], deco: floor + bench(110,40,165),
      A:{sh:[58,103],hip:[105,103],kn:[140,96],ft:[150,148],el:[60,70],hd:[60,40]},
      B:{el:[60,70],hd:[30,82]}},
    squat:    {hl:['leg'], deco: floor,
      A:{sh:[100,45],hip:[100,90],kn:[102,118],ft:[100,146],el:[92,62],hd:[100,44]},
      B:{sh:[92,70],hip:[68,112],kn:[116,108],ft:[100,146],el:[84,82],hd:[96,64]}},
    legpress: {hl:['leg'], deco: floor + '<line x1="40" y1="100" x2="76" y2="130" class="eq"/><line x1="135" y1="50" x2="150" y2="82" class="eq"/>',
      A:{sh:[44,100],hip:[72,124],kn:[100,86],ft:[124,112],el:[56,112],hd:[68,118]},
      B:{kn:[108,96],ft:[142,70]}},
    rdl:      {hl:['leg','torso'], deco: floor,
      A:{sh:[100,45],hip:[100,90],kn:[102,118],ft:[100,146],el:[102,68],hd:[108,94]},
      B:{sh:[134,72],hip:[80,86],kn:[90,118],ft:[100,146],el:[132,92],hd:[132,114]}},
    legcurl:  {hl:['leg'], deco: floor + '<rect x="30" y="104" width="115" height="7" rx="3" class="eq"/>',
      A:{sh:[40,96],hip:[92,98],kn:[132,98],ft:[172,98],el:[52,100],hd:[66,100]},
      B:{ft:[124,56]}},
    legext:   {hl:['leg'], deco: floor + '<rect x="50" y="104" width="75" height="7" rx="3" class="eq"/><line x1="60" y1="40" x2="60" y2="104" class="eq"/>',
      A:{sh:[66,60],hip:[78,100],kn:[122,100],ft:[126,142],el:[76,80],hd:[96,98]},
      B:{ft:[166,100]}},
    calf:     {hl:['leg'], deco: floor,
      A:{sh:[100,45],hip:[100,90],kn:[100,118],ft:[100,146],el:[100,66],hd:[102,90]},
      B:{sh:[100,35],hip:[100,80],kn:[100,109],ft:[100,146],el:[100,56],hd:[102,80]}},
    crunch:   {hl:['torso'], deco: floor,
      A:{sh:[50,126],hip:[100,128],kn:[128,98],ft:[142,128],el:[44,112],hd:[56,100]},
      B:{sh:[74,100],el:[70,92],hd:[84,88]}},
    hangraise:{hl:['leg','torso'], deco: '<line x1="50" y1="10" x2="150" y2="10" class="eq2"/>',
      A:{sh:[100,40],hip:[100,84],kn:[100,114],ft:[100,144],el:[100,26],hd:[100,10]},
      B:{kn:[134,86],ft:[170,92]}},
    plank:    {hl:['torso','leg'], deco: floor,
      A:{sh:[48,104],hip:[108,114],kn:[138,122],ft:[170,134],el:[48,132],hd:[76,134]},
      B:{hip:[108,108],kn:[138,118],ft:[170,134]}},
    lunge:    {hl:['leg'], deco: floor + '<rect x="24" y="124" width="36" height="26" rx="3" class="eq"/>',
      A:{sh:[88,36],hip:[88,80],kn:[112,112],ft:[116,146],kn2:[70,106],ft2:[46,122],el:[88,58],hd:[90,82]},
      B:{sh:[88,58],hip:[88,102],kn:[118,112],ft:[116,146],kn2:[66,122],ft2:[46,122],el:[88,80],hd:[90,104]}},
    rear:     {hl:['arm','torso'], deco: floor,
      A:{sh:[62,62],hip:[112,84],kn:[104,116],ft:[100,148],el:[66,92],hd:[66,118]},
      B:{el:[74,84],hd:[82,64]}}
  };

  const live = new Set();
  const lerp = (a, b, t) => a + (b - a) * t;
  const L = (a, b, c) => `<line x1="0" y1="0" x2="0" y2="0" class="${c}"/>`;

  function build(host, key, load) {
    const d = A[key] || A.squat;
    host.innerHTML = `<svg viewBox="0 0 200 160" class="anim" aria-hidden="true">${d.deco}
      <g class="fig">
        <line data-s="th2" class="seg back"/><line data-s="sh2" class="seg back"/>
        <line data-s="th" class="seg"/><line data-s="sh" class="seg"/>
        <line data-s="to" class="seg thick"/>
        <line data-s="ua" class="seg"/><line data-s="fa" class="seg"/>
        <circle data-s="head" r="9" class="head"/>
        <g data-s="load"></g>
      </g></svg>`;
    const els = {};
    host.querySelectorAll('[data-s]').forEach(e => els[e.dataset.s] = e);
    const hl = new Set(d.hl);
    if (hl.has('torso')) els.to.classList.add('hot');
    if (hl.has('leg')) { els.th.classList.add('hot'); els.sh.classList.add('hot'); }
    if (hl.has('arm')) { els.ua.classList.add('hot'); els.fa.classList.add('hot'); }
    const a = Object.assign({}, stand, d.A);
    const b = Object.assign({}, a, d.B);
    if (!a.kn2) { els.th2.style.display = els.sh2.style.display = 'none'; }
    const inst = {host, els, a, b, load};
    live.add(inst);
    draw(inst, 0);
  }

  function pt(inst, k, t) {
    const p = inst.a[k], q = inst.b[k] || p;
    return [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
  }
  function setLine(e, p, q) { e.setAttribute('x1', p[0]); e.setAttribute('y1', p[1]); e.setAttribute('x2', q[0]); e.setAttribute('y2', q[1]); }

  function draw(inst, t) {
    const g = (k) => pt(inst, k, t), e = inst.els;
    const sh = g('sh'), hip = g('hip'), kn = g('kn'), ft = g('ft'), el = g('el'), hd = g('hd');
    setLine(e.to, sh, hip); setLine(e.th, hip, kn); setLine(e.sh, kn, ft); setLine(e.ua, sh, el); setLine(e.fa, el, hd);
    if (inst.a.kn2) { const k2 = g('kn2'), f2 = g('ft2'); setLine(e.th2, hip, k2); setLine(e.sh2, k2, f2); }
    let dx = sh[0] - hip[0], dy = sh[1] - hip[1]; const n = Math.hypot(dx, dy) || 1;
    e.head.setAttribute('cx', sh[0] + dx / n * 15); e.head.setAttribute('cy', sh[1] + dy / n * 15);
    const ld = inst.load;
    let h = '';
    if (ld === 'db') h = `<rect x="${hd[0]-7}" y="${hd[1]-3}" width="14" height="6" rx="2" class="wt"/>`;
    else if (ld === 'bar') h = `<line x1="${hd[0]-30}" y1="${hd[1]}" x2="${hd[0]+30}" y2="${hd[1]}" class="bar"/><circle cx="${hd[0]-26}" cy="${hd[1]}" r="7" class="wt"/><circle cx="${hd[0]+26}" cy="${hd[1]}" r="7" class="wt"/>`;
    else if (ld === 'cable') h = `<circle cx="${hd[0]}" cy="${hd[1]}" r="4" class="wt"/>`;
    if (h !== inst.lastLoad) { e.load.innerHTML = h; inst.lastLoad = h; }
  }

  function tick(ts) {
    live.forEach(inst => {
      if (!inst.host.isConnected) { live.delete(inst); return; }
      const t = (1 - Math.cos(ts / 1000 * Math.PI * 2 / 3.4)) / 2;
      draw(inst, t);
    });
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  window.mountAnim = (host, exId) => { const x = EX[exId]; build(host, x.a, x.l); };
})();
