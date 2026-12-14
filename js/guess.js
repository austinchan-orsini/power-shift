// Opening guess bar. The reader drags (or uses arrow keys) to set a guess,
// then the real 2025 mix wipes in underneath with gas on the left, so the
// gas segment ends right where a perfect guess would be.

import { FUEL, MIX_2025, ROWS_TOTAL_2025, GAS_SHARE_2025 } from "./fuels.js";

// Fuels whose color is dark enough for white text.
const DARK = new Set(["nuclear", "hydro", "wind"]);

export function initGuess() {
  const bar = document.getElementById("guess-bar");
  const fill = document.getElementById("guess-fill");
  const handle = document.getElementById("guess-handle");
  const value = document.getElementById("guess-value");
  const reveal = document.getElementById("guess-reveal");
  const button = document.getElementById("guess-button");
  const result = document.getElementById("guess-result");

  const answer = Math.round(GAS_SHARE_2025 * 100);
  let guess = 30;
  let revealed = false;

  buildSegments(reveal);

  function set(v) {
    guess = Math.max(0, Math.min(100, Math.round(v)));
    fill.style.width = `${guess}%`;
    handle.style.left = `${guess}%`;
    value.textContent = `${guess}%`;
    // Keep the label inside the bar near either end.
    value.style.transform = `translateX(${guess < 10 ? -10 : guess > 90 ? -90 : -50}%)`;
    bar.setAttribute("aria-valuenow", guess);
    bar.setAttribute("aria-valuetext", `${guess} percent`);
  }

  function fromPointer(e) {
    const r = bar.getBoundingClientRect();
    set(((e.clientX - r.left) / r.width) * 100);
  }

  bar.addEventListener("pointerdown", (e) => {
    if (revealed) return;
    bar.setPointerCapture(e.pointerId);
    fromPointer(e);
  });
  bar.addEventListener("pointermove", (e) => {
    if (!revealed && bar.hasPointerCapture(e.pointerId)) fromPointer(e);
  });
  bar.addEventListener("keydown", (e) => {
    if (revealed) return;
    const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[e.key];
    if (step) set(guess + step);
    else if (e.key === "Home") set(0);
    else if (e.key === "End") set(100);
    else return;
    e.preventDefault();
  });

  button.addEventListener("click", () => {
    revealed = !revealed;
    bar.classList.toggle("is-revealed", revealed);
    reveal.classList.toggle("is-shown", revealed);
    bar.setAttribute("aria-disabled", String(revealed));
    fill.hidden = revealed;
    value.textContent = revealed ? `Your guess: ${guess}%` : `${guess}%`;
    button.textContent = revealed ? "Guess again" : "Check my guess";
    result.innerHTML = revealed
      ? `${feedback(guess, answer)} ${slices()}<span class="guess__next">Keep scrolling to see where it all comes from <span aria-hidden="true">↓</span></span>`
      : "";
    if (!revealed) bar.focus();
  });

  set(guess);
}

function buildSegments(container) {
  for (const m of MIX_2025) {
    // Widths use the sum of ISO-NE's rows so the bar fills exactly;
    // labels use ISO-NE's own percentages (share of net energy for load).
    const width = (m.gwh / ROWS_TOTAL_2025) * 100;
    const seg = document.createElement("div");
    seg.className = `guess__seg ${DARK.has(m.cat) ? "is-dark" : "is-light"}`;
    seg.style.width = `${width}%`;
    // On phones the narrow segments can't fit their names (CSS hides them there).
    if (width < 10) seg.classList.add("is-narrow");
    if (width < 5) seg.classList.add("is-tiny");
    seg.style.background = FUEL[m.cat].color;
    seg.title = `${FUEL[m.cat].label}: ${Math.round(m.share * 100)}%`;
    if (width >= 6) seg.innerHTML = `<b>${Math.round(m.share * 100)}%</b><span>${FUEL[m.cat].label}</span>`;
    else if (width >= 3.5) seg.innerHTML = `<span>${Math.round(m.share * 100)}%</span>`;
    container.append(seg);
  }
}

// The narrow segments only fit a number, so name them in words too.
function slices() {
  const p = (cat) => `${Math.round(MIX_2025.find((m) => m.cat === cat).share * 100)}%`;
  return `The thin slices on the right are hydro (${p("hydro")}), solar (${p("solar")}), wind (${p("wind")}), and other sources like trash, wood, and oil (${p("other")}).`;
}

function feedback(guess, answer) {
  const n = (x) => `<span class="num">${x}%</span>`;
  const off = guess - answer;
  if (off === 0) {
    return `Exactly right: ${n(answer)}. Burning gas made about half of New England's electricity.`;
  }
  if (Math.abs(off) <= 3) {
    return `Very close. You guessed ${n(guess)} and the real answer is ${n(answer)}. Burning gas made about half of New England's electricity.`;
  }
  if (off < 0) {
    return `You guessed ${n(guess)}. The real answer is ${n(answer)}, so gas does more of the work than you thought: about half of all the electricity New England used.`;
  }
  return `You guessed ${n(guess)}. The real answer is ${n(answer)}. Still about half, but a bit less than you thought. Nuclear, imports, and hydro make up most of the rest.`;
}
