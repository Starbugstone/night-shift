// The same sleepy supervisor as the "Hired" film, drawn for a 53–78 CSS px badge.
// Keep the silhouette and low glasses registered as the eyes and mouth change.
import { writeFileSync } from 'node:fs';

const ink = '#1b1231';
function eye(x, y, tilt, blink, angry, look) {
  return `<g transform="translate(${x} ${y}) rotate(${tilt})">
    <ellipse cy="3" rx="26" ry="25" fill="#753e74" opacity=".42"/>
    <ellipse rx="25" ry="24" fill="url(#lid)" stroke="${ink}" stroke-width="2.8"/>
    ${blink ? '<path d="M-23 5Q-4 14 23 5" fill="none" stroke="#291739" stroke-width="3"/>' :
      `<path d="M-24 -4Q-4 ${angry ? 5 : -8} 24 1A24 23 0 0 1-24 -4" fill="url(#cream)"/>
      <ellipse cx="${look}" cy="5" rx="6.8" ry="8.5" fill="${ink}"/>
      <circle cx="${look-2}" cy="2" r="1.8" fill="#fffdf4"/>
      <path d="M-24 -4Q-4 ${angry ? 5 : -8} 24 1" fill="none" stroke="${ink}" stroke-width="3.3"/>`}
    <path d="M-18 -14Q-9 -24 6 -20" stroke="#fdd3cf" stroke-width="2.3" opacity=".5" fill="none"/>
  </g>`;
}

function portrait(mood) {
  const pleased = mood === 'pleased', angry = mood === 'furious', blink = mood === 'blink', speaking = mood === 'speaking';
  // The speaking frame toggles several times per second. Only the mouth moves.
  const brow = angry ? 'M55 44Q70 58 93 62M115 62Q132 59 153 43' :
    pleased ? 'M53 51Q68 35 88 46M117 44Q136 40 154 54' : 'M53 50Q69 36 90 48M116 49Q133 44 153 55';
  const mouth = angry ? 'M86 147Q104 135 126 146' : pleased ? 'M89 142Q108 153 131 136M127 134L132 139' : 'M89 145Q107 141 126 144';
  const look = pleased ? -8 : 5;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
  <defs>
    <radialGradient id="skin" cx=".59" cy=".35" r=".65">
      <stop stop-color="#dda0c8"/><stop offset=".58" stop-color="#b677ac"/><stop offset=".88" stop-color="#845486"/><stop offset="1" stop-color="#5a416f"/>
    </radialGradient>
    <linearGradient id="lid" x2="0" y2="1"><stop stop-color="#95528f"/><stop offset="1" stop-color="#d99abc"/></linearGradient>
    <linearGradient id="cream" x2="0" y2="1"><stop stop-color="#eac8b8"/><stop offset=".6" stop-color="#fff1d9"/></linearGradient>
    <linearGradient id="lens" x2=".35" y2="1"><stop stop-color="#352344"/><stop offset="1" stop-color="#745784"/></linearGradient>
  </defs>
  <g stroke-linejoin="round" stroke-linecap="round">
    <circle cx="100" cy="100" r="98" fill="${angry ? '#6d304f' : '#28334e'}"/>
    <circle cx="102" cy="90" r="81" fill="#1e5363" stroke="#bc784b" stroke-width="7"/>
    <circle cx="102" cy="90" r="76" fill="none" stroke="#182239" stroke-width="4"/>
    <path d="M8 135H48V143H5M12 129H46V134H9M16 123H48V128H13" fill="#f3c282" stroke="#292038" stroke-width="2"/>
    <circle cx="177" cy="66" r="5" fill="#94f0d7"/><circle cx="183" cy="80" r="2" fill="#87cbd1"/>
    <g transform="rotate(5 100 100)">
      <path d="M17 164C33 126 25 68 47 37C70 3 114 0 143 21C187 54 155 116 176 163Q106 236 17 164" fill="url(#skin)" stroke="${ink}" stroke-width="4"/>
      <path d="M26 148C39 100 25 33 90 14C47 31 45 63 40 105Q36 140 26 148" fill="#ffd89a"/>
      <path d="M91 13Q144 6 160 60Q141 21 91 13" fill="#ffccd7"/>
      <path d="M150 31C182 70 145 121 173 162Q150 185 107 190C160 162 150 140 156 85Q160 48 150 31" fill="#724471" opacity=".56"/>
      <path d="M164 70Q160 119 172 162" fill="none" stroke="#7898af" stroke-width="3"/>
      <g fill="#834f85" opacity=".6" transform="rotate(-27 81 27)">
        <ellipse cx="84" cy="26" rx="7" ry="4"/><ellipse cx="72" cy="30" rx="4" ry="3"/><circle cx="82" cy="34" r="2"/>
      </g>
      <path d="${brow}" transform="translate(0 -3)" fill="none" stroke="#f6b6cd" stroke-width="6" opacity=".6"/>
      <path d="${brow}" fill="none" stroke="${ink}" stroke-width="${angry ? 6 : 4}"/>
      ${eye(75, 81, angry ? 10 : 4, blink, angry, look)}
      ${eye(132, 81, angry ? -18 : 3, blink, angry, look)}
      <g transform="rotate(2 104 111)">
        <path d="M33 95L48 109M91 111Q103 101 116 111M159 109L168 102" fill="none" stroke="${ink}" stroke-width="4"/>
        ${[48,116].map(x => `<g transform="translate(${x} 104)">
          <rect y="4" width="43" height="20" rx="3" fill="#663d64" opacity=".6"/>
          <rect width="43" height="19" rx="2.5" fill="url(#lens)" stroke="${ink}" stroke-width="4"/>
          <path d="M7 17L22 2H33L18 17M21 17L36 2H39L24 17" fill="#eadbf2" opacity=".43"/>
        </g>`).join('')}
      </g>
      <g id="mouth">${speaking ? `<path d="M95 141Q110 137 124 142Q111 163 95 141" fill="#412038" stroke="${ink}" stroke-width="3"/><path d="M104 147Q109 143 116 146Q111 152 104 147" fill="#eb8f9b"/>` :
        `<path d="${mouth}" stroke="${ink}" stroke-width="3.5" fill="none"/>`}</g>
      <path d="M102 154Q109 156 116 153" stroke="#88527b" fill="none" stroke-width="2.3"/>
    </g>
    <g transform="rotate(14 153 175)" stroke="${ink}" stroke-width="3">
      <rect x="114" y="156" width="72" height="44" rx="5" fill="#ae6738"/>
      <path d="M120 162H180V199H120Z" fill="#ffedc5"/>
      <rect x="136" y="152" width="31" height="14" rx="4" fill="#ce9151"/>
      <path d="M141 156H161" stroke="#ffe096"/><path d="M128 174H168M128 181H156" stroke="#c6947b"/>
    </g>
    <path d="M69 188Q75 170 98 170Q110 156 123 161Q135 165 130 173Q127 177 122 175Q124 183 116 185Q114 191 106 192" fill="url(#skin)" stroke="${ink}" stroke-width="3.5"/>
    <path d="M122 175Q118 171 113 172M116 185Q113 181 108 181" fill="none" stroke="${ink}" stroke-width="2.6"/>
    <path d="M78 178Q83 172 99 172Q111 159 122 164" fill="none" stroke="#ffdbaa" stroke-width="2.5"/>
  </g>
</svg>\n`;
}

for (const mood of ['portrait', 'furious', 'pleased', 'blink', 'speaking']) {
  writeFileSync(new URL(`../public/art/ui/vrell_${mood}.svg`, import.meta.url), portrait(mood));
}
