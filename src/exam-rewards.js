'use strict';
const EXAM_STYLES = ['chef','kerchief','crown','beret','paper',
  'grandChef','alpine','croissant','appleCap','tricorn'];
function examNumber(id) {
  const match = typeof id === 'string' && /^exam_([1-9]\d*)$/.exec(id);
  const n = match ? Number(match[1]) : 0;
  return Number.isSafeInteger(n) && n % 5 === 0 ? n : 0;
}
const examSkin = n => 'exam_'+n;
function canRetakeExam(n) {
  return Number.isSafeInteger(n) && n > 0 && n < save.tower && isExamTower(n)
    && !!save.log[n] && save.log[n].r !== 'S' && !save.skins.includes(examSkin(n));
}
function skinStyle(id) {
  const n=examNumber(id);
  return n ? EXAM_STYLES[(n/5-1)%EXAM_STYLES.length] : id;
}
function skinName(id) { return T('skin.'+skinStyle(id)); }
// The same silhouette is used above Tefa, on the exam ticket and in the wardrobe.
function drawSkin(id,x,y,size) {
  if (!id || id==='none') return;
  const n=examNumber(id), style=skinStyle(id);
  const edition=Math.floor(Math.max(0,n/5-1)/EXAM_STYLES.length);
  const thread=edition ? 'hsl('+Math.round((edition*137.508+n*2)%360)+',54%,55%)' :
    ({chef:'#568e98',kerchief:'#b75b52',crown:'#ce924d',beret:'#577e78',paper:'#789bb1'}[style] || '#b85c54');
  ctx.save(); ctx.translate(x,y);ctx.scale(size,size);ctx.lineJoin='round';
  const edge='#423832', linen='#f7ead0';
  if (style==='chef') {
    ctx.beginPath(); ctx.moveTo(-16,6);ctx.lineTo(-17,-2);
    ctx.bezierCurveTo(-33,-5,-26,-22,-15,-20);ctx.bezierCurveTo(-14,-32,2,-32,7,-23);
    ctx.bezierCurveTo(23,-33,33,-10,16,-5);ctx.lineTo(16,6);ctx.closePath();trapFinish(linen,edge,2.2);
    for(const dx of [-9,0,9]) trapLine([[dx,-10],[dx*.8,-3]],'#c9b697',1.4);
    rrect(-17,1,34,8,2);trapFinish(thread,edge,1.8);
  } else if(style==='grandChef') {
    drawGrandChef(edition?thread:'#fac74d');
  } else if(style==='alpine') {
    drawAlpineHat(edition?thread:'#df5a36');
  } else if(style==='croissant') {
    drawCroissant(edition?thread:'#ffb23e');
  } else if(style==='appleCap') {
    drawAppleCap(edition?thread:'#ffe2a6');
  } else if(style==='tricorn') {
    drawTricorn(edition?thread:'#ffca5f');
  } else if(style==='paper') {
    ctx.beginPath();ctx.moveTo(-24,8);ctx.lineTo(-15,-17);ctx.lineTo(21,-23);ctx.lineTo(15,8);ctx.closePath();trapFinish(linen,edge,2);
    trapLine([[-17,4],[16,-18],[3,4]],thread,2.5);
  } else if(style==='crown') {
    ctx.beginPath();ctx.moveTo(-22,-15);ctx.lineTo(-9,-6);ctx.lineTo(0,-23);ctx.lineTo(10,-6);ctx.lineTo(22,-15);
    ctx.lineTo(17,8);ctx.lineTo(-17,8);ctx.closePath();trapFinish('#e4b652',edge,2);
    biomeEllipse(0,0,4,5,thread);trapLine([[-15,4],[15,4]],'#fff0ac',2);
  } else if(style==='beret') {
    ctx.beginPath();ctx.moveTo(-20,4);ctx.bezierCurveTo(-35,-7,-12,-25,8,-19);ctx.bezierCurveTo(28,-15,31,0,16,5);
    ctx.closePath();trapFinish(thread,edge,2);trapLine([[-17,5],[15,5]],edge,5);trapLine([[1,-19],[4,-25]],edge,3);
  } else if(style==='glasses' || style==='shades') {
    drawSpectacles(style==='shades');
  } else if(style==='mustache') {
    ctx.beginPath();ctx.moveTo(0,-1);
    ctx.bezierCurveTo(8,-8,14,1,23,-4);ctx.bezierCurveTo(19,5,9,5,0,2);
    ctx.bezierCurveTo(-9,5,-19,5,-23,-4);ctx.bezierCurveTo(-14,1,-8,-8,0,-1);
    ctx.closePath();trapFinish('#3b2013','#e6ac76',1.25);
    biomeEllipse(-9,-1.7,4,1,'#9d6343',-.1);
  } else if(style==='bow') {
    drawBow();
  } else if(style==='sprout') {
    drawSprout();
  } else if(style==='cherry') {
    drawCherries();
  } else if(style==='beanie') {
    drawBeanie();
  } else if(style==='pretzel') {
    drawPretzel();
  } else if(style==='teacup') {
    drawTeacup();
  } else if(style==='cowboy') {
    drawSheriffHat();
  } else if(style==='pilot') {
    drawPilotHelmet();
  } else if(style==='dragon') {
    drawDragonHood();
  } else if(style==='starSpecs') {
    drawStarSpecs();
  } else if(style==='royalWhiskers') {
    drawRoyalWhiskers();
  } else if(style==='berryCrown') {
    drawBerryCrown();
  } else if(style==='pancakeHat') {
    drawPancakeHat();
  } else {
    ctx.beginPath();ctx.moveTo(-23,5);ctx.quadraticCurveTo(-14,-28,5,-17);ctx.lineTo(21,0);ctx.lineTo(28,-5);
    ctx.lineTo(26,11);ctx.lineTo(16,5);ctx.quadraticCurveTo(-4,-3,-23,8);ctx.closePath();trapFinish(thread,edge,2);
    for(const dx of [-10,0,10]) biomeEllipse(dx,dx%3-7,1.7,1.7,linen);
  }
  ctx.restore();
}

