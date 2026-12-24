"use strict";
const $ = id => document.getElementById(id);
const still = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (v, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, v));
const replay = (el, name) => { el.classList.remove(name); void el.offsetWidth; el.classList.add(name); };

/* The App Store page. While this is empty the site says "Coming to iPhone" and shows no download button. */
const APP_STORE = "";
if (APP_STORE) {
  document.querySelectorAll(".store").forEach(a => { a.href = APP_STORE; a.hidden = false; });
  document.querySelectorAll("[data-live]").forEach(el => { el.textContent = el.dataset.live; });
  document.querySelector(".cta .btn:not(.store)").classList.add("light");
}

/* Opening film (made with HyperFrames). Plays only while on screen, and never by itself with reduced motion. */
{
  const film = $("film"), btn = $("film-btn");
  let wanted = !still.matches, seen = false;
  const sync = () => {
    if (wanted && seen) film.play().catch(() => { wanted = false; sync(); }); else film.pause();
    btn.textContent = wanted ? "Pause" : "Play";
  };
  btn.hidden = false;
  btn.onclick = () => { wanted = !wanted; sync(); };
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync(); }, { threshold: .2 }).observe(film);
}

/* The grade. Weights, curves, grades and comments mirror the app:
   InterestScorer.swift, ReportDeck.swift (grade) and TemplateComments.swift. */
const WEIGHTS = [.25, .20, .15, .15, .15, .10];
const share = s => clamp(s <= .5 ? s * 140 : 70 + (s - .5) * 150);
const speed = log2 => clamp(log2 >= 0 ? 70 + 30 * log2 : 70 + 35 * log2);
const signals = v => [share(v[0] / 100), speed(v[1]), share(v[2] / 100), clamp(v[3] / 30 * 100), clamp(v[4] / 30 * 100), clamp(v[5] / 20 * 100)];
const score = v => Math.round(signals(v).reduce((sum, s, i) => sum + s * WEIGHTS[i], 0));
const GRADES = [[90, "A+"], [82, "A"], [75, "A−"], [68, "B+"], [60, "B"], [52, "B−"], [45, "C+"], [38, "C"], [30, "C−"], [20, "D"], [0, "F"]];
const grade = s => GRADES.find(([min]) => s >= min)[1];
const LINES = [ // gentle, honest, roast; one row per 20 points
  ["Quiet for now. Some people just text less, and that's okay.", "The texting energy here is pretty one-sided right now.", "Their replies have the energy of a read receipt."],
  ["A little interest is showing. It's a start.", "There are sparks, though the effort is not quite even yet.", "They reply. Eventually. Like a vending machine."],
  ["A nice back-and-forth, with room to grow.", "Mixed signals, some warm, some cool. Classic.", "Mixed signals so mixed they need a smoothie name."],
  ["They really show up in this chat. Lovely signs.", "They put real effort into this chat. The signals look warm.", "Real effort detected. Act casual."],
  ["They text like your messages make their day.", "They text like someone who looks forward to your messages.", "This much texting energy should be studied."],
];

