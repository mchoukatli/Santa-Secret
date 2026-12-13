/* Fabrique le ticket personnel : un fichier HTML autonome,
   qui s'ouvre sur n'importe quel téléphone, sans connexion. */
const Ticket = (() => {

  const esc = s => String(s).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  // Nom codé (octets inversés + base64) pour qu'il ne soit pas lisible
  // dans un aperçu du fichier avant d'appuyer sur le bouton.
  function hide(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = bytes.length - 1; i >= 0; i--) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  const CSS = `
*{box-sizing:border-box}[hidden]{display:none!important}html{background:#0e1726}
body{margin:0;min-height:100vh;font-family:"Segoe UI",system-ui,-apple-system,Roboto,sans-serif;color:#1d2433;
background:#0e1726 radial-gradient(ellipse at top,#1a2740,#0e1726 70%) no-repeat;display:grid;place-items:center;padding:18px;overflow-x:hidden}
.snow{position:fixed;inset:0;pointer-events:none;overflow:hidden}
.snow i{position:absolute;top:-10px;color:#fff;font-style:normal;opacity:.8;animation:fall linear infinite}
@keyframes fall{to{transform:translate(var(--d,20px),105vh) rotate(180deg)}}
.card{position:relative;background:#fffaf3;border-radius:16px;max-width:420px;width:100%;padding:22px 20px 18px;
border-top:8px solid #c8102e;box-shadow:0 14px 40px rgba(0,0,0,.45);text-align:center}
.stamp{position:absolute;top:14px;right:-6px;transform:rotate(12deg);border:3px solid #c8102e;color:#c8102e;
font-weight:800;font-size:.72rem;letter-spacing:1px;padding:3px 8px;border-radius:6px;background:#fffaf3}
.kicker{margin:0;color:#5b6577;font-weight:600;font-size:.9rem}
h1{margin:4px 0 10px;font-size:1.9rem;color:#c8102e;letter-spacing:.5px}
.for{margin:0;font-size:1.05rem}
.warn{margin:6px 0 0;font-size:.85rem;color:#8f0b20}
.zone{margin:18px 0 8px;min-height:190px;display:grid;place-items:center}
.gift{font-size:84px;line-height:1;background:none;border:0;cursor:pointer;filter:drop-shadow(0 6px 10px rgba(0,0,0,.25))}
.gift.shake{animation:shake .7s ease-in-out}
@keyframes shake{20%{transform:rotate(-12deg)}40%{transform:rotate(10deg)}60%{transform:rotate(-8deg)}80%{transform:rotate(6deg) scale(1.15)}100%{transform:scale(0)}}
.btn{font:inherit;font-weight:800;font-size:1.1rem;border:0;border-radius:12px;padding:13px 20px;background:#c8102e;color:#fff;cursor:pointer;width:100%;margin-top:10px}
.btn:active{transform:scale(.97)}
.result{animation:pop .45s cubic-bezier(.2,1.6,.4,1)}
@keyframes pop{from{transform:scale(.3);opacity:0}}
.result p{margin:0}
.label{color:#5b6577;font-weight:600}
.target{font-size:2.4rem;font-weight:900;color:#1f7a4d;margin:6px 0 4px!important;word-break:break-word}
.link{background:none;border:0;color:#5b6577;text-decoration:underline;cursor:pointer;font:inherit;font-size:.85rem;margin-top:8px}
.infos{list-style:none;padding:12px 0 0;margin:8px 0 0;border-top:2px dashed #eadfce;display:grid;gap:6px;text-align:left}
.infos li{background:#fff;border:2px solid #eadfce;border-radius:10px;padding:8px 10px;font-size:.95rem}
.rules{text-align:left;margin-top:12px;font-size:.9rem;color:#1d2433}
.rules h2{font-size:1rem;margin:0 0 4px;color:#c8102e}
.rules ol{margin:0;padding-left:20px;display:grid;gap:3px}
.conf{position:fixed;top:-30px;font-size:22px;pointer-events:none;animation:conf 2.4s ease-in forwards}
@keyframes conf{to{transform:translate(var(--d,0),110vh) rotate(540deg)}}
.hint{margin:16px 0 0;font-weight:700;color:#c8102e}
.reveal{margin-top:110vh;padding-top:18px;border-top:2px dashed #eadfce}
`;

  const TRUCK = `<svg viewBox="0 0 240 124" width="150" aria-hidden="true">
<g stroke="#b8c0cc" stroke-width="3" stroke-linecap="round"><line x1="26" y1="30" x2="156" y2="30"/><line x1="26" y1="42" x2="156" y2="42"/>
<line x1="36" y1="30" x2="36" y2="42"/><line x1="66" y1="30" x2="66" y2="42"/><line x1="96" y1="30" x2="96" y2="42"/><line x1="126" y1="30" x2="126" y2="42"/></g>
<rect x="18" y="46" width="146" height="50" rx="7" fill="#c8102e"/><path d="M160 96 V58 a10 10 0 0 1 10-10 h24 l26 28 v20 z" fill="#c8102e"/>
<path d="M174 56 h18 l18 20 h-36 z" fill="#a9dcff"/><rect x="18" y="80" width="202" height="6" fill="#fffaf3"/>
<rect x="174" y="40" width="22" height="8" rx="3" fill="#2a7fff"/>
<circle cx="96" cy="68" r="8" fill="none" stroke="#1f7a4d" stroke-width="5"/><circle cx="96" cy="61" r="2.6" fill="#f5b700"/>
<g fill="#1d2433"><circle cx="52" cy="98" r="14"/><circle cx="128" cy="98" r="14"/><circle cx="196" cy="98" r="14"/></g>
<g fill="#b8c0cc"><circle cx="52" cy="98" r="6"/><circle cx="128" cy="98" r="6"/><circle cx="196" cy="98" r="6"/></g></svg>`;

  // Script embarqué dans le ticket (pas de ${...} ici volontairement)
  const SCRIPT = `
(function(){
  var s=document.getElementById('snow');
  for(var i=0;i<28;i++){var f=document.createElement('i');f.textContent=Math.random()<.5?'\\u2744':'\\u2022';
    f.style.left=Math.random()*100+'%';f.style.fontSize=(8+Math.random()*14)+'px';
    f.style.animationDuration=(6+Math.random()*8)+'s';f.style.animationDelay=(-Math.random()*12)+'s';
    f.style.setProperty('--d',(Math.random()*80-40)+'px');s.appendChild(f);}
  function reveal(c){var b=atob(c),a=new Uint8Array(b.length);for(var i=0;i<b.length;i++)a[i]=b.charCodeAt(b.length-1-i);
    return new TextDecoder().decode(a);}
  var gift=document.getElementById('gift'),btn=document.getElementById('btn'),res=document.getElementById('result'),
      tgt=document.getElementById('target'),hideBtn=document.getElementById('hide'),code=document.body.getAttribute('data-c');
  var busy=false;
  function open(){
    if(busy)return;busy=true;btn.hidden=true;gift.classList.add('shake');
    setTimeout(function(){gift.hidden=true;gift.classList.remove('shake');tgt.textContent=reveal(code);res.hidden=false;confetti();busy=false;},700);
  }
  function close(){res.hidden=true;tgt.textContent='';gift.hidden=false;btn.hidden=false;}
  function confetti(){var e=['\\uD83C\\uDF84','\\uD83C\\uDF81','\\u2B50','\\uD83D\\uDE92','\\u2744\\uFE0F','\\uD83C\\uDF85'];
    for(var i=0;i<34;i++){var c=document.createElement('span');c.className='conf';c.textContent=e[i%e.length];
      c.style.left=Math.random()*100+'vw';c.style.animationDelay=(Math.random()*.6)+'s';
      c.style.setProperty('--d',(Math.random()*120-60)+'px');document.body.appendChild(c);
      (function(el){setTimeout(function(){el.remove();},3200);})(c);}}
  gift.addEventListener('click',open);btn.addEventListener('click',open);hideBtn.addEventListener('click',close);
  document.getElementById('js-zone').hidden=false;document.getElementById('fallback').hidden=true;document.getElementById('fallback-hint').hidden=true;
})();`;

  /* d : { giver, receiver, title, budget, dateLabel, note } */
  function build(d) {
    const infos = [];
    if (d.budget !== '' && d.budget != null) infos.push(`<li>💶 <strong>Budget :</strong> ${esc(d.budget)} € maximum</li>`);
    if (d.dateLabel) infos.push(`<li>📅 <strong>Remise des cadeaux :</strong> ${esc(d.dateLabel)}</li>`);
    if (d.note) infos.push(`<li>📝 ${esc(d.note)}</li>`);

    return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ordre de mission – ${esc(d.giver)}</title>
<style>${CSS}</style>
</head>
<body data-c="${hide(d.receiver)}">
<div class="snow" id="snow" aria-hidden="true"></div>
<main class="card">
  <div class="stamp">TOP SECRET</div>
  ${TRUCK}
  <p class="kicker">${esc(d.title)}</p>
  <h1>Ordre de mission</h1>
  <p class="for">Ce ticket est pour <strong>${esc(d.giver)}</strong></p>
  <p class="warn">Tu n'es pas ${esc(d.giver)} ? Ferme ce fichier sans regarder 🤫</p>

  <div class="zone" id="js-zone" hidden>
    <div>
      <button class="gift" id="gift" aria-label="Ouvrir le cadeau">🎁</button>
      <button class="btn" id="btn">🚨 Découvrir ma mission</button>
      <div class="result" id="result" hidden>
        <p class="label">Ta mission : gâter</p>
        <p class="target" id="target"></p>
        <p class="label">🎅 Chut, c'est un secret !</p>
        <button class="link" id="hide">Masquer le nom</button>
      </div>
    </div>
  </div>
  <p class="hint" id="fallback-hint">⬇️ Fais défiler tout en bas pour découvrir ta mission ⬇️</p>

  ${infos.length ? `<ul class="infos">${infos.join('')}</ul>` : ''}

  <div class="rules">
    <h2>Consignes</h2>
    <ol>
      <li>Ne dis à personne qui tu as tiré, même pas à ton binôme.</li>
      <li>Écris le prénom de la personne tirée sur ton cadeau (pas le tien !).</li>
      <li>Dépose-le discrètement sur la table le jour J.</li>
    </ol>
  </div>

  <div class="reveal" id="fallback">
    <p class="label">Ta mission : gâter</p>
    <p class="target">${esc(d.receiver)}</p>
    <p class="label">🎅 Chut, c'est un secret !</p>
  </div>
</main>
<script>${SCRIPT}</script>
</body>
</html>`;
  }

  return { build };
})();
