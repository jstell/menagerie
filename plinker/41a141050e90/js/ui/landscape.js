// A fixed seed keeps the shoreline, trees and stars stable across edits.
import { makeRng } from '../audio/voices/primitives.js';
const rand = makeRng(48);
const repeat = (n, fn) => Array.from({length:n}, (_, i) => fn(i)).join('');
const stars = repeat(170, () => {
  const x = rand()*1200, y = rand()*400;
  return `<circle cx="${x}" cy="${y}" r="${rand()*1.6}" opacity="${rand()}" fill="#fffae0"/>`;
});
function forest(color, base, height, count) {
  return `<g fill="${color}">${repeat(count, i => {
    const x = i*1200/count + rand()*13;
    const distance = Math.abs(x-600)/600;
    const y = base - distance**1.7 * height + Math.sin(x/42)*6;
    const h = (0.25 + rand()) * (24 + distance**2 * height);
    return `<rect x="${x-12}" y="${y}" width="${1200/count+26}" height="440"/>
      <use href="#pine" transform="translate(${x} ${y+4}) scale(${h/135} ${h/100})"/>`;
  })}</g>`;
}
export const woods = `
<defs>
  <linearGradient id="sky" x2="0" y2="1">
    <stop stop-color="#474183"/><stop offset=".27" stop-color="#b575ad"/>
    <stop offset=".48" stop-color="#ff9a86"/><stop offset=".66" stop-color="#ffdc95"/>
  </linearGradient>
  <radialGradient id="halo"><stop stop-color="#ffe1a0"/><stop offset="1" stop-color="#ff9870" stop-opacity="0"/></radialGradient>
  <linearGradient id="lake" x2="0" y2="1"><stop stop-color="#ffb488"/><stop offset=".55" stop-color="#9768a3"/><stop offset="1" stop-color="#343869"/></linearGradient>
  <path id="pine" d="M-3 2v-13l-23 5 12-17-7 1 13-20-10 4 12-22-7 2 9-19-5 3 9-30 9 30-5-3 10 20-8-3 13 23-10-5 14 22-10-4L27-6 3-11V2Z"/>
</defs>
<rect width="1200" height="440" fill="url(#sky)"/>
${stars}
<ellipse cx="600" cy="185" rx="300" ry="270" fill="url(#halo)"/>
<ellipse cx="600" cy="184" rx="53" ry="76" fill="#fff5bc"/>
<g fill="#ffd6ae" opacity=".49">
<path d="M240 112q95-9 119-26t76 0l104 8-117 5-35 10zM630 148l77-8 45-20 84 10 80 15zM423 164l66-8 100 8z"/>
</g>
<path fill="#c17593" d="M0 240 220 124 351 195 469 120 524 187 548 174 639 262 738 159 791 188 985 78 1200 230V300H0Z"/>
<path fill="#885b91" d="M0 240 214 158 266 178 341 127 414 201 475 181 540 239 624 275 697 210 732 222 856 103 1000 229 1200 130V300H0Z"/>
<path fill="#604a84" d="M0 105Q194 140 311 234L400 213 625 290 798 208 910 162 1200 167V310H0Z"/>
${forest('#493e73',281,125,210)}
${forest('#302e59',296,105,135)}
<path fill="url(#lake)" d="M0 290H1200V440H0Z"/>
${repeat(110, () => {
  const y = rand()*138, x = 600 + (rand()-.5)*(100+y*1.35);
  return `<rect x="${x-18}" y="${y+290}" width="${rand()*45}" height="${1+rand()*3}" rx="2" fill="#ffdf9a" opacity="${rand()*.9}"/>`;
})}
<path fill="#25274d" d="M0 0 245 250 491 303 201 302 485 341 0 423ZM1200 0 913 263 705 311 936 306 800 360 1200 380Z"/>
<g fill="#1b2040">
${repeat(62,i => {
  const x = i<31 ? rand()*390 : 1200-rand()*390;
  const h = 35 + (Math.abs(600-x)-190)*rand()*1.18;
  return `<use href="#pine" transform="translate(${x} 294) scale(${h/154} ${h/100})"/>`;
})}
<path d="M0 274 212 286 381 334 526 357 422 373 582 432 774 375 1030 296 1200 278V440H0Z"/>
</g>
<g fill="#10172f">
<path d="M0 0H53L41 114 165 28 101 103 204 79 78 131 40 171 48 349 0 405ZM1200 0H1154L1148 74 1000 0 1070 68 926 53 1087 94 1141 139 1120 346 1200 399Z"/>
<path d="M0 259Q137 323 227 326T544 440H0ZM1200 267Q1097 339 1001 337T697 440H1200Z"/>
${repeat(300, () => {
  const x = rand()*1200, y = 458 - Math.abs(x-600)**1.45*.016;
  return `<path d="M${x} ${y}q0 -21 ${rand()*30-15} -${rand()*44+12}l6 54z"/>`;
})}
</g>
${repeat(34, () => `<circle cx="${rand()*1200}" cy="${280+rand()*155}" r="${rand()*2.4}" fill="#ffdf84"/>`)}
`;

export const space = `<defs>
<radialGradient id="nebula"><stop stop-color="#8549a1"/><stop offset="1" stop-color="#181639"/></radialGradient>
<linearGradient id="planet" x2=".25" y2="1"><stop stop-color="#99ecff"/><stop offset=".13" stop-color="#507bd6"/><stop offset=".55" stop-color="#272056"/></linearGradient></defs>
<rect width="1200" height="440" fill="url(#nebula)"/>${stars}
<ellipse cx="600" cy="679" rx="810" ry="410" fill="url(#planet)" stroke="#e6ffff" stroke-width="4"/>
<g transform="translate(600 125) rotate(-18)"><ellipse rx="75" ry="85" fill="#ff966e"/>
<path d="M-70-30Q0-4 74-22L75-2Q0 18-75-12M-72 13Q0 33 72 17L63 40Q0 55-65 38" fill="#ffc48a"/>
<path d="M-75-25C-355 12 355 75 75-25" fill="none" stroke="#fdd6ad" stroke-width="11"/></g>`;