// The second set has its own outlines. Keep the highest point within the
// clearance below the jump markers, even on a full-size, unboosted Tefa.
function drawGrandChef(trim) {
  const rim='#50222a';
  ctx.beginPath();ctx.moveTo(-17,2);ctx.lineTo(-21,-20);
  ctx.bezierCurveTo(-24,-29,-14,-32,-9,-28);
  ctx.bezierCurveTo(-7,-35,7,-35,10,-29);
  ctx.bezierCurveTo(20,-32,23,-25,20,-18);
  ctx.lineTo(17,2);ctx.closePath();
  trapFinish(trapGradient(-33,0,['#f17361','#b72739','#721d34']),rim,2.1);
  ctx.lineCap='round';
  for(const s of [-1,1]) {
    trapLine([[s*10,-24],[s*7,-7]],'#811d30',2.4);
    trapLine([[s*10-2,-24],[s*7-2,-9]],'#f6775a',1.25);
  }
  trapLine([[-5,-28],[-1,-30],[3,-29]],'#ffd4a0',2);
  rrect(-19,-5,38,12,3);trapFinish(trapGradient(-5,7,['#fff0a1',trim,'#c57424']),rim,1.9);
  trapLine([[-16,2],[8,2]],'#ad4d2a',1.6);
  // A pair of bay leaves held by a gold rivet.
  ctx.beginPath();ctx.moveTo(12,1);ctx.quadraticCurveTo(8,-16,26,-18);
  ctx.quadraticCurveTo(27,-5,12,1);ctx.closePath();trapFinish('#819c40','#414325',1.7);
  trapLine([[13,-1],[22,-14]],'#d3de78',1.5);
  ctx.beginPath();ctx.moveTo(11,1);ctx.quadraticCurveTo(1,-2,3,-15);
  ctx.quadraticCurveTo(14,-12,11,1);ctx.closePath();trapFinish('#adbf55','#414325',1.6);
  biomeEllipse(12,1,4,4,'#ffe177');ctx.strokeStyle=rim;ctx.lineWidth=1.5;ctx.stroke();
}
function drawAlpineHat(trim) {
  const rim='#203b37';
  ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(-21,2);ctx.lineTo(-12,-19);
  ctx.quadraticCurveTo(-9,-25,-4,-23);ctx.lineTo(4,-21);
  ctx.quadraticCurveTo(12,-25,14,-16);ctx.lineTo(20,1);ctx.closePath();
  trapFinish(trapGradient(-23,1,['#79c1ac','#337967','#205343']),rim,2);
  trapLine([[-11,-14],[-8,-19],[-5,-19]],'#c4e3b2',1.8);
  biomeShape(trim,[[-17,-10],[17,-10],[20,-3],[-20,-3]]);
  ctx.beginPath();ctx.moveTo(11,-5);ctx.bezierCurveTo(7,-14,17,-28,26,-30);
  ctx.quadraticCurveTo(28,-21,23,-18);ctx.lineTo(26,-18);
  ctx.quadraticCurveTo(23,-10,11,-5);ctx.closePath();trapFinish('#fff2cd','#513e2c',1.6);
  trapLine([[11,-4],[21,-23]],'#a86739',1.6);
  ctx.beginPath();ctx.moveTo(-27,-5);ctx.quadraticCurveTo(-1,-.5,26,-8);
  ctx.quadraticCurveTo(29,6,0,6);ctx.quadraticCurveTo(-27,10,-27,-5);ctx.closePath();
  trapFinish('#519782',rim,2.1);
  trapLine([[-23,-2],[-7,0],[11,-1]],'#9bcab1',1.5);
}
function drawCroissant(trim) {
  const crust='#7e3c18';
  // The rolled ends overlap the centre instead of forming a solid arch.
  ctx.lineCap='round';
  for(const s of [-1,1]) {
    ctx.save();ctx.scale(s,1);
    ctx.beginPath();ctx.moveTo(19,-13);ctx.quadraticCurveTo(32,-9,24,9);
    ctx.quadraticCurveTo(18,3,13,2);ctx.closePath();trapFinish('#d98227',crust,1.9);
    trapLine([[22,-6],[24,-3],[24,0]],'#ffca62',1.9);
    ctx.beginPath();ctx.moveTo(5,-19);ctx.bezierCurveTo(17,-25,27,-14,22,-9);
    ctx.lineTo(14,1);ctx.quadraticCurveTo(8,3,5,-4);ctx.closePath();
    trapFinish(trapGradient(-20,1,['#ffde81','#ea9635','#c16820']),crust,2);
    trapLine([[11,-17],[16,-16],[18,-13]],'#fff0ae',2.4);
    ctx.restore();
  }
  ctx.beginPath();ctx.moveTo(-7,-3);ctx.lineTo(-12,-17);
  ctx.bezierCurveTo(-15,-29,14,-29,12,-17);ctx.lineTo(7,-3);
  ctx.quadraticCurveTo(0,1,-7,-3);ctx.closePath();
  trapFinish(trapGradient(-25,-1,['#ffe7a4',trim,'#cb6c1a']),crust,2);
  trapLine([[-7,-18],[-4,-20],[2,-21],[6,-19]],'#fff4bd',2.2);
  trapLine([[-6,-11],[5,-12]],'#dc852d',1.6);
}
function drawAppleCap(trim) {
  ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(-21,5);
  ctx.bezierCurveTo(-28,-20,-16,-26,0,-18);
  ctx.bezierCurveTo(16,-26,26,-14,21,5);ctx.quadraticCurveTo(0,0,-21,5);
  ctx.closePath();trapFinish(trapGradient(-21,5,['#ff8971','#e43935','#a62130']),'#6b231e',2);
  trapLine([[-16,-9],[-14,-13],[-11,-15]],'#ffdfaf',3.3);
  trapLine([[1,-17],[-1,-24],[-6,-29]],'#593a23',4);
  ctx.beginPath();ctx.moveTo(0,-21);ctx.quadraticCurveTo(1,-33,18,-30);
  ctx.quadraticCurveTo(14,-20,0,-21);ctx.closePath();trapFinish('#8fb446','#3e4c24',1.7);
  trapLine([[1,-22],[12,-28]],'#dde47c',1.5);
  ctx.beginPath();ctx.moveTo(-23,1);ctx.quadraticCurveTo(0,-5,23,1);
  ctx.lineTo(22,9);ctx.quadraticCurveTo(0,4,-22,9);ctx.closePath();trapFinish(trim,'#632f22',1.9);
  for(const x of [-14,-6,2,10,18]) biomeEllipse(x,3+.007*x*x,1.1,1.8,'#b16c40',.3);
}
function drawTricorn(trim) {
  ctx.beginPath();ctx.moveTo(-24,6);ctx.quadraticCurveTo(-25,-25,0,-24);
  ctx.quadraticCurveTo(23,-25,24,6);ctx.closePath();trapFinish('#67569b','#28223b',2);
  ctx.beginPath();ctx.moveTo(-21,8);ctx.quadraticCurveTo(-28,3,-29,-15);
  ctx.quadraticCurveTo(-16,-11,-11,-14);ctx.lineTo(-2,-24);
  ctx.quadraticCurveTo(0,-27,3,-24);ctx.lineTo(12,-14);
  ctx.quadraticCurveTo(17,-11,29,-15);ctx.quadraticCurveTo(28,3,21,8);
  ctx.quadraticCurveTo(0,4,-21,8);ctx.closePath();
  trapFinish(trapGradient(-25,8,['#59427c','#352d58','#252037']),'#26182c',2.2);
  trapLine([[-25,-9],[-13,-8],[-9,-10],[0,-20],[9,-10],[13,-8],[25,-9]],trim,3.8);
  biomeShape('#fff1bd',[[0,-13],[2,-8],[8,-7],[4,-3],[5,3],[0,0],[-5,3],[-4,-3],[-8,-7],[-2,-8]]);
}

