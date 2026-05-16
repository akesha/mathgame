// questions.js — algebra question generators
// Each generator(level) returns { prompt, answer, choices, hint, solution, topic }
// level is 1..5 (adaptive). All generators produce multiple choice with 4 tiles.

(function () {
  const rand = (lo, hi) => Math.floor(Math.random() * (hi - lo + 1)) + lo;
  const nz = (lo, hi) => { let n = rand(lo, hi); return n === 0 ? (lo < 0 ? -1 : 1) : n; };
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  // Build a 4-option multiple choice from a numeric or string answer
  function mcNumeric(answer, range = 4) {
    const set = new Set([answer]);
    let safety = 50;
    while (set.size < 4 && safety-- > 0) {
      const delta = rand(-range, range);
      if (delta === 0) continue;
      set.add(answer + delta);
    }
    while (set.size < 4) set.add(answer + (set.size + 1));
    const arr = [...set];
    arr.sort(() => Math.random() - 0.5);
    return arr.map(String);
  }

  function mcString(answer, distractors) {
    const arr = [answer, ...distractors].slice(0, 4);
    while (arr.length < 4) arr.push(answer + "?");
    arr.sort(() => Math.random() - 0.5);
    return arr;
  }

  // Format: ax → "3x", "-x", "x"
  function ax(a, sym = "x") {
    if (a === 1) return sym;
    if (a === -1) return "-" + sym;
    return a + sym;
  }
  // Sign-aware join: "+ b" or "- b"
  function pm(b) { return b >= 0 ? " + " + b : " − " + Math.abs(b); }

  // ─── one-step ─────────────────────────────────────────────
  function oneStep(level) {
    const range = [3, 6, 10, 15, 25][level - 1] || 10;
    const x = rand(-range, range);
    const op = pick(level <= 1 ? ["+", "-"] : ["+", "-", "*", "/"]);
    let prompt, hint;
    if (op === "+") {
      const b = nz(1, range);
      prompt = `x ${pm(b).trim()} = ${x + b}`;
      hint = `Subtract ${b} from both sides.`;
    } else if (op === "-") {
      const b = nz(1, range);
      prompt = `x − ${b} = ${x - b}`;
      hint = `Add ${b} to both sides.`;
    } else if (op === "*") {
      const a = nz(2, 6);
      prompt = `${ax(a)} = ${a * x}`;
      hint = `Divide both sides by ${a}.`;
    } else {
      // x / a = q  →  x = a·q.  Pick q first so the equation is exactly correct.
      const a = nz(2, 5);
      const q = nz(-Math.max(2, Math.floor(range / a)), Math.max(2, Math.floor(range / a)));
      const ans = a * q;
      return {
        topic: "one-step",
        prompt: `Solve:  x / ${a} = ${q}`,
        answer: String(ans),
        choices: mcNumeric(ans, Math.max(range, Math.abs(a) + 2)),
        hint: `Multiply both sides by ${a}.`,
        solution: `x = ${a} · ${q} = ${ans}`,
        check: (s) => Number(s) / a === q,
      };
    }
    return {
      topic: "one-step",
      prompt: `Solve:  ${prompt}`,
      answer: String(x),
      choices: mcNumeric(x, range),
      hint,
      solution: `x = ${x}`,
      check: (s) => Number(s) === x,
    };
  }

  // ─── two-step ─────────────────────────────────────────────
  function twoStep(level) {
    const xRange = [4, 6, 9, 12, 15][level - 1] || 8;
    const aRange = [3, 4, 5, 7, 9][level - 1] || 5;
    const x = rand(-xRange, xRange);
    const a = nz(2, aRange);
    const b = nz(-aRange * 2, aRange * 2);
    const rhs = a * x + b;
    return {
      topic: "two-step",
      prompt: `Solve:  ${ax(a)}${pm(b).trim().startsWith("+") ? " + " + b : " − " + Math.abs(b)} = ${rhs}`,
      answer: String(x),
      choices: mcNumeric(x, aRange + 2),
      hint: `First subtract ${b >= 0 ? b : "(" + b + ")"}, then divide by ${a}.`,
      solution: `${ax(a)} = ${rhs - b}, so x = ${x}`,
      check: (s) => a * Number(s) + b === rhs,
    };
  }

  // ─── like terms ───────────────────────────────────────────
  function likeTerms(level) {
    const r = [4, 6, 9, 12, 15][level - 1] || 8;
    const a = nz(2, r), b = nz(-r, r), c = nz(-r, r), d = nz(-r, r);
    // a*x + b + c*x + d  →  (a+c)x + (b+d)
    const xCoef = a + c;
    const constSum = b + d;
    const expr = `${ax(a)}${pm(b).trim().startsWith("+") ? " + " + b : " − " + Math.abs(b)} + ${ax(c)}${pm(d).trim().startsWith("+") ? " + " + d : " − " + Math.abs(d)}`;
    const ansStr =
      xCoef === 0
        ? String(constSum)
        : constSum === 0
          ? ax(xCoef)
          : `${ax(xCoef)}${pm(constSum).trim().startsWith("+") ? " + " + constSum : " − " + Math.abs(constSum)}`;
    const distractors = [
      xCoef === 0 ? "0" : `${ax(xCoef + 1)} + ${constSum}`,
      `${ax(a + c)} + ${b - d}`,
      `${ax(a - c)} + ${b + d}`,
      `${ax(a * c)} + ${constSum}`,
    ].filter((d) => d !== ansStr);
    return {
      topic: "like-terms",
      prompt: `Simplify:  ${expr}`,
      answer: ansStr,
      choices: mcString(ansStr, distractors),
      hint: "Combine the x-terms, then combine the numbers.",
      solution: `${a}+${c}=${xCoef}, ${b}+${d}=${constSum} → ${ansStr}`,
    };
  }

  // ─── distributive ─────────────────────────────────────────
  function distributive(level) {
    const r = [4, 6, 8, 10, 12][level - 1] || 6;
    const a = nz(2, r);
    const b = nz(-r, r);
    // a(x + b) = ax + ab
    const ansStr = `${ax(a)}${pm(a * b).trim().startsWith("+") ? " + " + a * b : " − " + Math.abs(a * b)}`;
    const distractors = [
      `${ax(a)}${pm(b).trim().startsWith("+") ? " + " + b : " − " + Math.abs(b)}`, // forgot to distribute
      `${ax(a + 1)} + ${a * b}`,
      `${ax(a)} + ${b + a}`,
    ];
    return {
      topic: "distributive",
      prompt: `Expand:  ${a}(x ${b >= 0 ? "+ " + b : "− " + Math.abs(b)})`,
      answer: ansStr,
      choices: mcString(ansStr, distractors),
      hint: `Multiply ${a} by each term inside.`,
      solution: `${a}·x + ${a}·${b} = ${ansStr}`,
    };
  }

  // ─── evaluate ─────────────────────────────────────────────
  function evaluate(level) {
    const r = [4, 6, 8, 10, 12][level - 1] || 6;
    const x = rand(-r, r);
    const a = nz(2, r);
    const b = nz(-r, r);
    const ans = a * x + b;
    return {
      topic: "evaluate",
      prompt: `If x = ${x}, evaluate:  ${ax(a)}${b >= 0 ? " + " + b : " − " + Math.abs(b)}`,
      answer: String(ans),
      choices: mcNumeric(ans, r),
      hint: `Replace x with ${x}, then compute.`,
      solution: `${a}(${x}) ${b >= 0 ? "+ " + b : "− " + Math.abs(b)} = ${ans}`,
      check: (s) => Number(s) === ans,
    };
  }

  // ─── inequalities ─────────────────────────────────────────
  function inequality(level) {
    const r = [4, 6, 8, 12, 15][level - 1] || 8;
    const x = rand(-r, r);
    const a = nz(2, Math.min(5, r));
    const b = nz(-r, r);
    const op = pick([">", "<", "≥", "≤"]);
    const rhs = a * x + b;
    const flipped = a < 0;
    const finalOp = flipped ? { ">": "<", "<": ">", "≥": "≤", "≤": "≥" }[op] : op;
    const ansStr = `x ${finalOp} ${x}`;
    const distractors = [
      `x ${op} ${x}`,
      `x ${finalOp} ${x + 1}`,
      `x ${finalOp} ${rhs}`,
    ].filter((d) => d !== ansStr);
    return {
      topic: "inequality",
      prompt: `Solve:  ${ax(a)}${b >= 0 ? " + " + b : " − " + Math.abs(b)} ${op} ${rhs}`,
      answer: ansStr,
      choices: mcString(ansStr, distractors),
      hint: a < 0 ? "Dividing by a negative flips the inequality!" : `Subtract ${b}, then divide by ${a}.`,
      solution: `${ax(a)} ${op} ${rhs - b}, so ${ansStr}`,
    };
  }

  // ─── slope ────────────────────────────────────────────────
  function slope(level) {
    const r = [3, 5, 7, 9, 12][level - 1] || 6;
    let x1, x2, y1, y2, m;
    let safety = 30;
    do {
      x1 = rand(-r, r); x2 = rand(-r, r); y1 = rand(-r, r); y2 = rand(-r, r);
      if (x1 === x2) continue;
      const num = y2 - y1, den = x2 - x1;
      if (num % den !== 0) continue;
      m = num / den;
      break;
    } while (safety-- > 0);
    if (m === undefined) { x1 = 0; x2 = 1; y1 = 0; y2 = 2; m = 2; }
    return {
      topic: "slope",
      prompt: `Slope through (${x1}, ${y1}) and (${x2}, ${y2})?`,
      answer: String(m),
      choices: mcNumeric(m, 3),
      hint: "slope = (y₂ − y₁) / (x₂ − x₁)",
      solution: `(${y2}−${y1}) / (${x2}−${x1}) = ${m}`,
      check: (s) => Number(s) === m,
    };
  }

  // ─── systems ──────────────────────────────────────────────
  function systems(level) {
    const r = [3, 5, 6, 8, 10][level - 1] || 5;
    const x = rand(-r, r);
    const y = rand(-r, r);
    // a1 x + b1 y = c1, a2 x + b2 y = c2
    const a1 = nz(1, 3), b1 = nz(1, 3);
    const a2 = nz(1, 3), b2 = nz(-3, 3);
    const c1 = a1 * x + b1 * y;
    const c2 = a2 * x + b2 * y;
    const ansStr = `(${x}, ${y})`;
    const distractors = [
      `(${y}, ${x})`,
      `(${x + 1}, ${y})`,
      `(${x}, ${y - 1})`,
      `(${-x}, ${-y})`,
    ];
    return {
      topic: "systems",
      prompt: `Solve:  ${ax(a1)} + ${ax(b1, "y")} = ${c1};  ${ax(a2)}${pm(b2 * 1).trim().startsWith("+") ? " + " + ax(b2, "y") : " − " + ax(Math.abs(b2), "y")} = ${c2}`,
      answer: ansStr,
      choices: mcString(ansStr, distractors),
      hint: "Try elimination — multiply one equation so an x or y cancels.",
      solution: `x = ${x}, y = ${y}`,
    };
  }

  const generators = {
    "one-step": oneStep,
    "two-step": twoStep,
    "like-terms": likeTerms,
    "distributive": distributive,
    "evaluate": evaluate,
    "inequality": inequality,
    "slope": slope,
    "systems": systems,
  };

  const TOPICS = [
    { id: "one-step", name: "ONE-STEP", glyph: "x+a=b", baseLevel: 1 },
    { id: "two-step", name: "TWO-STEP", glyph: "ax+b=c", baseLevel: 2 },
    { id: "like-terms", name: "LIKE TERMS", glyph: "ax+bx", baseLevel: 1 },
    { id: "distributive", name: "DISTRIBUTE", glyph: "a(x+b)", baseLevel: 2 },
    { id: "evaluate", name: "EVALUATE", glyph: "x=?", baseLevel: 1 },
    { id: "inequality", name: "INEQUALITY", glyph: "ax<b", baseLevel: 3 },
    { id: "slope", name: "SLOPE", glyph: "Δy/Δx", baseLevel: 3 },
    { id: "systems", name: "SYSTEMS", glyph: "x,y", baseLevel: 4 },
  ];

  // Defensive verifier — runs after every generation. Catches the kind of bug
  // where a generator's answer doesn't satisfy its own prompt, or the answer
  // isn't even among the multiple-choice tiles.
  function verify(q) {
    if (!q) return { ok: false, reason: "no question" };
    if (!Array.isArray(q.choices) || q.choices.length < 2)
      return { ok: false, reason: "missing choices" };
    if (!q.choices.includes(q.answer))
      return { ok: false, reason: "answer not in choices" };
    // If the generator declared a closed-form check, run it.
    if (typeof q.check === "function") {
      try { if (!q.check(q.answer)) return { ok: false, reason: "answer fails equation" }; }
      catch (e) { return { ok: false, reason: "check threw: " + e.message }; }
    }
    return { ok: true };
  }

  function generate(topicId, level) {
    const fn = generators[topicId] || oneStep;
    const lv = Math.max(1, Math.min(5, level || 1));
    let q, v;
    for (let i = 0; i < 8; i++) {
      q = fn(lv);
      v = verify(q);
      if (v.ok) return q;
      console.warn(`[questions] ${topicId} L${lv} attempt ${i + 1}: ${v.reason}`, q);
    }
    // Last-ditch fallback: a guaranteed-valid one-step problem so play continues.
    console.error(`[questions] failed to generate valid ${topicId} L${lv} after 8 tries; falling back`);
    const x = Math.floor(Math.random() * 10) + 1;
    const b = Math.floor(Math.random() * 5) + 1;
    return {
      topic: topicId,
      prompt: `Solve:  x + ${b} = ${x + b}`,
      answer: String(x),
      choices: mcNumeric(x, 5),
      hint: `Subtract ${b} from both sides.`,
      solution: `x = ${x}`,
    };
  }

  window.AlgebraQuestions = { generate, TOPICS, verify };
})();
