// Small illustrated controls share the same outlines as the island labels.
const shapes = {
  online: `<circle cx="24" cy="24" r="19" fill="#58c9ff"/><path fill="#89dd65" d="M9 13l7-5 7 2 2 5-4 4-6 1-3 6-5-3zM16 25l9-2 5 6-5 4-4 8-4-6 1-4zM34 11l6 6-3 2 4 8-7-1-5-6z"/><path d="M9 15Q18 3 30 9" fill="none" stroke="#ecfffc" stroke-width="2.5"/>`,
  solo: `<path fill="#ffede0" d="M21 6L5 27q7-4 16-2zM26 8q10 3 16 19-9-4-16-2z"/><path d="M23 3v32M23 4l14 1-14 6z" fill="#f65a46"/><path d="M3 30l42-2-8 13H13z" fill="#bd6031"/><path d="M5 30l38-2-2 5-32 2z" fill="#ffc05e"/><path d="M3 41q5-4 10 0t10 0t10 0t11 0" stroke="#12abde" stroke-width="5" fill="none"/>`,
  guide: `<path d="M5 9l13-4 13 6 12-5v33l-12 4-13-6-13 4z" fill="#ffdf96"/><path d="M18 6v31l13 6V11z" fill="#ffbb53"/><path d="M10 30q1-16 11-10t14 0" stroke-dasharray="2 5" fill="none"/><path d="M31 15l8 8m-8 0 8-8" stroke="#ed4932" stroke-width="4"/>`,
  dice: `<g transform="rotate(14 31 18)"><rect x="17" y="4" width="26" height="26" rx="6" fill="#ff674b"/><path d="M23 10h.1m13 0h.1m-13 13h.1m13 0h.1" stroke="white" stroke-width="4"/></g><g transform="rotate(-12 17 29)"><rect x="4" y="16" width="28" height="28" rx="6" fill="#fff"/><path d="M11 23h.1m7 7h.1m7 7h.1" stroke-width="4.7"/></g>`,
  chest: `<path d="M4 22Q4 7 12 7h24q8 0 8 15v18H4z" fill="#d47b3e"/><path d="M4 21h40v6H4zm6-12h5v31h-5zm23 0h5v31h-5z" fill="#ffd658"/><rect x="19" y="20" width="10" height="11" rx="2" fill="#ffe977"/><path d="M24 25v2"/>`,
  build: `<path fill="#b66b3b" d="M26 13l6 6-21 24q-5 2-6-5z"/><path d="M10 12q14-11 22-4l11 10-8 9-12-12z" fill="#bddeed"/><path d="M30 24l11-11 5 5-11 11z" fill="#7899c5"/>`,
  wheel: `<g stroke="#81401c" stroke-width="5"><path d="M24 3v42M3 24h42M9 9l30 30M39 9L9 39"/><circle cx="24" cy="24" r="15" fill="none"/></g><circle cx="24" cy="24" r="15" stroke="#ffae48" stroke-width="3.6" fill="none"/><circle cx="24" cy="24" r="5" fill="#ffdb84"/>`,
  star: '<path d="M24 3l7 13 14 2-10 11 2 15-13-7-13 7 2-15L3 18l14-2z" fill="#ffc02f"/><path d="M24 11l-4 9-8 1" stroke="#fff4a6" fill="none"/>',
};
export const toy = (id, n = 32) =>
  `<svg class="toy" aria-hidden="true" width="${n}" height="${n}" viewBox="0 0 48 48" stroke="#243952" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${shapes[id]}</svg>`;