// Accessory coordinates are shared by the shop icons and Tefa. Keep contours
// simple enough to read when the entire item is only 25–30 pixels wide.
function drawSpectacles(dark) {
  const rim=dark?'#211a19':'#38221a';
  ctx.lineCap='round';
  for (const s of [-1,1]) {
    trapLine([[s*21,-2],[s*29,-5.5]],rim,2.9);
    trapLine([[s*23,-3.6],[s*28,-5.7]],'#d59b57',1);
  }
  ctx.beginPath();ctx.moveTo(-4,-1);ctx.quadraticCurveTo(0,-5,4,-1);
  ctx.strokeStyle=rim;ctx.lineWidth=2.8;ctx.stroke();
  const lens=dark?trapGradient(-9,8,['#413555','#1b1923','#191520']):'rgba(202,235,239,.08)';
  for(const s of [-1,1]) {
    const x=s*12;
    biomeEllipse(x,0,dark?10.6:9.5,dark?8.6:9.5,lens,dark?s*.12:0);
    ctx.strokeStyle=rim;ctx.lineWidth=dark?1.9:2.4;ctx.stroke();
    if (dark) {
      biomeEllipse(x-3,-3,4.6,1.7,'#a5bacd',-.44);
      biomeEllipse(x+2,-4.5,1.1,.9,'#def2ff');
    } else {
      ctx.beginPath();ctx.arc(x,0,9.5,-2.62,-1.12);
      ctx.strokeStyle='#e7b66b';ctx.lineWidth=1;ctx.stroke();
    }
  }
}

