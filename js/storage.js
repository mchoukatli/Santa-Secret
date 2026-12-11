/* Sauvegarde dans le navigateur + codage des résultats du tirage */
const Store = (() => {
  const KEY = 'secretSantaCaserne.v1';
  const DEFAULT_MESSAGE = [
    'Salut {prénom} ! 🎅🚒',
    'Voici ton ticket pour le {événement}.',
    'Ouvre le fichier joint et appuie sur le cadeau 🎁 pour découvrir qui tu dois gâter.',
    '💶 Budget : {budget} € maximum',
    '📅 Remise des cadeaux : {date}',
    'Chut, c\'est top secret 🤫'
  ].join('\n');

  function defaults() {
    return {
      event: { title: 'Secret Santa de la caserne', budget: '', date: '', note: '', message: DEFAULT_MESSAGE },
      participants: [],   // { id, name }
      exclusions: [],     // [idA, idB]
      draw: null          // { at, key, pairs: { idDonneur: code }, sent: { id: true } }
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return defaults();
      return sanitize(JSON.parse(raw));
    } catch (e) {
      return defaults();
    }
  }

  function save(state) {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      return false;
    }
  }

  // Vérifie qu'un objet (ex. fichier importé) a la bonne forme
  function sanitize(obj) {
    const base = defaults();
    if (!obj || typeof obj !== 'object') return base;
    if (obj.event && typeof obj.event === 'object') Object.assign(base.event, obj.event);
    if (Array.isArray(obj.participants)) {
      base.participants = obj.participants
        .filter(p => p && typeof p.id === 'string' && typeof p.name === 'string');
    }
    const ids = new Set(base.participants.map(p => p.id));
    if (Array.isArray(obj.exclusions)) {
      base.exclusions = obj.exclusions
        .filter(e => Array.isArray(e) && ids.has(e[0]) && ids.has(e[1]));
    }
    if (obj.draw && typeof obj.draw === 'object' && obj.draw.pairs && obj.draw.key) {
      base.draw = { at: obj.draw.at, key: obj.draw.key, pairs: obj.draw.pairs, sent: obj.draw.sent || {} };
    }
    return base;
  }

  /* Codage simple (XOR + base64) : empêche de lire les résultats par accident
     dans le navigateur ou dans la sauvegarde. */
  function randomKey() {
    const a = new Uint8Array(16);
    crypto.getRandomValues(a);
    return Array.from(a, b => b.toString(16).padStart(2, '0')).join('');
  }

  function encode(text, key) {
    const bytes = new TextEncoder().encode(text);
    let bin = '';
    bytes.forEach((b, i) => { bin += String.fromCharCode(b ^ key.charCodeAt(i % key.length)); });
    return btoa(bin);
  }

  function decode(code, key) {
    const bin = atob(code);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i) ^ key.charCodeAt(i % key.length);
    return new TextDecoder().decode(bytes);
  }

  function newId() {
    return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  return { DEFAULT_MESSAGE, load, save, sanitize, defaults, randomKey, encode, decode, newId };
})();
