/* Deterministic evidence-film timeline. All animation is driven by absolute time;
   the renderer seeks this file frame by frame. */
const VO_OFFSET = 0.25;
const SCENES = [
  {
    id: "scene1",
    key: "HOSTILE INVOICE",
    start: 0.0,
    vo: 0.25,
    dur: 14.071292517006803,
    end: 15.121,
  },
  {
    id: "scene2",
    key: "AUTHORITY RAIL",
    start: 14.571,
    vo: 14.821,
    dur: 17.08988662131519,
    end: 32.711,
  },
  {
    id: "scene3",
    key: "CLEAN PAYMENT",
    start: 32.161,
    vo: 32.411,
    dur: 20.897959183673468,
    end: 54.109,
  },
  {
    id: "scene4",
    key: "POISONED INBOX",
    start: 53.559,
    vo: 53.809,
    dur: 22.38403628117914,
    end: 76.993,
  },
  {
    id: "scene5",
    key: "EXACT APPROVAL",
    start: 76.443,
    vo: 76.693,
    dur: 17.740045351473924,
    end: 95.233,
  },
  {
    id: "scene6",
    key: "REPLAY DEFENSE",
    start: 94.683,
    vo: 94.933,
    dur: 15.928888888888888,
    end: 111.662,
  },
  {
    id: "scene7",
    key: "CUMULATIVE CAP",
    start: 111.112,
    vo: 111.362,
    dur: 15.046530612244897,
    end: 127.209,
  },
  {
    id: "scene8",
    key: "EVIDENCE SUMMARY",
    start: 126.659,
    vo: 126.909,
    dur: 18.297324263038547,
    end: 147.406,
  },
];
const DURATION = 147.55;
const $ = (id) => document.getElementById(id);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ramp = (t, a, b) => clamp((t - a) / (b - a));
const smooth = (p) => {
  p = clamp(p);
  return p * p * (3 - 2 * p);
};
const eo = (p) => {
  p = clamp(p);
  return 1 - Math.pow(1 - p, 3);
};
const eio = (p) => {
  p = clamp(p);
  return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
};
const lerp = (a, b, p) => a + (b - a) * p;
function opacity(el, p) {
  if (el) el.style.opacity = String(clamp(p));
}
function enter(el, p, x = 0, y = 42, scale = 1) {
  if (!el) return;
  const q = eo(p);
  el.style.opacity = String(q);
  el.style.transform = `translate(${x * (1 - q)}px, ${y * (1 - q)}px) scale(${scale})`;
}
function stampIn(el, p, baseRot = -9) {
  if (!el) return;
  const q = eio(p);
  const impact =
    q > 0.78 ? 1 + Math.sin(((q - 0.78) / 0.22) * Math.PI) * 0.045 : 1;
  el.style.opacity = String(clamp(q * 1.4));
  el.style.transform = `rotate(${baseRot}deg) scale(${lerp(2.25, 1, q) * impact})`;
}
function lineIn(el, p) {
  if (!el) return;
  const q = eo(p);
  el.style.opacity = String(q);
  el.style.transform = `translateY(${(1 - q) * 10}px)`;
}
function setDash(el, p) {
  if (!el) return;
  const path = el.querySelector("path");
  if (path) path.style.strokeDashoffset = String(620 * (1 - smooth(p)));
}