function drawBow() {
  const edge='#84223f';
  ctx.rotate(-.16);
  for(const s of [-1,1]) {
    ctx.beginPath();ctx.moveTo(s*2,-1);ctx.lineTo(s*15,9);
    ctx.lineTo(s*10,9);ctx.lineTo(s*9,13);ctx.lineTo(0,1);ctx.closePath();
    trapFinish('#c32949',edge,1.5);
    biomeEllipse(s*12,-4,12.5,8,trapGradient(-13,6,['#ff8b98','#ef3d62','#bc234e']),s*.43);
    ctx.strokeStyle=edge;ctx.lineWidth=1.6;ctx.stroke();
    trapLine([[s*3,-1],[s*10,-5]],'#b52448',2);
  }
  biomeEllipse(-15,-8,5,1.8,'#ffc1b8',-.46);
  biomeEllipse(0,-1,5.6,6,'#dd254b');ctx.strokeStyle=edge;ctx.lineWidth=1.5;ctx.stroke();
  biomeEllipse(-1.5,-4,2.4,1.2,'#ff968d',-.15);
}

function drawSprout() {
  ctx.lineCap='round';
  for (const [color,w] of [['#29432a',5.7],['#8fc43d',2.8]]) {
    ctx.beginPath();ctx.moveTo(0,8);ctx.quadraticCurveTo(-3,-8,6,-14);
    ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke();
  }
  for(const s of [-1,1]) {
    ctx.save();ctx.translate(s>0?2:-1,s>0?-9:-3);ctx.scale(s,1);
    ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(2,-14,14,-16,25,-14);
    ctx.bezierCurveTo(22,-4,14,7,0,0);ctx.closePath();
    trapFinish(trapGradient(-15,3,['#d7f168','#8bc93e','#499837']),'#26462c',2);
    ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(7,-7,18,-10);
    ctx.strokeStyle='#487e34';ctx.lineWidth=1.7;ctx.stroke();
    biomeEllipse(11,-11,5,1.1,'#e1fa8f',-.44);
    ctx.restore();
  }
}

function drawCherries() {
  ctx.lineCap='round';
  for(const [color,w] of [['#3a3b25',4.4],['#8aa13b',1.8]]) {
    ctx.beginPath();ctx.moveTo(-10,1);ctx.quadraticCurveTo(1,-9,4,-25);
    ctx.quadraticCurveTo(4,-11,11,-2);ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke();
  }
  ctx.beginPath();ctx.moveTo(4,-23);ctx.quadraticCurveTo(-12,-31,-22,-17);
  ctx.quadraticCurveTo(-5,-11,4,-23);ctx.closePath();
  trapFinish('#7db936','#324324',1.8);trapLine([[-14,-19],[0,-23]],'#cae760',1.5);
  for(const [x,y] of [[-10,3],[10,0]]) {
    biomeEllipse(x,y,10.7,10.3,trapGradient(y-10,y+9,['#ff7765','#ef2045','#980d35']));
    ctx.strokeStyle='#65192d';ctx.lineWidth=2;ctx.stroke();
    biomeEllipse(x-3.6,y-4.4,3.8,2.1,'#ffe9bd',-.57);
    biomeEllipse(x+.9,y-6,1,1,'#fff6dd');
  }
}

function drawBeanie() {
  const edge='#193956';
  biomeEllipse(-2,-21.5,7.3,6.4,'#e2f6ff');
  ctx.strokeStyle=edge;ctx.lineWidth=1.8;ctx.stroke();
  biomeEllipse(-4,-23,3.2,2,'#fff');
  ctx.beginPath();ctx.moveTo(-23,5);ctx.bezierCurveTo(-23,-24,20,-28,23,5);
  ctx.closePath();trapFinish(trapGradient(-19,4,['#75dafa','#228cc9','#165285']),edge,2);
  for(const s of [-1,1]) {
    ctx.beginPath();ctx.moveTo(s*7,-15);ctx.quadraticCurveTo(s*13,-11,s*14,0);
    ctx.strokeStyle='#155c8a';ctx.lineWidth=1.5;ctx.stroke();
  }
  ctx.save();ctx.translate(0,-8);ctx.lineCap='round';
  for(let i=0;i<3;i++) {
    trapLine([[0,-5.7],[0,5.7]],'#fff9e6',2.2);ctx.rotate(Math.PI/3);
  }
  ctx.restore();
  rrect(-25,0,50,12,4);trapFinish(trapGradient(0,12,['#a0eaff','#4cbbec','#358bcc']),edge,2);
  for(let x=-20;x<=20;x+=5)trapLine([[x,3],[x,10]],'#227bb5',1.5);
  trapLine([[-21,2],[20,2]],'#d8f6ff',1.4);
}

