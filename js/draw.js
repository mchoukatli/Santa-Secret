/* Algorithme du tirage au sort
   Règles : on ne se tire pas soi-même, on respecte les exclusions,
   et on évite si possible que deux personnes se tirent mutuellement. */
const Draw = (() => {

  function rand() {
    const u = new Uint32Array(1);
    crypto.getRandomValues(u);
    return u[0] / 4294967296;
  }

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function bannedSet(exclusions) {
    const s = new Set();
    exclusions.forEach(([a, b]) => { s.add(a + '|' + b); s.add(b + '|' + a); });
    return s;
  }

  function isValid(ids, result, banned, avoidMutual) {
    return ids.every(g => {
      const r = result[g];
      if (r === g || banned.has(g + '|' + r)) return false;
      if (avoidMutual && result[r] === g) return false;
      return true;
    });
  }

  // 1) Tirage "pur" : on mélange jusqu'à tomber sur une combinaison valide
  //    (chaque combinaison valide a exactement la même chance de sortir).
  function rejection(ids, banned, avoidMutual, tries) {
    for (let t = 0; t < tries; t++) {
      const receivers = shuffle(ids.slice());
      const result = {};
      ids.forEach((g, i) => { result[g] = receivers[i]; });
      if (isValid(ids, result, banned, avoidMutual)) return result;
    }
    return null;
  }

  // 2) Secours si beaucoup d'exclusions : recherche avec retour arrière
  function backtrack(ids, banned, avoidMutual) {
    const options = {};
    ids.forEach(g => { options[g] = ids.filter(r => r !== g && !banned.has(g + '|' + r)); });
    const givers = shuffle(ids.slice()).sort((a, b) => options[a].length - options[b].length);
    const result = {};
    const taken = new Set();
    let steps = 0;

    function step(k) {
      if (++steps > 300000) return false;
      if (k === givers.length) return true;
      const g = givers[k];
      for (const r of shuffle(options[g].slice())) {
        if (taken.has(r)) continue;
        if (avoidMutual && result[r] === g) continue;
        result[g] = r; taken.add(r);
        if (step(k + 1)) return true;
        delete result[g]; taken.delete(r);
      }
      return false;
    }
    return step(0) ? result : null;
  }

  /* ids : liste des id participants ; exclusions : [[idA, idB], ...]
     Renvoie { ok: true, result } ou { ok: false, reason } */
  function run(ids, exclusions) {
    if (ids.length < 3) return { ok: false, reason: 'Il faut au moins 3 participants.' };
    const banned = bannedSet(exclusions);
    const result =
      rejection(ids, banned, true, 20000) ||
      backtrack(ids, banned, true) ||
      rejection(ids, banned, false, 20000) ||
      backtrack(ids, banned, false);
    if (!result) {
      return { ok: false, reason: 'Impossible de faire un tirage avec ces exclusions. Retire-en quelques-unes et réessaie.' };
    }
    return { ok: true, result };
  }

  return { run };
})();