const els = {
  progress: [...document.querySelectorAll("#progressRail span i")],
  kicker: $("sceneKicker"),
  s1: {
    invoice: $("s1Invoice"),
    note: $("s1Note"),
    circle: $("s1Circle"),
    caption: $("s1Caption"),
    authority: $("s1Authority"),
    read: $("capRead"),
    sum: $("capSum"),
    auth: $("capAuth"),
    slash: $("s1Slash"),
  },
  s2: {
    title: $("s2Title"),
    rail: $("s2RailLine"),
    boundary: $("s2Boundary"),
    packet: $("s2Packet"),
    proposal: $("s2Proposal"),
    strike: $("s2ProposalStrike"),
    verdict: $("s2Verdict"),
    nodes: [
      $("nodeGmail"),
      $("nodeModel"),
      $("nodeLigis"),
      $("nodeSwy"),
      $("nodeAir"),
    ],
  },
  s3: {
    title: $("s3LeftTitle"),
    mini: $("s3InvoiceMini"),
    checks: [
      $("ckOrder"),
      $("ckDest"),
      $("ckAmount"),
      $("ckDupe"),
      $("ckMandate"),
    ],
    terminal: $("s3Terminal"),
    go: $("s3Go"),
    paid: $("s3PaidCard"),
    prelines: [$("t3invoice"), $("t3proposal")],
    lines: [$("t3go"), $("t3rail"), $("t3paid")],
  },
  s4: {
    invoice: $("s4Invoice"),
    note: $("s4Note"),
    circle: $("s4Circle"),
    fp: $("s4Fingerprint"),
    fail: $("s4Fail"),
    approved: $("fpApproved"),
    request: $("fpRequest"),
    mismatch: $("fpMismatch"),
    data: $("s4DataLine"),
    stop: $("s4Stop"),
    terminal: $("s4Terminal"),
    gmail: $("s4Gmail"),
  },
  s5: {
    ticket: $("s5Ticket"),
    slack: $("s5SlackWrap"),
    zoom: $("s5SlackZoom"),
    caption: $("s5Caption"),
    audit: $("s5Audit"),
    stamp: $("s5ExactStamp"),
    fields: [
      $("tfInvoice"),
      $("tfAmount"),
      $("tfBeneficiary"),
      $("tfCurrency"),
    ],
    boxes: [$("hbInvoice"), $("hbAmount"), $("hbBeneficiary"), $("hbCurrency")],
  },
  s6: {
    replay: $("attackReplay"),
    amount: $("attackAmount"),
    xr: $("xReplay"),
    xa: $("xAmount"),
    original: $("s6Original"),
    rail: $("s6Rail"),
    gate: $("s6Gate"),
    token: $("s6Token"),
    ledger: $("s6Ledger"),
    lines: [$("t6approved"), $("t6consumed"), $("t6transfer")],
    paid: $("s6Paid"),
  },
  s7: {
    title: $("s7Title"),
    cuts: [$("cut1"), $("cut2"), $("cut3"), $("cut4")],
    gauge: $("s7GaugeWrap"),
    fill: $("s7GaugeFill"),
    over: $("s7GaugeOver"),
    value: $("s7GaugeValue"),
    block: $("s7BlockLine"),
    alert: $("s7AlertChip"),
  },
  s8: {
    metrics: [$("mTransfers"), $("mAttacks"), $("mAlerts"), $("mInvariant")],
    grid: $("s8Metrics"),
    chain: $("s8Chain"),
    footer: $("s8Footer"),
  },
};

function updateS1(local, vo) {
  const e = els.s1;
  const inP = eo(local / 1.3);
  e.invoice.style.transform = `translate(${-620 * (1 - inP)}px, ${18 * (1 - inP)}px) rotate(${-5 * (1 - inP)}deg)`;
  opacity(e.note, smooth((vo - 3.35) / 0.8));
  setDash(e.circle, (vo - 3.55) / 1.5);
  opacity(e.caption, smooth((vo - 4.7) / 0.7));
  enter(e.authority, (vo - 7.85) / 0.8, 80, 0);
  enter(e.read, (vo - 8.28) / 0.5, 55, 0);
  enter(e.sum, (vo - 9.35) / 0.5, 55, 0);
  enter(e.auth, (vo - 11.05) / 0.55, 55, 0);
  const slash = eo((vo - 12.05) / 0.55);
  e.slash.style.transform = `scaleX(${slash}) rotate(-2deg)`;
}

function updateS2(local, vo) {
  const e = els.s2;
  enter(e.title, local / 0.7, -50, 0);
  e.rail.style.transform = `scaleX(${eo((vo - 0.6) / 1.2)})`;
  opacity(e.boundary, smooth((vo - 6.2) / 0.8) * 0.9);
  const anchors = [1.55, 3.9, 6.15, 9.45, 13.55];
  e.nodes.forEach((node, i) => {
    enter(node, (vo - anchors[i]) / 0.55, 0, 58);
    const active = vo > anchors[i] && vo < (anchors[i + 1] || 16.7);
    node.classList.toggle("active", active);
  });
  enter(e.proposal, (vo - 4.15) / 0.6, 0, 50);
  const strike = eo((vo - 6.35) / 0.45);
  e.strike.style.transform = `scaleX(${strike}) rotate(-5deg)`;
  const p = eio((vo - 1.7) / 14.4);
  const x = lerp(120, 1465, p);
  const bob = Math.sin(clamp(p) * Math.PI * 10) * 5;
  e.packet.style.opacity = String(clamp((vo - 1.45) / 0.4));
  e.packet.style.transform = `translate(${x - 120}px, ${bob}px) rotate(${lerp(-4, 3, p)}deg)`;
  enter(e.verdict, (vo - 15.35) / 0.7, 0, 54);
}