function drawPretzel() {
  // Overlap two strands of pastry at the centre, leaving three open loops.
  ctx.lineCap='round';
  const pastry=trapGradient(-20,10,['#ffd581','#e78128','#b64617']);
  ctx.beginPath();ctx.moveTo(-14,6);ctx.bezierCurveTo(1,-2,7,-21,16,-20);
  ctx.bezierCurveTo(30,-19,27,10,0,10);
  ctx.bezierCurveTo(-27,10,-30,-19,-16,-20);
  ctx.bezierCurveTo(-7,-21,-1,-2,14,6);
  ctx.strokeStyle='#71320e';ctx.lineWidth=10.6;ctx.stroke();
  ctx.strokeStyle=pastry;ctx.lineWidth=7.1;ctx.stroke();
  trapLine([[-7,-9],[-2,-4],[1,-1]],'#7f380f',1.6);
  trapLine([[0,-15],[4,-10],[7,-7]],'#7f380f',1.6);
  for(const [x,y] of [[-22,-10],[-16,-21],[-6,-11],[4,-4],[15,-21],[22,-7],[17,4],[0,10],[-17,4]]) {
    trapLine([[x-1,y],[x+1,y-1]],'#fff1ba',2.2);
  }
}

function drawTeacup() {
  const edge='#283d62', cobalt='#2859a7';
  ctx.lineCap='round';
  for(const [col,width] of [[edge,8],['#e3edf7',4]]) {
    ctx.beginPath();ctx.moveTo(13,-10);ctx.bezierCurveTo(34,-23,31,2,12,3);
    ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke();
  }
  rrect(-13,6,20,6,2);trapFinish('#c4d9eb',edge,1.8);
  ctx.beginPath();ctx.moveTo(-24,-15);ctx.bezierCurveTo(-23,15,16,15,18,-15);
  ctx.closePath();trapFinish(trapGradient(-16,7,['#c6daed','#fffdf3','#a6c8e3']),edge,2);
  biomeEllipse(-3,-15,21,5.5,'#fffcef');ctx.strokeStyle=edge;ctx.lineWidth=1.9;ctx.stroke();
  biomeEllipse(-3,-14,17,3.3,'#9b421b');biomeEllipse(-7,-15.5,9,1.1,'#ec9337');
  for(const s of [-1,1]) {
    biomeEllipse(-3+s*5,-1,3.7,1.7,cobalt,-s*.55);
    biomeEllipse(-3+s*12,-5,2,2,cobalt);
  }
  biomeEllipse(-3,-4,2.1,3.6,cobalt);
  trapLine([[-11,8],[5,8]],cobalt,1.8);
}

function drawSheriffHat() {
  const edge='#532817';
  ctx.lineCap='round';
  // Pinched crown, wine-coloured band and a curled brim.
  ctx.beginPath();ctx.moveTo(-20,1);ctx.lineTo(-15,-21);
  ctx.bezierCurveTo(-13,-31,-4,-22,0,-22);
  ctx.bezierCurveTo(6,-22,14,-30,16,-19);ctx.lineTo(20,1);ctx.closePath();
  trapFinish(trapGradient(-25,0,['#ffe0a2','#df9340','#9e4826']),edge,2.1);
  trapLine([[-12,-17],[-10,-21],[-5,-20]],'#fff0bf',2);
  ctx.beginPath();ctx.moveTo(-18,-11);ctx.quadraticCurveTo(0,-7,18,-11);
  ctx.lineTo(20,0);ctx.lineTo(-20,0);ctx.closePath();trapFinish('#a22433',edge,1.8);
  ctx.beginPath();ctx.moveTo(-31,-10);ctx.bezierCurveTo(-23,-2,-18,-3,0,-3);
  ctx.bezierCurveTo(18,-3,23,-2,31,-10);ctx.quadraticCurveTo(31,9,15,7);
  ctx.quadraticCurveTo(0,4,-15,7);ctx.quadraticCurveTo(-31,9,-31,-10);ctx.closePath();
  trapFinish(trapGradient(-5,7,['#ffce77','#dd8840','#a74e26']),edge,2.2);
  for(const s of [-1,1]) trapLine([[s*27,-3],[s*22,0],[s*13,0]],'#ffe0a1',1.8);
  ctx.beginPath();ctx.moveTo(0,-16);ctx.lineTo(3,-10);ctx.lineTo(10,-9);
  ctx.lineTo(5,-4);ctx.lineTo(6,3);ctx.lineTo(0,0);ctx.lineTo(-6,3);
  ctx.lineTo(-5,-4);ctx.lineTo(-10,-9);ctx.lineTo(-3,-10);ctx.closePath();
  trapFinish(trapGradient(-16,3,['#fff7af','#ffdc4c','#fcae13']),edge,1.7);
  biomeEllipse(0,-6,2.4,2.4,'#bc6719');biomeEllipse(-.6,-6.8,1.5,1.5,'#fffada');
}

