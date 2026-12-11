/* Interface de l'organisateur */
(() => {
  let state = Store.load();
  const $ = id => document.getElementById(id);

  /* ---------- outils ---------- */
  const esc = s => String(s).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
  const nameOf = id => (state.participants.find(p => p.id === id) || {}).name || '?';
  const persist = () => { if (!Store.save(state)) toast('⚠️ Sauvegarde impossible dans ce navigateur'); };

  let toastTimer;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 2600);
  }

  function confirmBox(title, text, yesLabel = 'Confirmer') {
    return new Promise(resolve => {
      $('modal-title').textContent = title;
      $('modal-text').textContent = text;
      $('modal-yes').textContent = yesLabel;
      $('modal').hidden = false;
      const done = ok => {
        $('modal').hidden = true;
        $('modal-yes').onclick = $('modal-no').onclick = null;
        resolve(ok);
      };
      $('modal-yes').onclick = () => done(true);
      $('modal-no').onclick = () => done(false);
    });
  }

  function dateLabel(iso) {
    if (!iso) return '';
    const [y, m, d] = iso.split('-').map(Number);
    const txt = new Date(y, m - 1, d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    return txt.charAt(0).toUpperCase() + txt.slice(1);
  }

  function safeFileName(name) {
    return name.normalize('NFC').replace(/[^\p{L}\p{N} ._-]/gu, '').trim() || 'participant';
  }

  /* ---------- neige ---------- */
  (function snow() {
    const box = $('snow');
    for (let i = 0; i < 40; i++) {
      const f = document.createElement('i');
      f.textContent = Math.random() < .5 ? '❄' : '•';
      f.style.left = Math.random() * 100 + '%';
      f.style.fontSize = (8 + Math.random() * 14) + 'px';
      f.style.animationDuration = (7 + Math.random() * 9) + 's';
      f.style.animationDelay = (-Math.random() * 14) + 's';
      f.style.setProperty('--drift', (Math.random() * 80 - 40) + 'px');
      box.appendChild(f);
    }
  })();

  /* ---------- 1. événement ---------- */
  const evFields = { title: 'ev-title', budget: 'ev-budget', date: 'ev-date', note: 'ev-note', message: 'ev-message' };
  Object.entries(evFields).forEach(([key, id]) => {
    $(id).value = state.event[key] || '';
    $(id).addEventListener('input', () => { state.event[key] = $(id).value.trim(); persist(); });
  });

  /* ---------- 2. participants ---------- */
  $('people-form').addEventListener('submit', e => {
    e.preventDefault();
    if (state.draw) return;
    const names = $('people-input').value.split(/[,;\n]+/).map(s => s.trim().replace(/\s+/g, ' ').slice(0, 40)).filter(Boolean);
    const added = [], doublons = [];
    names.forEach(n => {
      const exists = state.participants.some(p => p.name.toLowerCase() === n.toLowerCase())
        || added.some(a => a.toLowerCase() === n.toLowerCase());
      if (exists) doublons.push(n);
      else { state.participants.push({ id: Store.newId(), name: n }); added.push(n); }
    });
    $('people-input').value = '';
    if (doublons.length) toast('Déjà dans la liste : ' + doublons.join(', '));
    persist(); render();
    $('people-input').focus();
  });

  // Coller plusieurs lignes dans le champ
  $('people-input').addEventListener('paste', e => {
    const text = (e.clipboardData || window.clipboardData).getData('text');
    if (/[\n,;]/.test(text)) {
      e.preventDefault();
      $('people-input').value = text;
      $('people-form').requestSubmit();
    }
  });

  $('people-list').addEventListener('click', e => {
    const btn = e.target.closest('[data-del]');
    if (!btn || state.draw) return;
    const id = btn.dataset.del;
    state.participants = state.participants.filter(p => p.id !== id);
    state.exclusions = state.exclusions.filter(([a, b]) => a !== id && b !== id);
    persist(); render();
  });

  /* ---------- 3. exclusions ---------- */
  $('excl-add').addEventListener('click', () => {
    if (state.draw) return;
    const a = $('excl-a').value, b = $('excl-b').value;
    if (!a || !b) return toast('Choisis deux personnes');
    if (a === b) return toast('Choisis deux personnes différentes');
    const exists = state.exclusions.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
    if (exists) return toast('Cette exclusion existe déjà');
    state.exclusions.push([a, b]);
    persist(); render();
  });

  $('excl-list').addEventListener('click', e => {
    const btn = e.target.closest('[data-excl]');
    if (!btn || state.draw) return;
    state.exclusions.splice(Number(btn.dataset.excl), 1);
    persist(); render();
  });

  /* ---------- 4. tirage ---------- */
  $('draw-btn').addEventListener('click', async () => {
    const err = $('draw-error');
    err.hidden = true;
    const ids = state.participants.map(p => p.id);
    const out = Draw.run(ids, state.exclusions);
    if (!out.ok) { err.textContent = out.reason; err.hidden = false; return; }

    const ok = await confirmBox(
      'Lancer le tirage ?',
      `${ids.length} participants. Une fois le tirage fait, la liste est verrouillée. Vérifie que tout le monde est inscrit !`,
      'Lancer 🚨'
    );
    if (!ok) return;

    const key = Store.randomKey();
    const pairs = {};
    Object.entries(out.result).forEach(([g, r]) => { pairs[g] = Store.encode(r, key); });
    state.draw = { at: new Date().toISOString(), key, pairs, sent: {} };
    persist();

    $('overlay').hidden = false;
    $('overlay-text').textContent = 'Tirage en cours…';
    setTimeout(() => { $('overlay-text').textContent = '🎁 C\'est fait ! Personne ne connaît les résultats.'; }, 1600);
    setTimeout(() => { $('overlay').hidden = true; render(); $('sec-draw').scrollIntoView({ behavior: 'smooth' }); }, 3000);
  });

  $('draw-cancel').addEventListener('click', async () => {
    const ok = await confirmBox(
      'Annuler le tirage ?',
      'Les tickets déjà envoyés ne seront plus valables : il faudra refaire le tirage et renvoyer un nouveau ticket à TOUT LE MONDE.',
      'Annuler le tirage'
    );
    if (!ok) return;
    state.draw = null;
    persist(); render();
    toast('Tirage annulé, la liste est de nouveau modifiable');
  });

  function buildTicket(giverId) {
    const receiverId = Store.decode(state.draw.pairs[giverId], state.draw.key);
    const giver = nameOf(giverId);
    const html = Ticket.build({
      giver,
      receiver: nameOf(receiverId),
      title: state.event.title || 'Secret Santa de la caserne',
      budget: state.event.budget,
      dateLabel: dateLabel(state.event.date),
      note: state.event.note
    });
    const fileName = `Secret Santa - ${safeFileName(giver)}.html`;
    return new File([html], fileName, { type: 'text/html' });
  }

  function buildMessage(giverId) {
    const tpl = state.event.message || Store.DEFAULT_MESSAGE;
    const values = {
      'prénom': nameOf(giverId),
      'prenom': nameOf(giverId),
      'événement': state.event.title || 'Secret Santa de la caserne',
      'evenement': state.event.title || 'Secret Santa de la caserne',
      'budget': state.event.budget || '',
      'date': dateLabel(state.event.date).toLowerCase()
    };
    return tpl.split('\n')
      .filter(line => !(line.match(/\{([^}]+)\}/g) || []).some(t => {
        const k = t.slice(1, -1).toLowerCase();
        return k in values && values[k] === '';
      }))
      .map(line => line.replace(/\{([^}]+)\}/g, (t, k) => (k.toLowerCase() in values ? values[k.toLowerCase()] : t)))
      .join('\n');
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      ta.remove();
      return ok;
    }
  }

  const HELP_KEY = 'secretSantaCaserne.hideHelp';
  function helpHidden() {
    try { return localStorage.getItem(HELP_KEY) === '1'; } catch (e) { return false; }
  }
  function showHelp(name, fileName) {
    $('help-name').textContent = '– ' + name;
    $('help-name-2').textContent = name;
    $('help-file').textContent = fileName;
    $('help-hide').checked = false;
    $('help').hidden = false;
  }
  $('help-ok').addEventListener('click', () => {
    if ($('help-hide').checked) { try { localStorage.setItem(HELP_KEY, '1'); } catch (e) { /* rien */ } }
    $('help').hidden = true;
  });

  // Mode d'emploi ouvert tant que le tirage n'est pas fait
  if (!state.draw) $('guide').open = true;

  function download(file) {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url; a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  const isMobile = window.matchMedia('(pointer: coarse)').matches;
  if (isMobile) document.body.classList.add('is-mobile');

  const canShareFiles = (() => {
    try {
      return !!(navigator.canShare && navigator.canShare({ files: [new File(['x'], 't.html', { type: 'text/html' })] }));
    } catch (e) { return false; }
  })();

  $('ticket-list').addEventListener('click', async e => {
    const dl = e.target.closest('[data-dl]');
    const sh = e.target.closest('[data-share]');
    const msg = e.target.closest('[data-msg]');
    if (dl) {
      const file = buildTicket(dl.dataset.dl);
      download(file);
      const copied = await copyText(buildMessage(dl.dataset.dl));
      if (helpHidden()) {
        toast(copied ? '✅ Ticket téléchargé + message copié' : 'Ticket téléchargé (message non copié : utilise 📋)');
      } else {
        showHelp(nameOf(dl.dataset.dl), file.name);
      }
    }
    if (msg) {
      const copied = await copyText(buildMessage(msg.dataset.msg));
      toast(copied ? '📋 Message copié' : '⚠️ Copie impossible dans ce navigateur');
    }
    if (sh) {
      const id = sh.dataset.share;
      const file = buildTicket(id);
      const text = buildMessage(id);
      try { navigator.clipboard.writeText(text).catch(() => {}); } catch (err) { /* rien */ }
      try {
        await navigator.share({ files: [file], text });
        markSent(id, true);
        toast('✅ Envoyé ! Pense à vérifier que le message est parti');
      } catch (err) {
        if (err && err.name !== 'AbortError') {
          download(file);
          toast('Partage impossible : ticket téléchargé, envoie-le à la main');
        }
      }
    }
  });

  $('ticket-list').addEventListener('change', e => {
    const box = e.target.closest('[data-sent]');
    if (box) markSent(box.dataset.sent, box.checked);
  });

  function markSent(id, value) {
    if (value) state.draw.sent[id] = true; else delete state.draw.sent[id];
    persist(); render();
  }

  /* ---------- sauvegarde ---------- */
  $('export-btn').addEventListener('click', () => {
    const blob = new File([JSON.stringify(state, null, 2)], 'secret-santa-sauvegarde.json', { type: 'application/json' });
    download(blob);
    toast('Sauvegarde exportée');
  });

  $('import-input').addEventListener('change', async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data.participants)) throw new Error('format');
      const ok = await confirmBox('Importer cette sauvegarde ?', 'Les données actuelles seront remplacées.', 'Importer');
      if (!ok) return;
      state = Store.sanitize(data);
      persist();
      Object.entries(evFields).forEach(([key, id]) => { $(id).value = state.event[key] || ''; });
      render();
      toast('Sauvegarde importée ✅');
    } catch (err) {
      toast('⚠️ Ce fichier n\'est pas une sauvegarde valide');
    }
  });

  $('reset-btn').addEventListener('click', async () => {
    const ok = await confirmBox('Tout effacer ?', 'Participants, exclusions et tirage seront supprimés de ce navigateur.', 'Tout effacer');
    if (!ok) return;
    state = Store.defaults();
    persist();
    Object.entries(evFields).forEach(([key, id]) => { $(id).value = state.event[key] || ''; });
    render();
  });

  /* ---------- affichage ---------- */
  function render() {
    const locked = !!state.draw;
    const people = state.participants;

    // participants
    $('people-count').textContent = people.length;
    $('people-input').disabled = locked;
    document.querySelector('#people-form .btn').disabled = locked;
    $('people-list').innerHTML = people.length
      ? people.map(p => `<li>${esc(p.name)}${locked ? '' : `<button class="x" data-del="${p.id}" aria-label="Retirer ${esc(p.name)}">×</button>`}</li>`).join('')
      : '<li class="empty" style="border:0;background:none">Personne pour l\'instant</li>';
    document.querySelector('#sec-people .locked-note').hidden = !locked;

    // exclusions
    const options = '<option value="">Choisir…</option>' +
      people.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
    ['excl-a', 'excl-b'].forEach(id => { const v = $(id).value; $(id).innerHTML = options; $(id).value = v; $(id).disabled = locked; });
    $('excl-add').disabled = locked;
    $('excl-list').innerHTML = state.exclusions.length
      ? state.exclusions.map(([a, b], i) => `<li><span>${esc(nameOf(a))} ✕ ${esc(nameOf(b))}</span>${locked ? '' : `<button class="x" data-excl="${i}" aria-label="Supprimer">×</button>`}</li>`).join('')
      : '<li class="empty" style="border:0;background:none">Aucune exclusion</li>';
    document.querySelector('#sec-excl .locked-note').hidden = !locked;

    // tirage
    $('draw-before').hidden = locked;
    $('draw-after').hidden = !locked;
    document.querySelector('.share-hint').hidden = !(canShareFiles && isMobile);
    $('draw-btn').disabled = people.length < 3;
    $('draw-btn').textContent = people.length < 3 ? 'Ajoute au moins 3 participants' : `🚨 Lancer le tirage (${people.length} participants)`;

    if (locked) {
      const at = new Date(state.draw.at);
      $('draw-date').textContent = at.toLocaleDateString('fr-FR') + ' à ' + at.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      const sentCount = people.filter(p => state.draw.sent[p.id]).length;
      $('sent-bar').style.width = (people.length ? sentCount / people.length * 100 : 0) + '%';
      $('sent-label').textContent = sentCount === people.length
        ? `🎉 Les ${people.length} tickets sont envoyés !`
        : `${sentCount} / ${people.length} tickets envoyés`;
      $('ticket-list').innerHTML = people.map(p => {
        const sent = !!state.draw.sent[p.id];
        return `<li class="${sent ? 'sent' : ''}">
          <span class="who">🎅 ${esc(p.name)}</span>
          ${canShareFiles && isMobile
            ? `<button class="btn btn-small" data-share="${p.id}">📤 Envoyer</button>
               <button class="btn btn-small btn-ghost" data-dl="${p.id}" title="Télécharger le ticket">⬇️</button>`
            : `<button class="btn btn-small" data-dl="${p.id}" title="Télécharge le ticket et copie le message">⬇️ Ticket + message</button>
               ${canShareFiles ? `<button class="btn btn-small btn-ghost" data-share="${p.id}">📤 Partager</button>` : ''}`}
          <button class="btn btn-small btn-ghost" data-msg="${p.id}" title="Recopier le message">📋</button>
          <label class="check"><input type="checkbox" data-sent="${p.id}" ${sent ? 'checked' : ''}> envoyé</label>
        </li>`;
      }).join('');
    }
  }

  render();
})();
