(() => {
  'use strict';
  const app = document.getElementById('app'), pannello = document.getElementById('pannello');
  const { animali, regole, hot, categorie } = window.Dati;

  // Costruisce elementi. I testi passano sempre da nodi di testo, mai da HTML.
  function h(tag, attr, ...figli) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attr || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'class') e.className = v;
      else if (k === 'value' || k === 'checked' || k === 'disabled') e[k] = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    e.append(...figli.flat(9).filter(x => x != null && x !== false));
    return e;
  }
  const emoji = a => h('span', { class: 'emoji', 'aria-hidden': 'true' }, (animali[a] || ['❔'])[0]);
  const bottone = (testo, fn, classe = '', altro) => h('button', { type: 'button', class: 'btn ' + classe, onclick: fn, ...altro }, testo);

  // ---- memoria del telefono: un posto per ogni stanza ----
  const memoria = {
    posti: {}, ultimo: null,
    carica() { try { Object.assign(this, JSON.parse(localStorage.getItem('colpevole') || '{}')); } catch (e) { /* memoria bloccata */ } },
    salva() { try { localStorage.setItem('colpevole', JSON.stringify({ posti: this.posti, ultimo: this.ultimo })); } catch (e) { /* memoria bloccata */ } },
    metti(codice, dati) { this.posti[codice] = { ...this.posti[codice], ...dati }; this.ultimo = codice; this.salva(); },
    togli(codice) { delete this.posti[codice]; if (this.ultimo === codice) this.ultimo = null; this.salva(); }
  };
  memoria.carica();
  const pulisci = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  const linkStanza = c => location.origin + location.pathname + (c ? '?stanza=' + c : '');
  const indirizzo = c => { try { history.replaceState(null, '', linkStanza(c)); } catch (e) { /* non importante */ } };

  // ---- messaggi e pannelli ----
  let timerMsg;
  function messaggio(testo) {
    const m = document.getElementById('messaggio');
    m.textContent = testo; m.hidden = false;
    clearTimeout(timerMsg); timerMsg = setTimeout(() => { m.hidden = true; }, 5000);
  }
  function guasto(e) {
    const c = e && e.codice;
    messaggio(c === 'PGRST202' || c === '42883' ? 'Il database non è pronto: esegui supabase.sql in Supabase.' : 'Connessione assente: riprova tra un attimo.');
  }
  let primaDelPannello;
  function apri(titolo, ...contenuto) {
    primaDelPannello = document.activeElement;
    pannello.replaceChildren(h('div', { class: 'foglio', role: 'dialog', 'aria-modal': 'true', 'aria-label': titolo },
      h('h2', null, titolo), contenuto, bottone('Chiudi', chiudi, 'secondario')));
    pannello.hidden = false; pannello.querySelector('.foglio .btn').focus({ preventScroll: true });
  }
  function chiudi() { pannello.hidden = true; pannello.replaceChildren(); if (primaDelPannello && primaDelPannello.isConnected) primaDelPannello.focus({ preventScroll: true }); }
  pannello.addEventListener('click', e => { if (e.target === pannello) chiudi(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !pannello.hidden) chiudi(); });

  function mostraRegole() {
    const bere = !stato ? 'due shottini oppure la versione analcolica' : stato.adulti ? 'due shottini oppure la versione analcolica' : 'due shottini analcolici';
    apri('Come si gioca?', h('ol', { class: 'regole' }, regole.map(r => h('li', null, r || `Se non vuole fare la sfida o rispondere, può bere ${bere}.`))),
      h('p', { class: 'forte' }, 'Nessuno è obbligato a bere o a fare una prova. Chi beve non guida.'));
  }

  // ---- schermate ----
  let stato = null, posto = null, schermata = '', cambioSchermata = 0, firma = '', ditoGiu = false, rimandato = null;

  function mostra(nome, ...nodi) {
    if (nome !== schermata) { schermata = nome; cambioSchermata = Date.now(); scrollTo(0, 0); }
    app.dataset.schermata = nome;
    app.replaceChildren(...nodi.flat(9).filter(Boolean));
  }
  // Se la schermata cambia sotto il dito, il secondo tocco non deve premere altro.
  document.addEventListener('click', e => { if (Date.now() - cambioSchermata < 350 && app.contains(e.target)) { e.stopPropagation(); e.preventDefault(); } }, true);
  // Non si ridisegna mentre qualcuno sta premendo: il tocco andrebbe perso.
  addEventListener('pointerdown', () => { ditoGiu = true; });
  const ditoSu = () => setTimeout(() => { ditoGiu = false; if (rimandato) { const f = rimandato; rimandato = null; f(); } }, 60);
  addEventListener('pointerup', ditoSu); addEventListener('pointercancel', ditoSu);

  const testata = (indietro) => h('div', { class: 'testata' }, bottone('‹ Indietro', indietro, 'piccolo'));

  function copertina() {
    const ripiego = h('div', { class: 'copertina' }, h('p', { class: 'brindisi', 'aria-hidden': 'true' }, '🥂'), h('h1', null, 'Chi è il colpevole?'),
      h('p', null, 'Gioco creato da Elisa e Martina per Capodanno'));
    const img = h('img', { class: 'copertina-img', src: 'assets/copertina.webp', width: 1170, height: 1463, decoding: 'sync', alt: 'Chi è il colpevole? Gioco creato da Elisa e Martina per Capodanno' });
    img.addEventListener('error', () => img.replaceWith(ripiego));
    mostra('copertina', img, bottone('Entra nel gioco', () => invito ? entra(invito) : menu(), 'grande'));
  }

  function menu() {
    indirizzo(null);
    const u = memoria.ultimo;
    mostra('menu', h('h1', { class: 'titolo' }, 'Chi è il colpevole?'),
      !Rete.pronta && h('p', { class: 'errore' }, 'Manca il collegamento al database: compila config.js.'),
      u && memoria.posti[u] && bottone('Torna nella stanza ' + u, () => siediti(u), 'grande'),
      bottone('Crea la partita', crea, u ? '' : 'grande', { disabled: !Rete.pronta }),
      bottone('Entra con il codice', () => entra(''), '', { disabled: !Rete.pronta }),
      bottone('Come si gioca?', mostraRegole, 'secondario'));
  }

  // Nome e animale, comuni a chi crea e a chi entra.
  function campiGiocatore(errore) {
    const nome = h('input', { id: 'nome', maxlength: 16, autocomplete: 'off', autocapitalize: 'words', enterkeyhint: 'done', placeholder: 'Il tuo nome', oninput: () => { errore.textContent = ''; } });
    let scelto = null, presi = new Set();
    const griglia = h('div', { class: 'animali', role: 'group', 'aria-label': 'Scegli il tuo animale' });
    const disegna = () => griglia.replaceChildren(...Object.entries(animali).map(([k, [e, n]]) =>
      h('button', { type: 'button', class: 'animale', 'data-animale': k, 'aria-pressed': String(scelto === k), 'aria-label': n + (presi.has(k) ? ', già preso' : ''), disabled: presi.has(k),
        onclick: () => { scelto = k; errore.textContent = ''; disegna(); } }, h('span', { 'aria-hidden': 'true' }, e), h('small', null, presi.has(k) ? 'preso' : n))));
    disegna();
    return {
      nodi: [h('label', { for: 'nome' }, 'Il tuo nome'), nome, h('p', { class: 'etichetta' }, 'Scegli il tuo animale'), griglia],
      occupa(lista) { const n = new Set(lista); if ([...n].join() === [...presi].join()) return; presi = n; if (presi.has(scelto)) scelto = null; disegna(); },
      leggi() {
        const n = nome.value.trim();
        if ([...n].length < 2) { errore.textContent = 'Scrivi un nome da 2 a 16 caratteri.'; nome.focus(); return null; }
        if (!scelto) { errore.textContent = 'Scegli il tuo animale.'; return null; }
        return { p_nome: n, p_animale: scelto };
      }
    };
  }
  async function invia(btn, errore, nome, args) {
    btn.disabled = true; errore.textContent = '';
    try { const r = await Rete.chiama(nome, args); if (!r.ok) errore.textContent = r.messaggio; return r; }
    catch (e) { guasto(e); return null; }
    finally { btn.disabled = false; }
  }

  function crea() {
    const errore = h('p', { class: 'errore', role: 'alert' }), campi = campiGiocatore(errore);
    const livello = h('select', { id: 'hot' }, Object.entries(hot).map(([k, v]) => h('option', { value: k }, v)));
    livello.value = 'ogni_tanto';
    const riquadro = h('div', { hidden: true }, h('label', { for: 'hot' }, 'Domande e prove hot'), livello);
    const adulti = h('input', { type: 'checkbox', id: 'adulti', onchange: () => { riquadro.hidden = !adulti.checked; } });
    const vai = bottone('Crea la partita', async () => {
      const g = campi.leggi(); if (!g) return;
      const r = await invia(vai, errore, 'crea', { ...g, p_adulti: adulti.checked, p_hot: adulti.checked ? livello.value : 'spento' });
      if (r && r.ok) { memoria.metti(r.codice, { token: r.token, pin: r.pin }); siediti(r.codice); }
    }, 'grande');
    mostra('crea', testata(menu), h('h1', null, 'Crea la partita'), campi.nodi,
      h('label', { class: 'spunta' }, adulti, h('span', null, 'Confermo che tutti i partecipanti hanno almeno 18 anni')),
      h('p', { class: 'nota' }, 'Senza conferma: niente livello hot e solo shottini analcolici.'), riquadro, errore, vai);
  }

  let timerAnteprima;
  function entra(codiceIniziale) {
    const errore = h('p', { class: 'errore', role: 'alert' }), campi = campiGiocatore(errore), extra = h('div', { class: 'pila' });
    const codice = h('input', { id: 'codice', class: 'codice-campo', maxlength: 8, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'ABCDE', value: codiceIniziale || '' });
    const guarda = async () => {
      clearTimeout(timerAnteprima);
      const c = pulisci(codice.value);
      if (c.length === 5) {
        try {
          const r = await Rete.chiama('anteprima', { p_codice: c });
          if (!codice.isConnected || pulisci(codice.value) !== c) return;
          if (r.ok) campi.occupa(r.animali_presi); else errore.textContent = r.messaggio;
        } catch (e) { /* si riprova tra poco */ }
      }
      if (codice.isConnected) timerAnteprima = setTimeout(guarda, 4000);
    };
    codice.addEventListener('input', () => { codice.value = pulisci(codice.value); errore.textContent = ''; extra.replaceChildren(); guarda(); });
    const vai = bottone('Entra', async () => {
      const c = pulisci(codice.value);
      if (c.length !== 5) { errore.textContent = 'Il codice ha 5 caratteri.'; codice.focus(); return; }
      const g = campi.leggi(); if (!g) return;
      extra.replaceChildren();
      const r = await invia(vai, errore, 'entra', { p_codice: c, ...g });
      if (!r) return;
      if (r.ok) { memoria.metti(r.codice, { token: r.token }); return siediti(r.codice); }
      if (r.errore === 'ANIMALE_PRESO') guarda();
      if (r.errore === 'NOME_PRESO' && r.rientro_possibile) {
        const sono = bottone('Sono io, fammi rientrare', async () => {
          const q = await invia(sono, errore, 'chiedi_rientro', { p_codice: c, p_nome: g.p_nome });
          if (q && q.ok) { memoria.metti(q.codice, { token: q.token }); siediti(q.codice); }
          else if (q && q.errore === 'SEI_HOST') recupera(c);
        });
        extra.replaceChildren(h('p', null, `«${g.p_nome}» risulta scollegato. Sei tu?`), sono);
      }
    }, 'grande');
    mostra('entra', testata(menu), h('h1', null, 'Entra nella stanza'), h('label', { for: 'codice' }, 'Codice della stanza'), codice, campi.nodi, errore, extra, vai,
      bottone('Sono l\'host e ho il PIN', () => recupera(pulisci(codice.value)), 'secondario'));
    guarda();
  }

  function recupera(c) {
    const errore = h('p', { class: 'errore', role: 'alert' });
    const codice = h('input', { id: 'codice', class: 'codice-campo', maxlength: 8, autocomplete: 'off', autocapitalize: 'characters', value: c || '' });
    const pin = h('input', { id: 'pin', class: 'codice-campo', inputmode: 'numeric', maxlength: 6, autocomplete: 'off' });
    const vai = bottone('Riprendi il comando', async () => {
      const k = pulisci(codice.value), mio = memoria.posti[k];
      const r = await invia(vai, errore, 'recupera_host', { p_codice: k, p_pin: pin.value, p_token: mio ? mio.token : null });
      if (r && r.ok) { memoria.metti(r.codice, { token: r.token, pin: pin.value }); siediti(r.codice); }
    }, 'grande');
    mostra('recupera', testata(() => entra(c)), h('h1', null, 'Riprendi il comando'), h('label', { for: 'codice' }, 'Codice della stanza'), codice, h('label', { for: 'pin' }, 'PIN di recupero'), pin, errore, vai);
  }

  // ---- dentro la stanza ----
  function siediti(codice) {
    clearTimeout(timerAnteprima); codice = pulisci(codice);
    posto = codice; stato = null; firma = ''; suspense = { turno: null, fino: 0 };
    memoria.ultimo = codice; memoria.salva(); indirizzo(codice);
    mostra('carico', h('p', { class: 'attesa' }, 'Entro nella stanza ' + codice + '…'), bottone('Torna al menu', esci, 'secondario'));
    Rete.segui(memoria.posti[codice].token, ricevi, inLinea);
    tieniAcceso();
  }
  function esci() { Rete.lascia(); posto = stato = null; inLinea(true); menu(); }
  function inLinea(si) { document.getElementById('avviso-rete').hidden = si; }

  let suspense = { turno: null, fino: 0 }, timerSuspense, chiestoPin = false;
  function ricevi(s) {
    if (!s.ok) {
      const c = posto; memoria.togli(c); Rete.lascia(); posto = stato = null; chiudi(); indirizzo(null);
      return mostra('fuori', h('h1', null, 'Non sei più nella stanza ' + c), h('p', null, s.messaggio),
        bottone('Entra di nuovo', () => entra(c), 'grande'), bottone('Torna al menu', menu, 'secondario'));
    }
    if (s.fase === 'scelta' && suspense.turno !== s.turno) {
      const durata = s.risultato.sorte ? 5000 : 3000;
      suspense = { turno: s.turno, fino: Date.now() + durata - s.verdetto_ms };
    }
    stato = s; ridisegna();
    if (s.host && !s.host.ha_pin && !chiestoPin) {
      chiestoPin = true;
      Rete.insisti('nuovo_pin', { p_token: memoria.posti[posto].token })
        .then(r => { if (r.ok) { memoria.metti(posto, { pin: r.pin }); firma = ''; ridisegna(); } }).catch(() => {}).finally(() => { chiestoPin = false; });
    }
  }

  function ridisegna() {
    if (!stato) return;
    if (ditoGiu) { rimandato = ridisegna; return; }
    const attesa = stato.fase === 'scelta' ? suspense.fino - Date.now() : 0;
    clearTimeout(timerSuspense);
    if (attesa > 0) timerSuspense = setTimeout(ridisegna, attesa + 20);
    const { ora, versione, verdetto_ms, ...visibile } = stato;
    const f = JSON.stringify([visibile, attesa > 0, votoInCorso, occupato, inRivelazione()]);
    if (f === firma) return;
    firma = f;
    const [nome, ...nodi] = disegna(attesa > 0);
    mostra(nome, nodi);
  }
  const inRivelazione = () => memoria.posti[posto] && memoria.posti[posto].pin;

  // Manda un'azione, blocca i pulsanti finché il server risponde, poi rilegge lo stato.
  let occupato = false, votoInCorso = null;
  async function azione(nome, args) {
    if (occupato) return;
    occupato = true; ridisegna();
    try {
      const r = await Rete.insisti(nome, { p_token: memoria.posti[posto].token, ...args });
      if (!r.ok) messaggio(r.messaggio);
    } catch (e) { guasto(e); }
    occupato = false; ridisegna(); Rete.aggiorna('azione');
  }
  async function vota(id) {
    if (votoInCorso) return;
    const s = stato; votoInCorso = id; ridisegna();
    try {
      const r = await Rete.insisti('vota', { p_token: memoria.posti[posto].token, p_turno: s.turno, p_fase: s.fase, p_votato: id }, 6);
      if (r.ok) { if (stato === s) s.voto.mio = id; } else messaggio(r.messaggio);
    } catch (e) { messaggio('Voto NON inviato: connessione assente. Tocca di nuovo.'); }
    votoInCorso = null; ridisegna(); Rete.aggiorna('azione');
  }

  const chi = id => stato.giocatori.find(g => g.id === id) || { nome: '…', animale: '' };
  const persona = g => h('span', { class: 'persona' }, emoji(g.animale), h('b', null, g.nome));
  const tasto = (testo, nome, args, classe = 'grande', bloccato) => bottone(testo, () => azione(nome, args), classe, { disabled: occupato || bloccato });

  function barra() {
    return h('div', { class: 'barra' }, h('span', null, `Stanza ${stato.codice}` + (stato.turno ? ` · turno ${stato.turno}` : '')),
      h('span', null, bottone('Regole', mostraRegole, 'piccolo'), bottone('Opzioni', opzioni, 'piccolo')));
  }

  function opzioni() {
    const io = stato.io;
    const voce = (testo, nota, campo, chiave) => h('label', { class: 'spunta' }, h('input', { type: 'checkbox', checked: io[campo], onchange: async e => {
      const c = e.target; c.disabled = true;
      try { const r = await Rete.insisti('preferenze', { p_token: memoria.posti[posto].token, [chiave]: c.checked, [chiave === 'p_no_hot' ? 'p_no_alcol' : 'p_no_hot']: null }); if (!r.ok) throw r; }
      catch (x) { c.checked = !c.checked; messaggio('Scelta non salvata: riprova.'); }
      c.disabled = false; Rete.aggiorna('azione');
    } }), h('span', null, testo, h('small', null, nota)));
    apri('Opzioni', stato.adulti && voce('Gioco senza alcol', 'Lo sai solo tu: gli altri vedono solo che hai scelto di bere.', 'no_alcol', 'p_no_alcol'),
      stato.adulti && voce('Niente prove hot per me', 'Lo sai solo tu.', 'no_hot', 'p_no_hot'),
      bottone('Invita qualcuno', () => apri('Invita', invitoNodi()), ''),
      bottone('Torna al menu (il posto resta tuo)', () => { chiudi(); esci(); }, 'secondario'));
  }

  function qr(testo) {
    const q = qrcode(0, 'M'); q.addData(testo); q.make();
    const n = q.getModuleCount(), ns = 'http://www.w3.org/2000/svg';
    let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
    const svg = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
    svg.setAttribute('viewBox', `-4 -4 ${n + 8} ${n + 8}`); svg.setAttribute('class', 'qr'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'QR per entrare nella stanza');
    p.setAttribute('d', d); svg.append(p); return svg;
  }
  async function copia(link) {
    try { await navigator.clipboard.writeText(link); messaggio('Link copiato.'); }
    catch (e) { apri('Copia il link', h('input', { value: link, readonly: true, onfocus: x => x.target.select() })); }
  }
  function invitoNodi() {
    const link = linkStanza(stato.codice);
    return [h('p', { class: 'codice', 'aria-label': 'Codice ' + stato.codice.split('').join(' ') }, stato.codice), qr(link),
      h('div', { class: 'coppia' }, bottone('Copia link', () => copia(link)),
        navigator.share && bottone('Condividi', () => navigator.share({ title: 'Chi è il colpevole?', text: `Entra nella stanza ${stato.codice}`, url: link }).catch(() => {})))];
  }

  function disegna(sospeso) {
    const s = stato;
    if (s.attesa_rientro) return ['rientro', h('h1', null, 'Richiesta inviata'), h('p', { class: 'attesa' }, 'Chiedi all\'host di approvare il tuo rientro dal suo telefono.'), bottone('Annulla', () => { memoria.togli(posto); esci(); }, 'secondario')];
    const io = s.io, H = io.host, sopra = [barra(), H && richiesteHost()];

    if (s.stato === 'attesa') return ['sala', sopra, h('h1', null, 'Sala d\'attesa'), invitoNodi(),
      H && inRivelazione() && h('div', { class: 'riquadro pin' }, h('p', null, 'PIN di recupero: ', h('b', { class: 'numero-pin' }, memoria.posti[posto].pin)),
        h('p', { class: 'nota' }, 'Fai subito uno screenshot e non mostrarlo: serve a riprendere il comando da un altro telefono.')),
      h('h2', null, `Giocatori: ${s.giocatori.length}`),
      h('ul', { class: 'elenco' }, s.giocatori.map(g => h('li', { class: g.collegato ? '' : 'via' }, persona(g), h('small', null, [g.host && 'host', g.id === io.id && 'tu', !g.collegato && 'scollegato'].filter(Boolean).join(' · '))))),
      H ? [tasto('Inizia la partita', 'avvia', {}, 'grande', s.giocatori.length < 3), s.giocatori.length < 3 && h('p', { class: 'nota' }, 'Servono almeno 3 giocatori.')]
        : h('p', { class: 'attesa' }, 'Aspetta: l\'host sta per iniziare.')];

    if (s.stato === 'finita') return ['finita', h('h1', null, 'Partita finita'), h('p', null, 'Grazie per aver giocato!'), bottone('Torna al menu', esci, 'secondario')];
    if (!io.gioca) return ['aspetta', sopra, h('h1', null, 'Sei dentro!'), h('p', { class: 'attesa' }, 'Giochi dal prossimo turno. Intanto ascolta gli altri.')];

    const salta = H && tasto('Salta questa domanda', 'salta_domanda', { p_turno: s.turno, p_fase: s.fase }, 'secondario');

    if (s.fase === 'lettura') {
      const l = chi(s.lettore_id);
      if (s.lettore_id === io.id) return ['leggi', sopra, h('p', { class: 'istruzione' }, 'Leggila ad alta voce'),
        s.domanda ? h('p', { class: 'domanda' }, s.domanda) : h('p', { class: 'attesa' }, 'Le domande sono finite: tocca all\'host rimescolarle.'),
        tasto('L\'ho letta', 'ho_letto', { p_turno: s.turno }, 'grande', !s.domanda), salta];
      return ['ascolta', sopra, h('div', { class: 'centro' }, h('div', { class: 'gigante' }, emoji(l.animale)), h('h1', null, 'Ascoltate ' + l.nome)),
        H && !s.host.da_rimescolare && [h('p', { class: 'nota' }, `Se ${l.nome} ha letto ma non risponde:`), tasto('Domanda letta, apri il voto', 'ho_letto', { p_turno: s.turno }, '')], salta];
    }

    if (s.fase === 'voto' || s.fase === 'spareggio') {
      const v = s.voto, lista = s.giocatori.filter(g => g.gioca && (!v.candidati || v.candidati.includes(g.id))), tutti = v.votati >= v.totale;
      return ['vota-' + s.fase, sopra, s.fase === 'spareggio' && h('p', { class: 'riquadro' }, 'Pareggio! Si rivota solo tra loro.'),
        h('p', { class: 'domanda media' }, s.domanda), h('p', { class: 'istruzione' }, v.mio ? 'Voto registrato. Puoi ancora cambiarlo.' : 'Vota in segreto: tocca una persona'),
        h('div', { class: 'voti' }, lista.map(g => h('button', { type: 'button', class: 'voto' + (votoInCorso === g.id ? ' invio' : ''), 'data-id': g.id, 'aria-pressed': String((votoInCorso || v.mio) === g.id), disabled: !!votoInCorso, onclick: () => vota(g.id) },
          emoji(g.animale), h('b', null, g.nome), h('small', null, votoInCorso === g.id ? 'invio…' : v.mio === g.id ? 'il tuo voto' : g.id === io.id ? 'tu' : '\u00a0')))),
        h('p', { class: 'conta', role: 'status' }, `Hanno votato ${v.votati} su ${v.totale}`),
        H ? [tutti && h('p', { class: 'riquadro forte' }, 'Hanno votato tutti!'), tasto('Chiudi la votazione', 'chiudi_voto', { p_turno: s.turno, p_fase: s.fase }, tutti ? 'grande' : '', !v.votati), salta]
          : v.mio && h('p', { class: 'attesa' }, 'Aspetta che l\'host chiuda la votazione.')];
    }

    // scelta, prova, fine
    const c = s.colpevole, mio = c.id === io.id;
    if (sospeso) return ['suspense', h('div', { class: 'centro' }, s.risultato.sorte && h('p', null, 'Ancora pari: decide la sorte…'), h('h1', { class: 'battito' }, 'Il colpevole è…'))];
    const conta = nome => s.risultato[nome] && h('ul', { class: 'elenco conti' }, s.risultato[nome].map(r => h('li', { class: r.id === c.id ? 'primo' : '' }, persona(r), h('span', null, r.voti === 1 ? '1 voto' : r.voti + ' voti'))));
    const conti = [s.risultato.spareggio && [h('h2', null, s.risultato.sorte ? 'Spareggio, poi la sorte' : 'Spareggio'), conta('spareggio')], h('h2', null, 'Voti ricevuti'), conta('voto')];
    const annuncio = h('div', { class: 'centro' }, h('p', null, 'Il colpevole è…'), h('div', { class: 'gigante' }, emoji(c.animale)), h('h1', { class: 'colpevole' }, c.nome));
    const passo = tasto('Passo', 'decidi', { p_turno: s.turno, p_scelta: 'passo' }, 'secondario');

    if (s.fase === 'scelta') return ['scelta', sopra, annuncio,
      mio ? [h('p', { class: 'istruzione' }, 'Tocca a te: scegli. Non si torna indietro.'), h('div', { class: 'quadri tre' },
        [['storia', '🎭', 'Racconta una storia divertente'], ['sfida', '🔥', 'Fai una sfida'], ['scomoda', '🫣', 'Rispondi a una domanda scomoda']].map(([k, e, t]) =>
          h('button', { type: 'button', class: 'quadro', 'data-scelta': k, disabled: occupato, onclick: () => azione('scegli', { p_turno: s.turno, p_categoria: k }) }, h('span', { 'aria-hidden': 'true' }, e), t))), passo]
        : h('p', { class: 'attesa' }, `${c.nome} sta scegliendo…`), conti];

    if (s.fase === 'prova') {
      if (!mio) return ['prova-altri', sopra, h('div', { class: 'centro' }, h('div', { class: 'gigante' }, emoji(c.animale)), h('p', { class: 'attesa' }, `${c.nome} ha scelto «${categorie[s.categoria]}» e sta decidendo…`))];
      const bevi = `Se non vuoi ${s.categoria === 'sfida' ? 'fare la sfida' : 'rispondere'}, bevi due shottini${s.alcolica ? '' : ' analcolici'}`;
      return ['prova', sopra, h('p', { class: 'istruzione' }, 'Scegli uno dei due'), h('div', { class: 'quadri due' },
        h('button', { type: 'button', class: 'quadro lungo', 'data-scelta': 'prova', disabled: occupato || !s.prova, onclick: () => azione('decidi', { p_turno: s.turno, p_scelta: 'prova' }) }, s.prova || 'Lista finita: tocca all\'host rimescolarla.'),
        h('button', { type: 'button', class: 'quadro lungo', 'data-scelta': 'bere', disabled: occupato, onclick: () => azione('decidi', { p_turno: s.turno, p_scelta: 'bere' }) }, bevi)), passo];
    }

    const esiti = {
      storia: () => [h('p', { class: 'istruzione' }, mio ? 'Tocca a te' : c.nome + ' racconta'), h('p', { class: 'domanda' }, 'Racconta la tua storia divertente')],
      sfida: () => [h('p', { class: 'istruzione' }, c.nome + ' accetta la sfida'), h('p', { class: 'domanda' }, s.prova)],
      scomoda: () => [h('p', { class: 'istruzione' }, c.nome + ' risponde alla domanda'), h('p', { class: 'domanda' }, s.prova)],
      bere: () => [h('p', { class: 'domanda' }, c.nome + ' ha scelto di bere'), mio && h('p', { class: 'riquadro' }, s.alcolica ? 'Per te: due shottini.' : 'Per te: due shottini analcolici.')],
      passo: () => h('p', { class: 'domanda' }, c.nome + ' dice: Passo')
    };
    return ['fine', sopra, h('div', { class: 'centro' }, h('div', { class: 'gigante' }, emoji(c.animale))), esiti[s.esito](),
      mio && ['storia', 'sfida', 'scomoda'].includes(s.esito) && passo,
      H ? tasto('Prossima domanda', 'prossima', { p_turno: s.turno }) : h('p', { class: 'attesa' }, 'Poi l\'host passa alla prossima domanda.'), conti];
  }

  function richiesteHost() {
    const q = stato.host;
    return [q.rientri.map(r => h('div', { class: 'riquadro' }, h('p', null, persona(r), ' chiede di rientrare da un altro telefono. È davvero questa persona?'),
        h('div', { class: 'coppia' }, tasto('Sì, fai rientrare', 'rispondi_rientro', { p_richiesta: r.id, p_accetta: true }, ''), tasto('No', 'rispondi_rientro', { p_richiesta: r.id, p_accetta: false }, 'secondario')))),
      q.da_rimescolare && h('div', { class: 'riquadro' }, h('p', null, `${{ domanda: 'Le domande sono finite', sfida: 'Le sfide sono finite', scomoda: 'Le domande scomode sono finite' }[q.da_rimescolare]}. Rimescolandole potranno ripetersi.`),
        tasto('Rimescola e continua', 'rimescola', { p_categoria: q.da_rimescolare }))];
  }

  // ---- schermo acceso ----
  let blocco = null;
  async function tieniAcceso() {
    if (!('wakeLock' in navigator) || !posto || document.visibilityState !== 'visible' || (blocco && !blocco.released)) return;
    try { blocco = await navigator.wakeLock.request('screen'); } catch (e) { /* non supportato o batteria scarica */ }
  }
  document.addEventListener('visibilitychange', tieniAcceso);
  document.addEventListener('click', tieniAcceso);

  // ---- avvio ----
  const invito = pulisci(new URLSearchParams(location.search).get('stanza'));
  if (Rete.pronta && invito && memoria.posti[invito]) siediti(invito); else copertina();
})();