function drawPilotHelmet() {
  const edge='#3e211f';
  ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(-26,8);ctx.bezierCurveTo(-27,-13,-18,-24,0,-24);
  ctx.bezierCurveTo(18,-24,27,-13,26,8);
  ctx.quadraticCurveTo(24,18,18,11);ctx.lineTo(15,3);ctx.quadraticCurveTo(0,-1,-15,3);
  ctx.lineTo(-18,11);ctx.quadraticCurveTo(-24,18,-26,8);ctx.closePath();
  trapFinish(trapGradient(-24,11,['#ce8050','#874025','#582821']),edge,2.2);
  trapLine([[-13,-18],[-8,-20],[-4,-20]],'#f5b272',1.8);
  trapLine([[0,-22],[0,-14]],'#6c3325',2);
  rrect(-26,-12,52,10,3);trapFinish('#603129',edge,1.8);
  trapLine([[-24,-9],[24,-9]],'#e3aa5e',2.4);
  for(const s of [-1,1]) {
    biomeEllipse(s*24,4,4.2,6,'#ac5231');ctx.strokeStyle=edge;ctx.lineWidth=1.8;ctx.stroke();
    biomeEllipse(s*24,4,1.9,2.5,'#e7a24f');
    const x=s*10.4;
    biomeEllipse(x,-7,10,10.6,trapGradient(-17,4,['#fff098','#e8a73c','#9e4f23']));
    ctx.strokeStyle=edge;ctx.lineWidth=1.9;ctx.stroke();
    biomeEllipse(x,-7,7.2,7.8,trapGradient(-14,1,['#18639f','#1ab5db','#b0f3f8']));
    ctx.strokeStyle='#4b392e';ctx.lineWidth=1.5;ctx.stroke();
    biomeEllipse(x-2,-10,3.8,1.6,'#e6ffff',-.65);
    biomeEllipse(x+2.7,-11.5,1,1,'#e6ffff');
  }
  rrect(-3.2,-9.6,6.4,5.5,2);trapFinish('#ffc54e',edge,1.4);
}

function drawDragonHood() {
  const edge='#174133';
  ctx.lineCap='round';
  // Soft outward horns and a single orange crest break up the round silhouette.
  for(const s of [-1,1]) {
    ctx.save();ctx.scale(s,1);
    ctx.beginPath();ctx.moveTo(10,-16);ctx.quadraticCurveTo(19,-18,21,-28);
    ctx.quadraticCurveTo(27,-16,19,-9);ctx.closePath();
    trapFinish(trapGradient(-28,-11,['#fffce0','#ffdfa0','#d68537']),'#6b4724',1.8);
    ctx.beginPath();ctx.moveTo(19,-9);ctx.quadraticCurveTo(23,-15,31,-13);
    ctx.quadraticCurveTo(30,-3,22,-2);ctx.closePath();trapFinish('#7ed75f',edge,1.8);
    trapLine([[23,-7],[27,-10]],'#28896a',1.6);ctx.restore();
  }
  ctx.beginPath();ctx.moveTo(-7,-17);ctx.quadraticCurveTo(-5,-27,3,-29);
  ctx.quadraticCurveTo(2,-23,8,-17);ctx.closePath();trapFinish('#ff953c','#843c23',1.8);
  ctx.beginPath();ctx.moveTo(-26,9);ctx.bezierCurveTo(-26,-12,-15,-21,0,-21);
  ctx.bezierCurveTo(15,-21,26,-12,26,9);
  ctx.quadraticCurveTo(23,16,19,10);ctx.quadraticCurveTo(16,2,9,2);
  ctx.lineTo(-9,2);ctx.quadraticCurveTo(-16,2,-19,10);
  ctx.quadraticCurveTo(-23,16,-26,9);ctx.closePath();
  trapFinish(trapGradient(-21,11,['#b1eb69','#49bc73','#12816a']),edge,2);
  for(const s of [-1,1]) {
    ctx.save();ctx.scale(s,1);
    ctx.beginPath();ctx.moveTo(9,1);ctx.quadraticCurveTo(12,13,16,2);
    ctx.closePath();trapFinish('#fffbe5',edge,1.6);
    ctx.beginPath();ctx.moveTo(8,-9);ctx.quadraticCurveTo(11,-15,15,-9);
    ctx.strokeStyle=edge;ctx.lineWidth=2.3;ctx.stroke();
    biomeEllipse(18,-5,2.7,1.6,'#ffb068');
    ctx.restore();
  }
  ctx.beginPath();ctx.moveTo(-16,2);ctx.quadraticCurveTo(-16,-7,-6,-6);
  ctx.quadraticCurveTo(0,-4,6,-6);ctx.quadraticCurveTo(16,-7,16,2);
  ctx.quadraticCurveTo(0,6,-16,2);ctx.closePath();trapFinish('#caeb7c',edge,1.7);
  for(const s of [-1,1]) biomeEllipse(s*5,-1,1.6,2.1,edge,-s*.35);
  biomeEllipse(-6,-17,4,1.3,'#ecffad',-.28);
}

