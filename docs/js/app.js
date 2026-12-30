(() => {
  'use strict';
  const app = document.getElementById('app'), pannello = document.getElementById('pannello');
  const { animali, regole, hot, categorie, titoli = [] } = window.Dati;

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
  let primaDelPannello, cambioPannello = 0, vivo = null, firmaVivo = '';
  function apri(titolo, ...contenuto) {
    if (pannello.hidden) primaDelPannello = document.activeElement;
    vivo = null; cambioPannello = Date.now();
    pannello.replaceChildren(h('div', { class: 'foglio', role: 'dialog', 'aria-modal': 'true', 'aria-label': titolo },
      h('h2', null, titolo), contenuto, bottone('Chiudi', chiudi, 'secondario')));
    pannello.hidden = false; pannello.querySelector('.foglio .btn').focus({ preventScroll: true });
  }
  function chiudi() { vivo = null; pannello.hidden = true; pannello.replaceChildren(); if (primaDelPannello && primaDelPannello.isConnected) primaDelPannello.focus({ preventScroll: true }); }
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
  document.addEventListener('click', e => { if ((Date.now() - cambioSchermata < 350 && app.contains(e.target)) || (Date.now() - cambioPannello < 350 && pannello.contains(e.target))) { e.stopPropagation(); e.preventDefault(); } }, true);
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
      bottone('Come si gioca?', mostraRegole, 'secondario'), bottone('Colori e suoni', aspetto, 'secondario'));
  }

  // Tema, suoni e vibrazione: valgono solo su questo telefono.
  function aspetto() {
    const { temi, gusti, imposta, suona, vibra } = Effetti;
    const tasti = Object.entries(temi).map(([k, [nome]]) => h('button', { type: 'button', class: 'tema', 'data-tema': k, 'aria-pressed': String(gusti.tema === k),
      onclick: () => { imposta('tema', k); for (const t of tasti) t.setAttribute('aria-pressed', String(t.dataset.tema === k)); } }, h('span', { class: 'campione', 'aria-hidden': 'true' }), nome));
    const spunta = (nome, testo) => h('label', { class: 'spunta' }, h('input', { type: 'checkbox', id: nome, checked: gusti[nome], onchange: e => { imposta(nome, e.target.checked); if (e.target.checked) setTimeout(() => suona('esito'), 150); } }), h('span', null, testo));
    apri('Colori e suoni', h('p', { class: 'nota' }, 'Cambiano solo sul tuo telefono.'), h('div', { class: 'temi', role: 'group', 'aria-label': 'Scegli il colore' }, tasti),
      spunta('suoni', 'Suoni'), vibra && spunta('vibrazione', 'Vibrazione'));
  }

  // Nome e animale, comuni a chi crea e a chi entra.
  function campiGiocatore(errore) {
    const nome = h('input', { id: 'nome', maxlength: 16, autocomplete: 'off', autocapitalize: 'words', enterkeyhint: 'done', placeholder: 'Il tuo nome', oninput: () => { errore.textContent = ''; } });
    let scelto = null, presi = new Set();
    const griglia = h('div', { class: 'animali', role: 'group', 'aria-label': 'Scegli il tuo animale' });
    // I pulsanti restano sempre gli stessi: ricrearli farebbe perdere il tocco di chi sta scegliendo.
    const tasti = Object.entries(animali).map(([k, [e, n]]) => {
      const nota = h('small', null, n);
      return { k, n, nota, b: h('button', { type: 'button', class: 'animale', 'data-animale': k, onclick: () => { scelto = k; errore.textContent = ''; disegna(); } }, h('span', { 'aria-hidden': 'true' }, e), nota) };
    });
    const disegna = () => {
      for (const { k, n, nota, b } of tasti) {
        const preso = presi.has(k);
        b.disabled = preso; b.setAttribute('aria-pressed', String(scelto === k)); b.setAttribute('aria-label', n + (preso ? ', già preso' : '')); nota.textContent = preso ? 'preso' : n;
      }
    };
    griglia.append(...tasti.map(t => t.b));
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
    posto = codice; stato = null; firma = ''; primo = undefined; suspense = { turno: null, fino: 0 };
    memoria.ultimo = codice; memoria.salva(); indirizzo(codice);
    mostra('carico', h('p', { class: 'attesa' }, 'Entro nella stanza ' + codice + '…'), bottone('Torna al menu', esci, 'secondario'));
    senza.riprendi(); // se la pagina è stata ricaricata durante la partita senza internet
    Rete.segui(memoria.posti[codice].token, ricevi, inLinea);
    tieniAcceso();
  }
  function esci() { Brindisi.chiudi(); senza.ferma(); zitto(); Rete.lascia(); posto = stato = null; inLinea(true); menu(); }
  let reteOk = true;
  function inLinea(si) {
    const avviso = document.getElementById('avviso-rete');
    avviso.hidden = si || senza.attiva();
    avviso.textContent = !si && stato && stato.host && haScorta() ? 'Riconnessione… Se non torna: Host → Continua senza internet' : 'Riconnessione…';
    if (reteOk === si) return;
    reteOk = si; if (senza.attiva()) senza.disegna(); else ridisegna();
  }

  // ---- partita senza internet, dal telefono dell'host ----
  const haScorta = () => !!(memoria.posti[posto] && memoria.posti[posto].scorta);
  const senza = Emergenza({ h, bottone, emoji, mostra, categorie, regole: mostraRegole, posto: () => memoria.posti[posto], salva: () => memoria.salva(),
    inLinea: () => reteOk, ditoGiu: () => ditoGiu, rimanda: f => { rimandato = f; },
    uscita() { inLinea(reteOk); if (!stato) return siediti(posto); firma = ''; ridisegna(); } });
  // Appena la partita è in corso l'host mette da parte la scorta; se non riesce riprova dopo mezzo minuto.
  let scortaDopo = 0;
  function prendiScorta(s) {
    if (!s.host || s.stato !== 'gioco' || haScorta() || Date.now() < scortaDopo) return;
    const c = posto; scortaDopo = Date.now() + 30000;
    Rete.chiama('scorta', { p_token: memoria.posti[c].token }).then(r => {
      if (!r.ok || !r.scorta.length || !memoria.posti[c]) return;
      memoria.posti[c].scorta = { voci: r.scorta, usate: [] }; memoria.salva(); ridisegna();
    }).catch(() => {});
  }

  let suspense = { turno: null, fino: 0 }, timerSuspense, chiestoPin = false;
  function ricevi(s) {
    if (!s.ok) {
      const c = posto; Brindisi.chiudi(); senza.ferma(); zitto(); memoria.togli(c); Rete.lascia(); posto = stato = null; chiudi(); indirizzo(null);
      return mostra('fuori', h('h1', null, 'Non sei più nella stanza ' + c), h('p', null, s.messaggio),
        bottone('Entra di nuovo', () => entra(c), 'grande'), bottone('Torna al menu', menu, 'secondario'));
    }
    brinda(s);
    if (s.fase === 'scelta' && suspense.turno !== s.turno) {
      const durata = s.risultato.sorte ? 5000 : 3000;
      suspense = { turno: s.turno, fino: Date.now() + durata - s.verdetto_ms };
    }
    // chi non è più host non tiene il vecchio PIN
    if (s.io && !s.io.host && memoria.posti[posto].pin) { delete memoria.posti[posto].pin; memoria.salva(); }
    if (s.io && !s.io.host && (haScorta() || senza.attiva())) {
      if (senza.attiva()) { senza.ferma(); firma = ''; messaggio('Ora l\'host è un altro: si torna alla partita online.'); }
      delete memoria.posti[posto].scorta; delete memoria.posti[posto].senza; memoria.salva();
    }
    stato = s; ridisegna(); guardaPrimo(); prendiScorta(s);
    if (s.host && !s.host.ha_pin && !chiestoPin) {
      chiestoPin = true;
      Rete.insisti('nuovo_pin', { p_token: memoria.posti[posto].token })
        .then(r => { if (r.ok) { memoria.metti(posto, { pin: r.pin }); firma = ''; ridisegna(); } }).catch(() => {}).finally(() => { chiestoPin = false; });
    }
  }

  // Il brindisi parte solo se questo telefono era in sala d'attesa e vede iniziare la partita: non ricaricando né entrando dopo.
  // Chi se ne accorge tardi (oltre 10 secondi, ora del server) lo salta, e se il turno va avanti il velo si toglie subito.
  function brinda(s) {
    const primaLettura = s.stato === 'gioco' && s.turno === 1 && s.fase === 'lettura';
    if (!primaLettura) return Brindisi.chiudi();
    if (stato && stato.stato === 'attesa' && s.ora - stato.ora < 10000) Brindisi.avvia(() => {
      cambioSchermata = cambioPannello = Date.now(); // un tocco sul velo non deve premere ciò che c'è sotto
      if (stato && stato.fase === 'lettura' && schermata === 'leggi') Effetti.suona('turno');
    });
  }

  // ---- classifica degli shottini ----
  // `primo` è undefined finché non si conosce la situazione: chi ricarica non rivede l'annuncio.
  let primo, timerTesta;
  function guardaPrimo() {
    if (!stato.classifica || senza.attiva()) return; // l'annuncio aspetta che si possa vedere
    const c = stato.classifica[0], ora = c && c.shottini > 0 ? c.id : null;
    if (primo !== undefined && ora && ora !== primo) annuncia(`👑 ${chi(ora).nome} è in testa!`);
    primo = ora;
  }
  const striscia = h('div', { id: 'in-testa', role: 'status' }); // sta sopra al gioco ma lascia passare i tocchi
  document.body.append(striscia);
  function annuncia(testo) {
    striscia.replaceChildren(h('span', null, testo));
    clearTimeout(timerTesta); timerTesta = setTimeout(zitto, 4500);
  }
  function zitto() { clearTimeout(timerTesta); striscia.replaceChildren(); }
  function classifica() {
    return stato.classifica && [h('h2', null, '🥃 Il più alcolizzato'), elencoShottini()];
  }
  function elencoShottini() {
    const io = stato.io.id;
    return [
      h('ol', { class: 'elenco classifica' }, stato.classifica.map(({ id, shottini }, i) => h('li', { class: !i && shottini ? 'primo' : '' },
        h('span', { class: 'persona' }, emoji(chi(id).animale), h('span', null, h('b', null, (!i && shottini ? '👑 ' : '') + chi(id).nome + (id === io ? ' (tu)' : '')),
          h('small', null, titoli.filter(([n]) => shottini >= n).at(-1)?.[1]))),
        h('span', { class: 'quanti', 'aria-label': shottini + ' shottini' }, String(shottini))))),
      h('p', { class: 'nota' }, 'Contano anche quelli analcolici. Nessuno è obbligato a bere.')];
  }
  // Tendina: resta aperta o chiusa come l'ha lasciata chi guarda, anche quando arrivano novità.
  let tendinaAperta = false;
  function tendina() {
    if (!stato.classifica) return null;
    const c = stato.classifica[0], testa = c && c.shottini > 0 ? `👑 ${chi(c.id).nome} · ${c.shottini}` : 'Ancora tutti sobri';
    return h('div', { class: 'tendina' },
      h('button', { type: 'button', class: 'tendina-testa', 'aria-expanded': String(tendinaAperta), onclick: () => { tendinaAperta = !tendinaAperta; firma = ''; ridisegna(); } },
        h('b', null, '🥃 Il più alcolizzato'), h('span', { class: 'tendina-primo' }, testa), h('span', { class: 'freccia', 'aria-hidden': 'true' }, tendinaAperta ? '▴' : '▾')),
      tendinaAperta && h('div', { class: 'tendina-corpo' }, elencoShottini()));
  }

  function ridisegna() {
    if (!stato || senza.attiva()) return;
    if (ditoGiu) { rimandato = ridisegna; return; }
    const attesa = stato.fase === 'scelta' ? suspense.fino - Date.now() : 0;
    clearTimeout(timerSuspense);
    if (attesa > 0) timerSuspense = setTimeout(ridisegna, attesa + 20);
    const { ora, versione, verdetto_ms, ...visibile } = stato;
    const f = JSON.stringify([visibile, attesa > 0, votoInCorso, occupato, inRivelazione(), !!stato.host && [reteOk, haScorta()]]);
    if (f === firma) return;
    firma = f;
    const [nome, ...nodi] = disegna(attesa > 0), prima = schermata;
    mostra(nome, nodi);
    if (vivo) vivo();
    festeggia(prima, nome);
  }

  // Suoni e coriandoli partono quando si passa a un momento nuovo, mai ricaricando la pagina.
  let avvisoTutti = '';
  function festeggia(prima, nome) {
    if (Brindisi.aperto()) return;
    const s = stato, v = s.voto, k = s.turno + s.fase;
    if (s.io && s.io.host && v && v.votati >= v.totale) { if (avvisoTutti !== k && prima === nome) Effetti.suona('tutti'); avvisoTutti = k; }
    else if (avvisoTutti === k) avvisoTutti = '';
    if (prima === nome || prima === 'carico') return;
    const fatta = nome === 'fine' && ['storia', 'sfida', 'scomoda'].includes(s.esito);
    if (nome === 'leggi') Effetti.suona('turno');
    else if (nome.startsWith('vota-')) Effetti.suona('voto');
    else if (nome === 'suspense') Effetti.suona('suspense');
    else if (nome === 'scelta' || nome === 'finita') { Effetti.suona('verdetto'); Effetti.coriandoli(110); }
    else if (fatta) { Effetti.suona('esito'); Effetti.coriandoli(45); }
  }
  const inRivelazione = () => memoria.posti[posto] && memoria.posti[posto].pin;

  // Manda un'azione, blocca i pulsanti finché il server risponde, poi rilegge lo stato.
  let occupato = false, votoInCorso = null;
  async function azione(nome, args) {
    if (occupato) return null;
    let r = null; occupato = true; ridisegna();
    try {
      r = await Rete.insisti(nome, { p_token: memoria.posti[posto].token, ...args });
      if (!r.ok) messaggio(r.messaggio);
    } catch (e) { guasto(e); }
    occupato = false; ridisegna(); Rete.aggiorna('azione');
    return r;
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
    const H = stato.io.host;
    return h('div', { class: 'barra' }, h('span', null, (H ? '' : 'Stanza ') + stato.codice + (stato.turno ? ` · turno ${stato.turno}` : '')),
      h('span', null, H && bottone('Host', comandi, 'piccolo comando', { 'aria-label': 'Comandi dell\'host' }), bottone('Regole', mostraRegole, 'piccolo'), bottone('Opzioni', opzioni, 'piccolo')));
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
      bottone('Colori e suoni', aspetto, ''),
      stato.classifica && bottone('🥃 Il più alcolizzato', () => apri('🥃 Il più alcolizzato', elencoShottini()), ''),
      bottone('Invita qualcuno', () => apri('Invita', invitoNodi()), ''),
      bottone('Torna al menu (il posto resta tuo)', () => { chiudi(); esci(); }, 'secondario'));
  }

  // ---- comandi dell'host: il database ricontrolla sempre chi li manda ----
  const inSuspense = () => stato.fase === 'scelta' && suspense.fino > Date.now();

  // Ogni comando porta turno e fase: se intanto sono cambiati, il database lo ignora.
  async function comanda(nome, args, fatto) {
    chiudi();
    const r = await azione(nome, args);
    if (r && r.ok) { if (r.ignorato) messaggio('Nel frattempo era già cambiato: non è successo nulla.'); else if (fatto) messaggio(fatto); }
    return r;
  }
  const conferma = (titolo, testo, si, fn) => apri(titolo, h('p', null, testo), bottone(si, fn, 'pericolo'), bottone('Annulla', comandi, ''));

  // Il passo successivo del turno, per ogni fase in cui tocca all'host.
  function avanti() {
    const s = stato, qui = { p_turno: s.turno, p_fase: s.fase };
    if (s.fase === 'lettura') return !s.host.da_rimescolare && ['Domanda letta, apri il voto', 'ho_letto', { p_turno: s.turno }];
    if (s.voto) return s.voto.votati > 0 && ['Chiudi la votazione', 'chiudi_voto', qui];
    return s.fase === 'fine' && ['Prossima domanda', 'prossima', { p_turno: s.turno }];
  }

  function comandi() {
    const s = stato;
    if (!s || !s.host) return chiudi();
    const gioco = s.stato === 'gioco', sospeso = inSuspense(), io = s.io;
    const f = JSON.stringify([s.stato, s.turno, s.fase, s.lettore_id, s.colpevole, s.giocatori, s.host, occupato, sospeso, reteOk, haScorta(), !!(s.voto && s.voto.votati)]);
    const aperto = vivo === comandi, vecchio = pannello.querySelector('.foglio');
    if (aperto && f === firmaVivo) return;
    const alto = aperto ? vecchio.scrollTop : 0, tasti = () => [...pannello.querySelectorAll('button, select')], fuoco = aperto ? tasti().indexOf(document.activeElement) : -1;
    const quando = cambioPannello;

    const qui = { p_turno: s.turno, p_fase: s.fase }, a = gioco && !sospeso && avanti();
    const fermo = !gioco || sospeso ? null : s.fase === 'lettura' ? chi(s.lettore_id) : ['scelta', 'prova'].includes(s.fase) ? s.colpevole : null;
    const voce = (testo, fn, classe = '', spento) => bottone(testo, fn, classe, { disabled: occupato || spento });
    const turno = gioco && !sospeso && [h('h3', null, 'Turno in corso'),
      a && voce(a[0], () => comanda(a[1], a[2])),
      fermo && voce(s.fase === 'lettura' ? `${fermo.nome} non risponde: fai leggere un altro` : `${fermo.nome} non risponde: vale «Passo»`, () => comanda('salta_giocatore', { ...qui, p_giocatore: fermo.id })),
      voce('Salta questa domanda', () => comanda('salta_domanda', qui), 'secondario')];

    const altri = s.giocatori.filter(g => g.id !== io.id);
    const persone = [h('h3', null, 'Giocatori'), altri.length ? h('ul', { class: 'elenco gestione' }, altri.map(g => h('li', { class: g.collegato ? '' : 'via' },
      h('span', null, persona(g), !g.collegato && h('small', null, 'scollegato')),
      h('span', { class: 'azioni' },
        bottone('Fai host', () => conferma(`Dare il comando a ${g.nome}?`, `${g.nome} diventa l'host e tu giochi come gli altri. Il tuo PIN di recupero non vale più.`, 'Sì, dai il comando',
          () => comanda('passa_comando', { p_giocatore: g.id }, `Ora l'host è ${g.nome}.`)), 'piccolo', { disabled: occupato || !g.collegato, 'aria-label': 'Dai il comando a ' + g.nome }),
        bottone('Togli', () => conferma(`Togliere ${g.nome}?`, `${g.nome} esce dalla stanza e i voti che ha dato o ricevuto in questo turno si annullano.`, `Sì, togli ${g.nome}`,
          () => comanda('rimuovi', { p_giocatore: g.id }, `${g.nome} non è più nella stanza.`)), 'piccolo rosso', { disabled: occupato, 'aria-label': 'Togli ' + g.nome })))))
      : h('p', { class: 'nota' }, 'Per ora ci sei solo tu.')];

    const livello = s.adulti && s.stato !== 'finita' && h('select', { id: 'hot-partita', disabled: occupato, onchange: async e => { const v = e.target.value; const r = await azione('imposta_hot', { p_hot: v }); if (r && r.ok) messaggio('Domande e prove hot: ' + hot[v] + '.'); else if (vivo === comandi) { firmaVivo = ''; comandi(); } } },
      Object.entries(hot).map(([k, v]) => h('option', { value: k }, v)));
    if (livello) livello.value = s.host.hot;

    const scorta = gioco && [h('h3', null, 'Senza internet'), !haScorta() ? h('p', { class: 'nota' }, 'La scorta di domande non è ancora salvata su questo telefono.')
      : reteOk ? h('p', { class: 'nota' }, 'Scorta pronta su questo telefono. Se internet manca, qui apparirà il pulsante per continuare: non chiudere e non ricaricare la pagina.')
        : [h('p', { class: 'nota' }, 'Si gioca tutti da questo telefono, votando per alzata di mano.'), bottone('Continua senza internet', () => { chiudi(); clearTimeout(timerSuspense); zitto(); senza.inizia(stato); inLinea(reteOk); }, 'grande')]];

    apri('Comandi dell\'host', !reteOk && scorta, turno, persone, livello && [h('label', { for: 'hot-partita' }, 'Domande e prove hot'), livello],
      reteOk && scorta, h('h3', null, 'Stanza'),
      inRivelazione() && voce('Mostra il PIN di recupero', () => apri('PIN di recupero', h('p', { class: 'codice numero-pin' }, inRivelazione()), h('p', { class: 'nota' }, 'Serve a riprendere il comando da un altro telefono. Non mostrarlo agli altri.')), 'secondario'),
      gioco && voce('Termina la partita', () => conferma('Terminare la partita?', 'La partita finisce per tutti e non si può riprendere.', 'Sì, termina', () => comanda('termina', {})), 'secondario'),
      voce('Chiudi la stanza', confermaChiusura, 'secondario'));
    vivo = comandi; firmaVivo = f;
    if (aperto) { // si aggiorna da solo: resta dov'era
      cambioPannello = quando; pannello.querySelector('.foglio').scrollTop = alto;
      if (fuoco >= 0 && tasti()[fuoco]) tasti()[fuoco].focus({ preventScroll: true });
    }
  }
  const confermaChiusura = () => conferma('Chiudere la stanza?', 'Escono tutti e la stanza viene cancellata per sempre.', 'Sì, chiudi la stanza', chiudiStanza);
  async function chiudiStanza() {
    chiudi();
    if (occupato) return;
    const c = posto; occupato = true; ridisegna();
    let r = null;
    try { r = await Rete.insisti('chiudi_stanza', { p_token: memoria.posti[c].token }); } catch (e) { guasto(e); }
    occupato = false;
    // NON_VALIDO: era già stata chiusa da un tentativo di cui si è persa la risposta
    if (r && (r.ok || r.errore === 'NON_VALIDO')) { memoria.togli(c); esci(); return messaggio('Stanza chiusa.'); }
    if (r) messaggio(r.messaggio);
    ridisegna();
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
    const io = s.io, H = io.host, sopra = [barra(), tendina(), H && richiesteHost()];

    if (s.stato === 'attesa') return ['sala', sopra, h('h1', null, 'Sala d\'attesa'), invitoNodi(),
      H && inRivelazione() && h('div', { class: 'riquadro pin' }, h('p', null, 'PIN di recupero: ', h('b', { class: 'numero-pin' }, memoria.posti[posto].pin)),
        h('p', { class: 'nota' }, 'Fai subito uno screenshot e non mostrarlo: serve a riprendere il comando da un altro telefono.')),
      h('h2', null, `Giocatori: ${s.giocatori.length}`),
      h('ul', { class: 'elenco' }, s.giocatori.map(g => h('li', { class: g.collegato ? '' : 'via' }, persona(g), h('small', null, [g.host && 'host', g.id === io.id && 'tu', !g.collegato && 'scollegato'].filter(Boolean).join(' · '))))),
      H ? [tasto('Inizia la partita', 'avvia', {}, 'grande', s.giocatori.length < 3), s.giocatori.length < 3 && h('p', { class: 'nota' }, 'Servono almeno 3 giocatori.')]
        : h('p', { class: 'attesa' }, 'Aspetta: l\'host sta per iniziare.')];

    if (s.stato === 'finita') return ['finita', h('h1', null, 'Partita finita'), h('p', null, 'Grazie per aver giocato!'), classifica(),
      H && [bottone('Chiudi la stanza', confermaChiusura, '', { disabled: occupato }), h('p', { class: 'nota' }, 'Se non la chiudi, si cancella da sola dopo due giorni.')], bottone('Torna al menu', esci, 'secondario')];
    if (!io.gioca) {
      const a = H && !sospeso && avanti(); // un host appena entrato non vota, ma deve poter mandare avanti il turno
      return ['aspetta', sopra, h('h1', null, 'Sei dentro!'), h('p', { class: 'attesa' }, 'Giochi dal prossimo turno. Intanto ascolta gli altri.'),
        s.voto && h('p', { class: 'conta', role: 'status' }, `Hanno votato ${s.voto.votati} su ${s.voto.totale}`), a && tasto(...a)];
    }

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
      bere: () => [h('p', { class: 'domanda' }, c.nome + ' ha scelto di bere'), s.classifica && h('p', { class: 'piu-due' }, '🥃 +2 shottini'), mio && h('p', { class: 'riquadro' }, s.alcolica ? 'Per te: due shottini.' : 'Per te: due shottini analcolici.')],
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