{
  const dials = [0, 1, 2, 3, 4, 5].map(i => $("d" + i));
  const presets = [...document.querySelectorAll("[data-set]")], tones = [...document.querySelectorAll("[data-tone]")];
  const miniScore = document.querySelector(".m-score"), miniGrade = document.querySelector(".m-grade");
  let tone = 1, lastGrade = "", lastThread = "", announce;

  const YOUR_REPLY = 8; // minutes
  const wait = m => m < 60 ? Math.round(m) + " min" : (Math.round(m / 30) / 2) + " h";
  const times = n => String(Math.round(n * 10) / 10) + "×";
  const speedText = l => Math.abs(l) < .08 ? "as fast as you" : l > 0 ? times(2 ** l) + " faster than you" : times(2 ** -l) + " slower than you";

  // What a chat with these numbers could look like.
  function thread(v) {
    const [first, log, words, questions, emojis, night] = v;
    const heart = emojis >= 20 ? " ❤️😊" : emojis >= 7 ? " 😊" : "";
    const out = [["when", "Today, 7:02 PM"]];
    if (first >= 50) out.push(["them", words < 25 ? "hey" : "I was just thinking about you"], ["you", "haha hi. tacos this weekend?"]);
    else out.push(["you", "hey, you around?"], ["you", "want to get tacos this weekend?"]);
    out.push(["when", "Jordan replies " + wait(YOUR_REPLY / 2 ** log) + " later"]);
    const body = words < 12 ? "k" : words < 28 ? "ya sounds good" : words < 52 ? "yes!! I know a good place" : "yes!! I know a good place, and they do the spicy ones you like. I'll book us a table for Saturday";
    out.push(["them", body + (questions >= 10 ? "" : heart)]);
    if (questions >= 10) out.push(["them", (questions >= 22 ? "how was your day? did the meeting go ok?" : "how was your day?") + heart]);
    if (night >= 4) out.push(["when", "1:12 AM"], ["them", night >= 12 ? "still up? can't sleep" : "still up?"]);
    return out;
  }

  function draw() {
    const v = dials.map(d => +d.value), s = score(v), g = grade(s), kind = "AB".includes(g[0]) ? "" : g[0] === "C" ? "c" : "d";
    const texts = [v[0] + "% of chats", speedText(v[1]), v[2] + "%", v[3] + "% of texts", v[4] + " in 100 texts", v[5] + "% of texts"];
    dials.forEach((d, i) => {
      d.style.setProperty("--p", (d.value - d.min) / (d.max - d.min) * 100 + "%");
      $("o" + i).textContent = texts[i];
      d.setAttribute("aria-valuetext", texts[i]);
    });
    $("score").textContent = miniScore.textContent = s;
    $("grade").textContent = miniGrade.textContent = g;
    $("grade").classList.remove("c", "d"); miniGrade.className = "m-grade " + kind;
    if (kind) $("grade").classList.add(kind);
    if (lastGrade && g !== lastGrade) replay($("grade"), "slam");
    lastGrade = g;
    $("verdict").textContent = LINES[Math.min(4, Math.floor(s / 20))][tone];

    const rows = thread(v), key = JSON.stringify(rows);
    if (key !== lastThread) {
      const box = $("thread"), before = [...box.children].map(n => n.textContent);
      box.replaceChildren(...rows.map(([who, text]) => {
        const el = document.createElement("div");
        el.className = who === "when" ? "when" : "b " + who + (lastThread && !before.includes(text) ? " pop" : "");
        el.textContent = text;
        return el;
      }));
      lastThread = key;
    }
    presets.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.set.split(",").every((x, i) => +x === v[i]))));
  }
  const say = () => { clearTimeout(announce); announce = setTimeout(() => { $("live").textContent = "Score " + $("score").textContent + ", grade " + $("grade").textContent; }, 700); };

  let glide = 0;
  function moveTo(target) {
    cancelAnimationFrame(glide);
    const from = dials.map(d => +d.value), t0 = performance.now(), ms = still.matches ? 1 : 550;
    const step = now => {
      const t = Math.min(1, Math.max(0, now - t0) / ms), e = 1 - (1 - t) ** 3;
      dials.forEach((d, i) => { d.value = t === 1 ? target[i] : from[i] + (target[i] - from[i]) * e; });
      draw();
      if (t < 1) glide = requestAnimationFrame(step); else say();
    };
    glide = requestAnimationFrame(step);
  }
  dials.forEach(d => d.addEventListener("input", () => { cancelAnimationFrame(glide); draw(); say(); }));
  presets.forEach(b => b.addEventListener("click", () => moveTo(b.dataset.set.split(",").map(Number))));
  tones.forEach(b => b.addEventListener("click", () => {
    tone = +b.dataset.tone;
    tones.forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    draw();
  }));
  dials.forEach((d, i) => { d.value = presets[1].dataset.set.split(",")[i]; });
  draw();
}

