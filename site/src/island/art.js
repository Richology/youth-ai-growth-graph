export const compass = `<svg class="rose" viewBox="-110 -110 220 220" aria-hidden="true" stroke="currentColor" fill="none">
<circle r="70" stroke-width="2"/><circle r="66"/><circle r="58" stroke-width="6" stroke-dasharray="1 4.06"/>
${Array.from({ length: 8 }, (_, i) => `<g transform="rotate(${45 * i}) scale(${i % 2 ? 0.65 : 1})"><path d="M0 0L-15 -15 0 -93 15 -15Z"/><path d="M0 0V-93L15 -15Z" fill="currentColor"/></g>`).join("")}
<circle r="10" fill="#f4dcaf"/><circle r="5" fill="currentColor"/></svg>`;
export const mark = `<svg viewBox="0 0 550 270" class="mark" role="img" aria-label="It's Not School">
<defs><filter id="rough" x="-10%" y="-15%" width="120%" height="135%"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="3" result="noise"/><feDisplacementMap in="SourceGraphic" in2="noise" scale="4"/></filter></defs>
<path d="M16 129C-30 12 206 -12 272 39S415 224 254 251Q135 271 156 217T407 135T516 50" fill="none" stroke="#bc5036" stroke-width="4" stroke-linecap="round" stroke-dasharray="9 14" class="trail"/>
<g filter="url(#rough)" font-family="Georgia, Times New Roman, serif" font-weight="bold" fill="#442c27" letter-spacing="-6">
<text x="23" y="126" font-size="126" textLength="500" lengthAdjust="spacingAndGlyphs" transform="rotate(-3 240 125)">IT’S <tspan fill="#c64d2b">NOT</tspan></text>
<text x="3" y="230" font-size="128" textLength="538" lengthAdjust="spacingAndGlyphs" transform="rotate(-2 270 222)">SCHOOL</text></g>
<g transform="translate(317 181) rotate(18)" stroke="#352320" stroke-width="1.7" stroke-linejoin="round"><circle r="32" fill="#f5d99c"/><circle r="27" fill="#faeac7"/>
${[0, 90, 180, 270].map((a) => `<g transform="rotate(${a})"><path d="M0 -54L8 -8 0 0 -8 -8Z" fill="#f6ce72"/><path d="M0 -54V0L-8 -8Z" fill="#943726"/></g>`).join("")}<circle r="5" fill="#ffdc81"/></g>
</svg>`;
export const arrow =
  '<svg viewBox="0 0 28 20" width="25" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 11Q12 9 25 10M16 2L25 10 17 18"/></svg>';
export const mail =
  '<svg viewBox="0 0 24 20" width="21" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="1" y="2" width="22" height="16" rx="3"/><path d="M2 4L12 11 22 4"/></svg>';