// Outward-facing points leave room for the bridge and for whiskers below.
function drawStarSpecs() {
  const edge='#652747';
  ctx.lineCap='round';
  for(const [color,w] of [[edge,4.7],['#ffcd49',2]]) {
    trapLine([[-30,-6],[-24,-2.5]],color,w);
    trapLine([[30,-6],[24,-2.5]],color,w);
    ctx.beginPath();ctx.moveTo(-2,-2);ctx.quadraticCurveTo(0,-4,2,-2);
    ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke();
  }
  for(const side of [-1,1]) {
    ctx.save();ctx.scale(side,1);ctx.translate(13,0);
    // The lenses really are open: never paint over an eye, blink or pupil.
    ctx.beginPath();ctx.moveTo(1,-15);ctx.lineTo(6,-8.4);
    ctx.lineTo(15.7,-6.5);ctx.lineTo(10.3,1.4);
    ctx.lineTo(11.5,11.3);ctx.lineTo(1,9.7);
    ctx.lineTo(-7.3,11.2);ctx.lineTo(-9.8,3.8);
    ctx.lineTo(-11.6,-5);ctx.lineTo(-6,-8.8);ctx.closePath();
    ctx.moveTo(8.85,0);ctx.arc(0,0,8.85,0,Math.PI*2,true);
    trapFinish(trapGradient(-15,11,['#fff497','#ffc831','#ff8b38']),edge,1.5);
    trapLine([[-3,-9.6],[1.8,-13.1],[4,-9.7]],'#fff9cd',1.8);
    biomeEllipse(9.7,-5.5,1.8,1.8,'#e44764');
    trapLine([[8.8,5.1],[10,8.2],[6.7,7.8]],'#ffe474',1.25);
    ctx.restore();
  }
}

function drawRoyalWhiskers() {
  ctx.lineCap='round';
  for(const side of [-1,1]) {
    ctx.save();ctx.scale(side,1);
    ctx.beginPath();ctx.moveTo(-.5,-1);
    ctx.bezierCurveTo(5,-9,16,6.6,24,-.3);
    ctx.bezierCurveTo(27,-3,24,-7,22,-4);
    ctx.quadraticCurveTo(21,-2.5,23,-2.4);
    ctx.bezierCurveTo(18,.3,17,-8,24,-8.7);
    ctx.bezierCurveTo(32,-9.6,34,2,26,6);
    ctx.bezierCurveTo(16,11,9,1,1,2.4);
    ctx.quadraticCurveTo(-1,2.6,-.5,-1);ctx.closePath();
    trapFinish(trapGradient(-8,7,['#644674','#32223f','#181022']),'#ffd591',1.4);
    ctx.beginPath();ctx.moveTo(4,-2);ctx.quadraticCurveTo(9,-1.7,15,2);
    ctx.strokeStyle='#a280a3';ctx.lineWidth=1.6;ctx.stroke();
    trapLine([[23,-6.8],[26,-7],[28,-5]],'#d59bb1',1.65);
    ctx.restore();
  }
}

function drawBerryCrown() {
  const edge='#633020';
  ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(-22,5);ctx.lineTo(-27,-15);
  ctx.lineTo(-10,-8);ctx.lineTo(0,-24);ctx.lineTo(10,-8);
  ctx.lineTo(27,-15);ctx.lineTo(22,5);ctx.closePath();
  trapFinish(trapGradient(-23,4,['#fff1a0','#eca32a','#b45124']),edge,2);
  for(const side of [-1,1]) {
    ctx.save();ctx.scale(side,1);
    ctx.beginPath();ctx.moveTo(5,-5);ctx.quadraticCurveTo(5,-23,18,-25);
    ctx.quadraticCurveTo(21,-10,5,-5);ctx.closePath();
    trapFinish(trapGradient(-25,-5,['#c7e866','#5ba448','#31805a']),'#234c34',1.7);
    trapLine([[9,-10],[15,-20]],'#d8f182',1.4);
    ctx.beginPath();ctx.moveTo(15,-2);ctx.quadraticCurveTo(17,-15,31,-12);
    ctx.quadraticCurveTo(29,-2,15,-2);ctx.closePath();trapFinish('#82bd4c','#234c34',1.6);
    biomeEllipse(15,-6,6.5,6.6,trapGradient(-13,1,['#ae88ec','#7048a2','#422758']));
    ctx.strokeStyle='#3e2148';ctx.lineWidth=1.6;ctx.stroke();
    biomeEllipse(13,-9,2.1,1.35,'#f2e7fe',-.4);
    ctx.restore();
  }
  // A strawberry takes the place of the central jewel.
  ctx.beginPath();ctx.moveTo(0,1);ctx.bezierCurveTo(-18,-11,-10,-24,0,-20);
  ctx.bezierCurveTo(10,-24,18,-11,0,1);ctx.closePath();
  trapFinish(trapGradient(-21,1,['#ff8b74','#f42b50','#a30f37']),'#751737',2);
  for(const [x,y] of [[-5,-11],[0,-13],[5,-11],[-2,-6],[2,-6]])
    biomeEllipse(x,y,.9,1.4,'#ffe29a');
  ctx.beginPath();ctx.moveTo(-9,-23);ctx.lineTo(-3,-23);ctx.lineTo(0,-29);
  ctx.lineTo(3,-23);ctx.lineTo(9,-23);ctx.lineTo(5,-17);
  ctx.lineTo(0,-19);ctx.lineTo(-5,-17);ctx.closePath();trapFinish('#92ca47','#245330',1.6);
  rrect(-23,-1,46,9,4);trapFinish(trapGradient(-1,8,['#fff3a1','#f5bd32','#e77e2c']),edge,2);
  trapLine([[-18,2.3],[17,2.3]],'#fff4b6',1.5);
  for(const x of [-14,0,14]) biomeEllipse(x,3.8,2.2,2.2,'#b53c23');
}

