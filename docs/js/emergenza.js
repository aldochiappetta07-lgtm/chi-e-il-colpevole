// Partita senza internet: tutto sul telefono dell'host, si vota per alzata di mano.
// La partita online resta ferma dov'era e si riprende quando torna la rete.
window.Emergenza = ({ h, bottone, emoji, mostra, posto, salva, inLinea, ditoGiu, rimanda, regole, categorie, uscita }) => {
  let ultimo = 0; // qui non c'è il database a ignorare un doppio tocco: due passi ravvicinati valgono uno
  const presto = () => Date.now() - ultimo < 350;
  let e = null; // { giocatori, hot, turno, fase, domanda, colpevole, categoria, prova, esito, ripete }

  // Prende dalla scorta un testo mai usato. Il livello hot è quello della stanza.
  function pesca(categoria) {
    const s = posto().scorta, caldo = e.hot !== 'spento';
    const libere = () => s.voci.map((v, i) => ({ ...v, i })).filter(v => v.c === categoria && (v.l === 'normale' || caldo) && !s.usate.includes(v.i));
    let lista = libere();
    if (!lista.length) { s.usate = s.usate.filter(i => s.voci[i].c !== categoria); lista = libere(); e.ripete = lista.length > 0; }
    const vuole = caldo && Math.random() < (e.hot === 'spesso' ? 0.5 : 0.25) ? 'hot' : 'normale', giuste = lista.filter(v => v.l === vuole);
    if (giuste.length) lista = giuste;
    const v = lista[Math.floor(Math.random() * lista.length)];
    if (!v) return null;
    s.usate.push(v.i); return v.t;
  }
  function vai(cambi) { if (presto()) return; ultimo = Date.now(); Object.assign(e, cambi); posto().senza = e; salva(); disegna(); }
  const nuova = () => presto() || vai({ turno: e.turno + 1, fase: 'domanda', domanda: pesca('domanda'), colpevole: null, categoria: null, prova: null, esito: null });

  function inizia(stato) {
    ultimo = 0;
    e = { giocatori: stato.giocatori.map(({ id, nome, animale }) => ({ id, nome, animale })), hot: stato.adulti ? stato.host.hot : 'spento', turno: 0, ripete: false };
    nuova();
  }
  function riprendi() { e = posto().senza || null; if (e) disegna(); }
  function ferma() { e = null; }
  function fine() { e = null; delete posto().senza; salva(); uscita(); }

  function disegna() {
    if (!e) return;
    if (ditoGiu()) return rimanda(disegna);
    const c = e.colpevole, testa = [h('div', { class: 'barra' }, h('span', null, `Senza internet · domanda ${e.turno}`), bottone('Regole', regole, 'piccolo')),
      e.ripete && h('p', { class: 'nota' }, 'La scorta è finita: qualche testo si ripete.')];
    // in fondo, così se la rete torna mentre si gioca i pulsanti non si spostano
    const coda = inLinea() ? h('div', { class: 'riquadro' }, h('p', { class: 'forte' }, 'Internet è tornato!'), h('p', { class: 'nota' }, 'La partita sui telefoni riprende da dov\'era.'), bottone('Torna alla partita online', fine))
      : bottone('Esci dalla modalità senza internet', fine, 'secondario');
    const gigante = () => h('div', { class: 'centro' }, h('div', { class: 'gigante' }, emoji(c.animale)), h('h1', { class: 'colpevole' }, c.nome));
    const passo = () => bottone('Passo', () => vai({ fase: 'fine', esito: 'passo' }), 'secondario');

    if (e.fase === 'domanda') return mostra('senza-domanda', testa, h('p', { class: 'istruzione' }, 'Leggila ad alta voce'),
      h('p', { class: 'domanda' }, e.domanda || 'Nessuna domanda nella scorta.'), bottone('L\'ho letta: si vota', () => vai({ fase: 'voto' }), 'grande', { disabled: !e.domanda }), bottone('Salta questa domanda', nuova, 'secondario'), coda);
    if (e.fase === 'voto') return mostra('senza-voto', testa, h('p', { class: 'domanda media' }, e.domanda),
      h('p', { class: 'istruzione' }, 'Votate per alzata di mano, poi tocca chi ha preso più voti'),
      h('div', { class: 'voti' }, e.giocatori.map(g => h('button', { type: 'button', class: 'voto', 'data-id': g.id, onclick: () => { vai({ fase: 'scelta', colpevole: g }); Effetti.suona('verdetto'); Effetti.coriandoli(110); } }, emoji(g.animale), h('b', null, g.nome)))),
      h('p', { class: 'nota' }, 'Pareggio? Rivotate solo tra loro. Se è ancora pari, lanciate una moneta.'), bottone('Salta questa domanda', nuova, 'secondario'), coda);
    if (e.fase === 'scelta') return mostra('senza-scelta', testa, gigante(), h('p', { class: 'istruzione' }, `Passa il telefono a ${c.nome}: scegli una delle tre.`),
      h('div', { class: 'quadri tre' }, [['storia', '🎭', 'Racconta una storia divertente'], ['sfida', '🔥', 'Fai una sfida'], ['scomoda', '🫣', 'Rispondi a una domanda scomoda']].map(([k, i, t]) =>
        h('button', { type: 'button', class: 'quadro', 'data-scelta': k, onclick: () => vai(k === 'storia' ? { categoria: k, fase: 'fine', esito: k } : { categoria: k, fase: 'prova', prova: presto() ? null : pesca(k) }) }, h('span', { 'aria-hidden': 'true' }, i), t))), passo(), coda);
    if (e.fase === 'prova') return mostra('senza-prova', testa, h('p', { class: 'istruzione' }, `${c.nome}, scegli uno dei due`), h('div', { class: 'quadri due' },
      h('button', { type: 'button', class: 'quadro lungo', 'data-scelta': 'prova', disabled: !e.prova, onclick: () => vai({ fase: 'fine', esito: e.categoria }) }, e.prova || 'Nessun testo nella scorta.'),
      // qui il gioco non sa chi non beve alcol né chi è già al limite: la versione è sempre analcolica
      h('button', { type: 'button', class: 'quadro lungo', 'data-scelta': 'bere', onclick: () => vai({ fase: 'fine', esito: 'bere' }) }, `Se non vuoi ${e.categoria === 'sfida' ? 'fare la sfida' : 'rispondere'}, bevi due shottini analcolici`)), passo(), coda);

    const esiti = { storia: ['Racconta la tua storia divertente'], sfida: [e.prova, categorie.sfida], scomoda: [e.prova, categorie.scomoda], bere: [c.nome + ' ha scelto di bere', 'Due shottini analcolici'], passo: [c.nome + ' dice: Passo'] }[e.esito];
    return mostra('senza-fine', testa, gigante(), esiti[1] && h('p', { class: 'istruzione' }, esiti[1]), h('p', { class: 'domanda' }, esiti[0]),
      ['storia', 'sfida', 'scomoda'].includes(e.esito) && passo(), bottone('Prossima domanda', nuova, 'grande'), coda);
  }
  return { inizia, riprendi, ferma, disegna, attiva: () => !!e };
};