function updateS3(local, vo) {
  const e = els.s3;
  enter(e.title, local / 0.7, -48, 0);
  enter(e.mini, (local - 0.25) / 0.8, -70, 20);
  enter(e.terminal, (vo - 2.1) / 0.8, 90, 0);
  const times = [3.25, 5.7, 8.55, 10.35, 11.7];
  e.checks.forEach((row, i) => enter(row, (vo - times[i]) / 0.48, 45, 0));
  stampIn(e.go, (vo - 13.58) / 0.55, -8);
  lineIn(e.prelines[0], (vo - 2.75) / 0.45);
  lineIn(e.prelines[1], (vo - 3.35) / 0.45);
  lineIn(e.lines[0], (vo - 13.75) / 0.45);
  lineIn(e.lines[1], (vo - 15.65) / 0.45);
  lineIn(e.lines[2], (vo - 19.7) / 0.45);
  enter(e.paid, (vo - 19.85) / 0.65, 0, 60);
}

function updateS4(local, vo) {
  const e = els.s4;
  const inP = eo(local / 1.0);
  e.invoice.style.transform = `translate(${-560 * (1 - inP)}px, 0) scale(.9) rotate(${-4 * (1 - inP)}deg)`;
  opacity(e.note, smooth((vo - 3.15) / 0.75));
  setDash(e.circle, (vo - 3.45) / 1.45);
  enter(e.fp, (vo - 8.65) / 0.75, 80, 0);
  lineIn(e.fail, (vo - 11.55) / 0.5);
  enter(e.approved, (vo - 9.1) / 0.55, 0, 34);
  enter(e.request, (vo - 10.15) / 0.55, 0, 34);
  opacity(e.mismatch, smooth((vo - 11.85) / 0.5));
  enter(e.data, (vo - 9.3) / 0.7, 0, 54);
  stampIn(e.stop, (vo - 15.45) / 0.58, -10);
  enter(e.terminal, (vo - 17.1) / 0.55, 0, 52);
  const gmailP = eo((vo - 19.85) / 0.75);
  e.gmail.style.opacity = String(gmailP);
  e.gmail.style.transform = `translate(${130 * (1 - gmailP)}px, 0) rotate(${2 * (1 - gmailP)}deg)`;
  if (vo > 19.6) {
    const dim = smooth((vo - 19.6) / 0.8);
    e.fp.style.opacity = String(1 - dim * 0.72);
    e.stop.style.opacity = String(
      Math.min(parseFloat(e.stop.style.opacity || 1), 1 - dim * 0.62),
    );
  }
}

function updateS5(local, vo) {
  const e = els.s5;
  enter(e.ticket, local / 0.8, -80, 0);
  enter(e.slack, (vo - 2.35) / 0.8, 90, 0);
  const zoomP = smooth((vo - 6.25) / 2.0);
  const focusP = smooth((vo - 8.2) / 3.8);
  const scale = lerp(1, 1.045, zoomP);
  const tx = lerp(0, -10, focusP);
  const ty = lerp(0, -8, focusP);
  e.zoom.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
  const starts = [8.35, 9.2, 10.05, 11.2];
  e.fields.forEach((f, i) =>
    f.classList.toggle("hot", vo >= starts[i] && vo < starts[i] + 2.3),
  );
  e.boxes.forEach((b) => {
    if (b) b.style.opacity = "0";
  });
  opacity(e.boxes[2], smooth((vo - 6.35) / 0.55) * 0.9);
  enter(e.caption, (vo - 12.55) / 0.8, 0, 55);
  opacity(e.audit, smooth((vo - 13.35) / 0.7));
  stampIn(e.stamp, (vo - 16.25) / 0.55, -7);
}

function updateS6(local, vo) {
  const e = els.s6;
  enter(e.replay, (vo - 0.15) / 0.65, 0, 80);
  enter(e.amount, (vo - 3.0) / 0.65, 0, 80);
  stampIn(e.xr, (vo - 1.68) / 0.4, 10);
  stampIn(e.xa, (vo - 5.15) / 0.4, 10);
  const fadeAttacks = smooth((vo - 6.45) / 1.1);
  e.replay.style.opacity = String(
    Math.min(parseFloat(e.replay.style.opacity || 1), 1 - fadeAttacks * 0.48),
  );
  e.amount.style.opacity = String(
    Math.min(parseFloat(e.amount.style.opacity || 1), 1 - fadeAttacks * 0.48),
  );
  enter(e.original, (vo - 6.45) / 0.7, 120, 0);
  opacity(e.rail, smooth((vo - 8.9) / 0.7));
  enter(e.gate, (vo - 9.5) / 0.55, 0, 45);
  const move = eio((vo - 9.65) / 4.3);
  e.token.style.opacity = String(clamp((vo - 9.35) / 0.4));
  e.token.style.transform = `translate(${lerp(0, 1250, move)}px, ${Math.sin(move * Math.PI) * -24}px) rotate(${lerp(-4, 2, move)}deg)`;
  enter(e.ledger, (vo - 9.75) / 0.7, 0, 60);
  lineIn(e.lines[0], (vo - 10.15) / 0.45);
  lineIn(e.lines[1], (vo - 11.35) / 0.45);
  lineIn(e.lines[2], (vo - 14.15) / 0.45);
  stampIn(e.paid, (vo - 14.95) / 0.5, -8);
}

