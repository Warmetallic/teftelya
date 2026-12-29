'use strict';
// Each silhouette fits a 48 × 40 box around its centre, including the outline.
function drawUpgradeIcon(id,x,y,scale=1) {
  ctx.save();
  ctx.translate(x,y);ctx.scale(scale,scale);
  ctx.lineJoin='round';ctx.lineCap='round';
  switch(id) {
    case 'meat': {
      ctx.beginPath();ctx.moveTo(0,16);
      ctx.bezierCurveTo(-3,14,-19,4,-19,-6);
      ctx.bezierCurveTo(-19,-16,-7,-21,0,-11);
      ctx.bezierCurveTo(7,-21,19,-16,19,-6);
      ctx.bezierCurveTo(19,4,3,14,0,16);ctx.closePath();
      trapFinish(trapGradient(-15,14,['#ff8272','#f43445','#bd1643']),'#771e32',2.6);
      biomeEllipse(-10,-9,4.6,2.4,'#ffe9c9',-.54);
      biomeEllipse(-14,-4,1.3,1.3,'#fff6df');
      break;
    }
    case 'crust': {
      const rim='#2d303d';
      trapLine([[3,-2],[18,-14]],rim,9);
      trapLine([[9,-7],[18,-14]],'#bb5e31',4.6);
      trapLine([[10,-8],[17,-14]],'#ffba6f',1.8);
      biomeEllipse(-6,4,15.8,12.7,'#46546a',-.24);
      ctx.strokeStyle=rim;ctx.lineWidth=2.5;ctx.stroke();
      biomeEllipse(-6,1,15.5,11.3,trapGradient(-12,10,['#172437','#454453','#c05b35']),-.24);
      ctx.strokeStyle='#828e9b';ctx.lineWidth=2.4;ctx.stroke();
      ctx.strokeStyle=rim;ctx.lineWidth=1.5;ctx.stroke();
      ctx.beginPath();ctx.ellipse(-6,0,11,7,-.24,.15,2.9);
      ctx.strokeStyle='#ffae48';ctx.lineWidth=2.6;ctx.stroke();
      biomeEllipse(-9,-4,4,1.6,'#8997a4',-.37);
      break;
    }
    case 'appetite': {
      // Cross a silver fork with a honey-coloured spoon.
      ctx.translate(0,1.5);ctx.rotate(-.74);
      trapLine([[0,-8],[0,19]],'#62371f',6.6);
      trapLine([[0,-7],[0,19]],'#e9a23c',3);
      biomeEllipse(0,-12,6.8,9.3,trapGradient(-20,-4,['#ffed97','#eca33a']));
      ctx.strokeStyle='#6b3b20';ctx.lineWidth=2.2;ctx.stroke();
      biomeEllipse(-2,-15,1.5,3.8,'#fff8dd',.24);
      ctx.rotate(1.48);
      for(const [color,w] of [['#263443',6.8],['#c4dbe6',3]]) {
        trapLine([[0,-8],[0,19]],color,w);
        trapLine([[-6,-19],[-6,-11],[0,-7],[6,-11],[6,-19]],color,w-1.6);
        trapLine([[0,-19],[0,-9]],color,w-1.6);
      }
      break;
    }
    case 'spice': {
      ctx.beginPath();ctx.moveTo(-20,11);
      ctx.bezierCurveTo(-4,12,-5,-11,6,-11);
      ctx.bezierCurveTo(17,-12,20,-2,13,5);
      ctx.bezierCurveTo(4,16,-14,18,-20,11);ctx.closePath();
      trapFinish(trapGradient(-9,16,['#ff7844','#f03622','#c71a30']),'#81241a',2.4);
      ctx.beginPath();ctx.moveTo(-3,6);ctx.quadraticCurveTo(3,3,5,-4);
      ctx.strokeStyle='#ffe0a2';ctx.lineWidth=2.6;ctx.stroke();
      trapLine([[11,-9],[15,-15],[19,-16]],'#29472b',6);
      trapLine([[11,-9],[15,-15],[19,-16]],'#93c13b',2.5);
      ctx.beginPath();ctx.moveTo(2,-11);ctx.quadraticCurveTo(15,-17,17,-2);
      ctx.lineTo(12,-5);ctx.lineTo(9,-3);ctx.lineTo(8,-8);ctx.closePath();
      trapFinish('#72ac35','#29472b',1.9);
      break;
    }
    case 'nerve': {
      ctx.beginPath();ctx.moveTo(0,-17);ctx.lineTo(15,-17);ctx.lineTo(4,-3);
      ctx.lineTo(15,-3);ctx.lineTo(-8,18);ctx.lineTo(-3,4);ctx.lineTo(-15,4);
      ctx.closePath();trapFinish(trapGradient(-16,15,['#fff588','#ffc522','#ff8c17']),'#724011',2.6);
      trapLine([[-9,0],[1,-14],[8,-14]],'#fff9cd',2.1);
      break;
    }
    case 'grit': {
      ctx.beginPath();ctx.moveTo(0,-17);ctx.lineTo(16,-11);
      ctx.quadraticCurveTo(17,9,0,18);ctx.quadraticCurveTo(-17,9,-16,-11);ctx.closePath();
      trapFinish(trapGradient(-16,17,['#fff2bb','#eeb557','#c98835']),'#543722',2.4);
      ctx.beginPath();ctx.moveTo(0,-12);ctx.lineTo(11.5,-8);
      ctx.quadraticCurveTo(11,6,0,12.5);ctx.quadraticCurveTo(-11,6,-11.5,-8);ctx.closePath();
      trapFinish('#136f70','#604329',1.6);
      ctx.beginPath();ctx.moveTo(0,-11);ctx.lineTo(-10.5,-7.5);ctx.quadraticCurveTo(-10,6,0,11.5);
      ctx.closePath();ctx.fillStyle='#41c6b0';ctx.fill();
      biomeShape('#fff5b4',[[0,-7],[4,-1],[0,6],[-4,-1]]);
      break;
    }
    case 'repel': {
      const ink='#2b2a34';
      ctx.rotate(.55);
      for(const s of [-1,1]) {
        biomeEllipse(s*8,1,4.6,8,'#bce3f2',s*.63);
        ctx.strokeStyle=ink;ctx.lineWidth=1.8;ctx.stroke();
      }
      biomeEllipse(0,4,5.3,8.5,ink);
      biomeEllipse(0,-5,6.4,5.3,ink);
      for(const s of [-1,1]) biomeEllipse(s*3,-6,2,2,'#ee9454');
      ctx.rotate(-.55);
      ctx.beginPath();ctx.arc(0,0,16.5,0,Math.PI*2);ctx.moveTo(-11.5,-11.5);ctx.lineTo(11.5,11.5);
      ctx.strokeStyle='#9d2529';ctx.lineWidth=6.2;ctx.stroke();
      ctx.strokeStyle='#f7473c';ctx.lineWidth=3.5;ctx.stroke();
      break;
    }
    case 'charge': {
      for (const [dy,fill] of [[15,'#2d8adb'],[-1,'#56dcff']]) {
        ctx.beginPath();ctx.moveTo(-16,dy);ctx.lineTo(-16,dy-9);ctx.lineTo(0,dy-17);
        ctx.lineTo(16,dy-9);ctx.lineTo(16,dy);ctx.lineTo(0,dy-8);ctx.closePath();
        trapFinish(fill,'#1b436b',2.6);
        trapLine([[-12,dy-8],[0,dy-14],[12,dy-8]],'#bef3ff',1.7);
      }
      break;
    }
    case 'fury': {
      ctx.beginPath();ctx.moveTo(-3,-18);ctx.quadraticCurveTo(8,-14,9,-3);
      ctx.lineTo(13,-8);ctx.bezierCurveTo(22,4,14,17,1,18);
      ctx.bezierCurveTo(-16,18,-21,2,-11,-10);ctx.lineTo(-9,-2);
      ctx.quadraticCurveTo(-2,-7,-3,-18);ctx.closePath();
      trapFinish(trapGradient(-17,16,['#ffb833','#ff6023','#d6331c']),'#812910',2.4);
      ctx.beginPath();ctx.moveTo(1,-6);ctx.bezierCurveTo(1,1,-7,2,-7,9);
      ctx.bezierCurveTo(-6,19,10,17,9,7);ctx.lineTo(6,9);ctx.quadraticCurveTo(6,0,1,-6);
      ctx.fillStyle='#ffe662';ctx.fill();
      biomeEllipse(0,11,2.6,4,'#fff6bb',.25);
      break;
    }
  }
  ctx.restore();
}
