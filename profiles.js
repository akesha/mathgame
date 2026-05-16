// profiles.js — multi-user save data.
// Schema:
//   localStorage.alg_profiles_v2 = [{ id, name, avatar, hi, xp, level, coins,
//                                     created, lastPlayed, plays, perTopic: {} }]
//   localStorage.alg_active_v2   = profile id
// Legacy single-player save (alg_meta) is migrated once on first load.

(function () {
  const KEY = "alg_profiles_v2";
  const ACTIVE = "alg_active_v2";

  const read = () => {
    try { return JSON.parse(localStorage.getItem(KEY) || "[]"); }
    catch { return []; }
  };
  const write = (list) => {
    try { localStorage.setItem(KEY, JSON.stringify(list)); } catch {}
  };

  const newProfile = (name, avatar) => ({
    id: "p_" + Math.random().toString(36).slice(2, 9) + Date.now().toString(36),
    name: (name || "Player").slice(0, 12),
    avatar: avatar || "knight",
    hi: 0, xp: 0, level: 1, coins: 0,
    plays: 0,
    perTopic: {},
    created: Date.now(),
    lastPlayed: Date.now(),
  });

  // One-time migration from old single-save key
  let migrated = false;
  function migrate(list) {
    if (migrated) return list;
    migrated = true;
    if (list.length) return list;
    try {
      const old = JSON.parse(localStorage.getItem("alg_meta") || "null");
      if (old && (old.hi || old.xp || old.coins)) {
        const p = newProfile("Player 1", "knight");
        Object.assign(p, {
          hi: old.hi || 0, xp: old.xp || 0,
          level: old.level || 1, coins: old.coins || 0,
        });
        const next = [p];
        write(next);
        try { localStorage.setItem(ACTIVE, p.id); } catch {}
        return next;
      }
    } catch {}
    return list;
  }

  function list() { return migrate(read()); }

  function get(id) { return list().find(p => p.id === id) || null; }

  function activeId() { try { return localStorage.getItem(ACTIVE); } catch { return null; } }
  function setActive(id) { try { localStorage.setItem(ACTIVE, id || ""); } catch {} }
  function active() {
    const id = activeId();
    const all = list();
    return all.find(p => p.id === id) || all[0] || null;
  }

  function create(name, avatar) {
    const all = list();
    const p = newProfile(name, avatar);
    all.push(p);
    write(all);
    setActive(p.id);
    return p;
  }

  function remove(id) {
    const all = list().filter(p => p.id !== id);
    write(all);
    if (activeId() === id) setActive(all[0]?.id || "");
  }

  function update(id, patch) {
    const all = list();
    const i = all.findIndex(p => p.id === id);
    if (i < 0) return null;
    all[i] = { ...all[i], ...patch, lastPlayed: Date.now() };
    write(all);
    return all[i];
  }

  function rename(id, name) {
    return update(id, { name: (name || "Player").slice(0, 12) });
  }

  // Apply a round result to a profile and return the updated record.
  function applyRound(id, result) {
    const xp = Math.round(result.score / 50);
    const coins = Math.round(result.score / 100) + (result.maxCombo || 0) * 2;
    const p = get(id);
    if (!p) return { profile: null, gain: { xp: 0, coins: 0 } };
    const totalXp = (p.xp || 0) + xp;
    const lv = Math.max(1, Math.floor(totalXp / 200) + 1);
    const perTopic = { ...(p.perTopic || {}) };
    const stats = result.stats?.perTopic || {};
    for (const tid of Object.keys(stats)) {
      const prev = perTopic[tid] || { c: 0, t: 0 };
      perTopic[tid] = { c: prev.c + stats[tid].c, t: prev.t + stats[tid].t };
    }
    const next = update(id, {
      hi: Math.max(p.hi || 0, result.score),
      xp: totalXp, level: lv,
      coins: (p.coins || 0) + coins,
      plays: (p.plays || 0) + 1,
      perTopic,
    });
    return { profile: next, gain: { xp, coins } };
  }

  // Top-N leaderboard across all profiles.
  function leaderboard(n = 5) {
    return list().slice().sort((a, b) => (b.hi || 0) - (a.hi || 0)).slice(0, n);
  }

  window.AlgebraProfiles = {
    list, get, active, activeId, setActive,
    create, remove, rename, update, applyRound, leaderboard,
  };
})();