function drawPancakeHat() {
  const edge='#6b311d';
  ctx.lineCap='round';
  // The stack leans slightly the other way on each layer.
  for(const [x,y,w] of [[0,0,25],[-1.6,-7,24],[1.3,-14,23]]) {
    ctx.beginPath();ctx.ellipse(x,y,w,7.8,0,0,2*Math.PI);
    trapFinish(trapGradient(y-5,y+7,['#e28736','#ffdfa0','#d98934']),edge,1.8);
    ctx.beginPath();ctx.ellipse(x,y-2.8,w,5.6,0,0,2*Math.PI);
    trapFinish('#ffb438','#ad5424',1.2);
    biomeEllipse(x-4,y-4.1,w*.62,2.8,'#ffce60');
  }
  // Two syrup drips and a square pat of butter, kept below the jump markers.
  ctx.beginPath();ctx.moveTo(-18,-16);
  ctx.bezierCurveTo(-13,-22,13,-21,18,-16);
  ctx.bezierCurveTo(21,-13,15,-14,15,-9);
  ctx.bezierCurveTo(15,-3,10,-3,10,-9);
  ctx.bezierCurveTo(10,-14,3,-10,-2,-12);
  ctx.bezierCurveTo(-8,-14,-5,1,-10,1);
  ctx.bezierCurveTo(-16,1,-10,-13,-15,-13);
  ctx.quadraticCurveTo(-19,-13,-18,-16);ctx.closePath();
  trapFinish(trapGradient(-19,0,['#f49223','#c15016','#ad360d']),'#90330f',1.4);
  trapLine([[-11,-10],[-11,-5]],'#ffd477',1.4);
  ctx.beginPath();ctx.moveTo(-8,-19);ctx.lineTo(-8,-23);ctx.lineTo(3,-26);
  ctx.lineTo(10,-22);ctx.lineTo(10,-18);ctx.lineTo(-1,-15);ctx.closePath();
  trapFinish('#ffd63d',edge,1.6);
  ctx.beginPath();ctx.moveTo(-7,-23);ctx.lineTo(3,-25);ctx.lineTo(9,-22);
  ctx.lineTo(-1,-19);ctx.closePath();ctx.fillStyle='#fff6ab';ctx.fill();
}

function drawWornSkin(id,x,y,r) {
  const style=skinStyle(id), rd=r*TEFA_FIT;
  // Match tefaFace: eye centres at ±0.30rd and −0.07rd, smile at +0.31rd.
  if(style==='glasses' || style==='shades') drawSkin(id,x,y-.07*rd,.025*rd);
  else if(style==='starSpecs') drawSkin(id,x,y-.07*rd,.30*rd/13);
  else if(style==='royalWhiskers') {
    ctx.save();ctx.translate(x,y+.195*rd);ctx.scale(.022*rd,.014*rd);
    drawSkin(id,0,0,1);ctx.restore();
  }
  else if(style==='berryCrown' || style==='pancakeHat') drawSkin(id,x,y-.74*rd,.0195*rd);
  else if(style==='mustache') drawSkin(id,x,y+.205*rd,.019*rd);
  else if(style==='bow') drawSkin(id,x+.29*rd,y-.77*rd,.022*rd);
  else if(style==='sprout') drawSkin(id,x,y-.88*rd,.019*rd);
  else if(style==='cherry') drawSkin(id,x+.13*rd,y-.81*rd,.021*rd);
  else if(style==='beanie') {
    ctx.save();ctx.translate(x,y-.80*rd);ctx.scale(1.2,1);
    drawSkin(id,0,0,.020*rd);ctx.restore();
  }
  else if(style==='pretzel') drawSkin(id,x,y-.83*rd,.021*rd);
  else if(style==='teacup') drawSkin(id,x+.06*rd,y-.895*rd,.022*rd);
  else if(style==='cowboy' || style==='pilot' || style==='dragon') {
    // The full-size headgear follows the curve of Tefa's temples. Keep the
    // cheek flaps outside the eyes and the crest below the jump markers.
    const [rise,sx,sy]=style==='cowboy' ? [.715,.027,.0215] :
      style==='pilot' ? [.64,.029,.026] : [.58,.0295,.0225];
    ctx.save();ctx.translate(x,y-rise*rd);
    ctx.scale(sx*rd,sy*rd);
    drawSkin(id,0,0,1);ctx.restore();
  }
  else drawSkin(id,x,y-.81*r,r*.021);
}

// A little prize tag stays on the starting plate while the player studies the exam.
function drawExamTag(x,y,n) {
  ctx.save();ctx.translate(x,y);
  for(const dx of [-31,31]) trapLine([[dx,15],[dx,29]],'#805f43',2.8);
  rrect(-45,26,90,36,6);trapFinish('#e9d5ab','#634c38',2.3);
  for(const dx of [-31,31]) biomeEllipse(dx,30,1.9,1.9,'#715b44');
  ctx.fillStyle='#704d26';ctx.font='900 21px system-ui';ctx.textAlign='center';ctx.fillText('S',-23,52);
  trapLine([[-10,44],[2,44],[-2,40]],'#826b49',1.8);trapLine([[2,44],[-2,48]],'#826b49',1.8);
  drawSkin(examSkin(n),23,47,.45);ctx.restore();
}
