// «3, 2, 1, Buon 2027!» quando l'host inizia la partita. È un velo: sotto il gioco è già partito.
window.Brindisi = (() => {
  const PASSI = [[0, '3'], [900, '2'], [1800, '1'], [2700, 'Buon 2027! 🥂']], FINE = 5000;
  let velo = null, timer = [], dopo = null;
  function scrivi(testo) { // elemento nuovo ogni volta, così l'animazione riparte
    const p = document.createElement('p'), auguri = testo.length > 1;
    p.className = auguri ? 'auguri' : 'numero'; p.textContent = testo; velo.replaceChildren(p);
    Effetti.suona(auguri ? 'verdetto' : 'conto'); if (auguri) Effetti.coriandoli(170, true);
  }
  function togli() { timer.forEach(clearTimeout); timer = []; if (velo) velo.remove(); velo = null; }
  function avvia(fine) {
    togli(); dopo = fine;
    velo = document.createElement('div'); velo.id = 'brindisi'; velo.setAttribute('role', 'status'); document.body.append(velo);
    scrivi(PASSI[0][1]);
    timer = [...PASSI.slice(1).map(([ms, t]) => setTimeout(scrivi, ms, t)), setTimeout(chiudi, FINE)];
  }
  function chiudi() { if (!velo) return; togli(); dopo(); }
  return { avvia, chiudi, aperto: () => !!velo };
})();
