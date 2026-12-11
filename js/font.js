'use strict';
// Kleine 3x5-Pixelschrift. Jede Zeile ist ein 3-Bit-Wert (4 = links, 2 = Mitte, 1 = rechts).
const FONT = {
  'A':[2,5,7,5,5],'B':[6,5,6,5,6],'C':[3,4,4,4,3],'D':[6,5,5,5,6],'E':[7,4,6,4,7],
  'F':[7,4,6,4,4],'G':[3,4,5,5,3],'H':[5,5,7,5,5],'I':[7,2,2,2,7],'J':[1,1,1,5,2],
  'K':[5,5,6,5,5],'L':[4,4,4,4,7],'M':[5,7,7,5,5],'N':[6,5,5,5,5],'O':[2,5,5,5,2],
  'P':[6,5,6,4,4],'Q':[2,5,5,6,3],'R':[6,5,6,5,5],'S':[3,4,2,1,6],'T':[7,2,2,2,2],
  'U':[5,5,5,5,7],'V':[5,5,5,5,2],'W':[5,5,7,7,5],'X':[5,5,2,5,5],'Y':[5,5,2,2,2],
  'Z':[7,1,2,4,7],'Ä':[5,0,2,7,5],'Ö':[5,0,7,5,7],'Ü':[5,0,5,5,7],
  '0':[7,5,5,5,7],'1':[2,6,2,2,7],'2':[6,1,2,4,7],'3':[6,1,2,1,6],'4':[5,5,7,1,1],
  '5':[7,4,6,1,6],'6':[3,4,7,5,7],'7':[7,1,2,2,2],'8':[7,5,7,5,7],'9':[7,5,7,1,6],
  ' ':[0,0,0,0,0],'.':[0,0,0,0,2],',':[0,0,0,2,4],'!':[2,2,2,0,2],'?':[6,1,2,0,2],
  ':':[0,2,0,2,0],'-':[0,0,7,0,0],'*':[0,5,2,5,0],'/':[1,1,2,4,4],'(':[1,2,2,2,1],
  ')':[4,2,2,2,4],'+':[0,2,7,2,0],"'":[2,2,0,0,0],'<':[1,2,4,2,1],'>':[4,2,1,2,4],
  '=':[0,7,0,7,0],'#':[5,7,5,7,5],'&':[2,5,2,5,3]
};

function textWidth(str, s = 1) {
  return str.length ? (str.length * 4 - 1) * s : 0;
}

function drawText(g, str, x, y, color = '#fff', s = 1, shadow = '#000') {
  str = String(str).toUpperCase().replace(/ß/g, 'SS');
  x = Math.round(x); y = Math.round(y);
  const pass = (ox, oy, col) => {
    g.fillStyle = col;
    let cx = x + ox;
    for (const ch of str) {
      const gl = FONT[ch] || FONT['?'];
      for (let r = 0; r < 5; r++) {
        const bits = gl[r];
        if (bits & 4) g.fillRect(cx, y + oy + r * s, s, s);
        if (bits & 2) g.fillRect(cx + s, y + oy + r * s, s, s);
        if (bits & 1) g.fillRect(cx + 2 * s, y + oy + r * s, s, s);
      }
      cx += 4 * s;
    }
  };
  const so = Math.max(1, Math.floor(s / 2));
  if (shadow) pass(so, so, shadow);
  pass(0, 0, color);
}

function drawTextC(g, str, cx, y, color, s = 1, shadow = '#000') {
  drawText(g, str, cx - textWidth(String(str), s) / 2, y, color, s, shadow);
}