/* Report cards: covered until tapped; the section takes the colour of the card in the middle. */
{
  $("hours").innerHTML = [30, 18, 8, 3, 2, 2, 5, 12, 18, 15, 16, 20, 46, 38, 22, 20, 24, 36, 58, 86, 100, 82, 60, 44].map(v => `<i style="--v:${v}"></i>`).join("");
  const deck = $("deck"), cards = [...deck.children];
  let at = 0, queued = false;
  cards.forEach(c => {
    const b = document.createElement("button"), inside = c.querySelector(".in"), title = c.querySelector("h3").textContent;
    b.type = "button"; b.className = "cover"; b.innerHTML = "<span>Tap to see</span>";
    b.setAttribute("aria-label", "Turn over: " + title);
    inside.inert = true;
    b.onclick = () => { c.classList.add("open"); inside.inert = false; inside.tabIndex = -1; inside.focus({ preventScroll: true }); go(cards.indexOf(c)); };
    c.append(b);
  });
  const show = () => {
    queued = false;
    const mid = deck.scrollLeft + deck.clientWidth / 2;
    const dist = c => Math.abs(c.offsetLeft - deck.offsetLeft + c.offsetWidth / 2 - mid);
    at = cards.reduce((best, c, i) => dist(c) < dist(cards[best]) ? i : best, 0);
    $("cards").style.setProperty("--c", cards[at].style.getPropertyValue("--c"));
    $("pos").textContent = at + 1 + " / " + cards.length;
    $("prev").disabled = at === 0; $("next").disabled = at === cards.length - 1;
  };
  const go = i => {
    const c = cards[clamp(i, 0, cards.length - 1)];
    deck.scrollTo({ left: c.offsetLeft - deck.offsetLeft + c.offsetWidth / 2 - deck.clientWidth / 2, behavior: still.matches ? "auto" : "smooth" });
  };
  deck.addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(show); } }, { passive: true });
  deck.addEventListener("keydown", e => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (d) { e.preventDefault(); go(at + d); }
  });
  addEventListener("resize", show);
  $("prev").onclick = () => go(at - 1);
  $("next").onclick = () => go(at + 1);
  show();
}

/* Messages can't leave the phone: drag one out and it springs back. */
{
  let tries = 0;
  const refused = b => { $("tries").textContent = ++tries; b.classList.add("back"); };
  document.querySelectorAll(".toss").forEach(b => {
    let x0, y0, dx = 0, dy = 0, id = null, dragged = false;
    b.addEventListener("pointerdown", e => {
      if (e.button) return;
      id = e.pointerId; x0 = e.clientX; y0 = e.clientY; dx = dy = 0; dragged = false;
      b.setPointerCapture(id); b.classList.remove("back"); b.classList.add("held");
    });
    b.addEventListener("pointermove", e => {
      if (e.pointerId !== id) return;
      dx = e.clientX - x0; dy = e.clientY - y0;
      if (Math.hypot(dx, dy) > 6) dragged = true;
      b.style.transform = `translate(${dx}px,${dy}px) rotate(${clamp(dx / 14, -14, 14)}deg)`;
    });
    const drop = e => {
      if (e.pointerId !== id) return;
      id = null; b.classList.remove("held");
      if (dragged) refused(b);
      b.style.transform = "";
    };
    b.addEventListener("pointerup", drop);
    b.addEventListener("pointercancel", drop);
    // Keyboard or a plain tap: a hop, then back.
    b.addEventListener("click", () => {
      if (dragged) { dragged = false; return; }
      b.classList.add("back"); b.style.transform = "translate(70px,-18px) rotate(8deg)";
      setTimeout(() => { b.style.transform = ""; refused(b); }, still.matches ? 0 : 220);
    });
  });
}