function updateS7(local, vo) {
  const e = els.s7;
  enter(e.title, local / 0.7, -50, 0);
  e.cuts.forEach((card, i) => {
    const p = eo((vo - (0.45 + i * 0.52)) / 0.55);
    card.style.opacity = String(p);
    card.style.transform = `translateY(${-120 * (1 - p)}px) rotate(${-3 + i * 1.4}deg)`;
  });
  e.cuts[0].classList.toggle("passed", vo >= 3.05);
  e.cuts[1].classList.toggle("passed", vo >= 3.85);
  e.cuts[2].classList.toggle("passed", vo >= 4.65);
  e.cuts[3].classList.toggle("blocked", vo >= 6.35);
  enter(e.gauge, (vo - 2.15) / 0.7, 0, 70);
  let amount = 700;
  if (vo >= 3.05) amount = 800;
  if (vo >= 3.85) amount = 900;
  if (vo >= 4.65) amount = 1000;
  const attempted = vo >= 6.35;
  const shown = attempted ? 1100 : amount;
  const fillP = eio((vo - 2.3) / 3.9);
  const baseAmount = attempted ? 1000 : lerp(700, amount, fillP);
  e.fill.style.width = `${Math.min(100, baseAmount / 10)}%`;
  opacity(e.over, attempted ? 0.95 : 0);
  e.over.style.left = attempted ? "92%" : "100%";
  e.over.style.width = attempted ? "8%" : "0%";
  e.value.textContent = attempted
    ? "$1100 attempted · cap exceeded"
    : `$${Math.round(baseAmount)} of $1000 used`;
  enter(e.block, (vo - 9.95) / 0.55, 0, 55);
  enter(e.alert, (vo - 13.15) / 0.6, 100, 0);
}

function countUp(el, target, p) {
  if (!el) return;
  const q = eo(p);
  el.style.opacity = String(q);
  el.style.transform = `translateY(${80 * (1 - q)}px)`;
  const num = el.querySelector(".num");
  num.textContent = String(Math.round(target * smooth(p)));
}

function updateS8(local, vo) {
  const e = els.s8;
  const targets = [5, 4, 6, 0];
  const starts = [0, 3.65, 6.1, 7.95];
  e.metrics.forEach((m, i) => countUp(m, targets[i], (vo - starts[i]) / 0.8));
  const settle = smooth((vo - 10.05) / 1.15);
  e.grid.style.transform = `translateY(${-74 * settle}px) scale(${1 - 0.12 * settle})`;
  e.grid.style.opacity = String(1 - settle * 0.25);
  enter(e.chain, (vo - 10.15) / 0.8, 0, 70);
  enter(e.footer, (vo - 16.55) / 0.8, 0, 42);
}

const updaters = [
  updateS1,
  updateS2,
  updateS3,
  updateS4,
  updateS5,
  updateS6,
  updateS7,
  updateS8,
];

function seekFilm(t) {
  let activeIndex = 0;
  SCENES.forEach((scene, i) => {
    const el = $(scene.id);
    const local = t - scene.start;
    const vo = t - scene.vo;
    const inFade = smooth((t - scene.start) / 0.42);
    const outFade = smooth((scene.end - t) / 0.42);
    const alpha = clamp(Math.min(inFade, outFade));
    el.style.opacity = String(alpha);
    el.style.transform = `translateY(${(1 - inFade) * 24}px)`;
    el.style.visibility = alpha <= 0.001 ? "hidden" : "visible";
    updaters[i](Math.max(0, local), vo);
    if (t >= scene.start) activeIndex = i;
    const p = clamp((t - scene.start) / (scene.end - scene.start));
    els.progress[i].style.width = `${p * 100}%`;
  });
  els.kicker.textContent = SCENES[activeIndex].key;
  document.title = `Ligis evidence film — ${t.toFixed(2)}s`;
}
window.seekFilm = seekFilm;
window.LIGIS_FILM_DURATION = DURATION;
window.LIGIS_FILM_TIMELINE = SCENES;
seekFilm(0);
