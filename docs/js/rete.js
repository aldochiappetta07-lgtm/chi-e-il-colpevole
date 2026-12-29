// Dialogo con Supabase: funzioni, avvisi Realtime e controllo periodico dello stato.
window.Rete = (() => {
  const cfg = window.COLPEVOLE_CONFIG || {};
  const pronta = !!(cfg.url && cfg.chiave && window.supabase);
  const client = pronta ? supabase.createClient(cfg.url, cfg.chiave, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  }) : null;
  const pausa = ms => new Promise(ok => setTimeout(ok, ms));

  // Una chiamata. Se la rete o il server non rispondono lancia un errore.
  async function chiama(nome, args, annulla) {
    const ctrl = annulla || new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    try {
      const { data, error } = await client.rpc('colpevole_' + nome, args || {}).abortSignal(ctrl.signal);
      if (error || !data) throw Object.assign(new Error(error ? error.message : 'Risposta vuota'), { codice: error && error.code });
      return data;
    } finally { clearTimeout(timer); }
  }

  // Le azioni di gioco indicano turno e fase: ripeterle non può fare danni.
  async function insisti(nome, args, volte = 4) {
    for (let i = 1; ; i++) {
      try { return await chiama(nome, args); }
      catch (e) { if (i >= volte) throw e; await pausa(700 * i); }
    }
  }

  // ---- sincronizzazione ----
  let token = null, alCambio, allaRete, canale = null, nomeCanale = null;
  let timer = 0, inCorso = null, ancora = false, errori = 0, versione = null, rtVivo = false;

  function programma() {
    clearTimeout(timer);
    // finché Realtime non dimostra di funzionare si chiede ogni 3 secondi
    if (token) timer = setTimeout(() => aggiorna('timer'), rtVivo ? 6000 : 3000);
  }

  async function aggiorna(motivo) {
    if (!token) return;
    if (inCorso) {
      if (motivo !== 'risveglio') { ancora = true; return; }
      inCorso.abort(); // richiesta rimasta appesa mentre il telefono dormiva
    }
    clearTimeout(timer);
    const mio = token, ctrl = inCorso = new AbortController();
    try {
      const s = await chiama('stato', { p_token: mio }, ctrl);
      if (inCorso !== ctrl || token !== mio) return;
      errori = 0; allaRete(true);
      if (motivo === 'timer' && versione !== null && s.versione !== versione) rtVivo = false;
      versione = s.versione;
      if (s.canale) ascolta(s.canale);
      alCambio(s);
    } catch (e) {
      if (inCorso !== ctrl || token !== mio) return;
      if (++errori >= 2 || navigator.onLine === false) allaRete(false);
    } finally {
      if (inCorso === ctrl) {
        inCorso = null;
        if (ancora) { ancora = false; aggiorna('avviso'); } else programma();
      }
    }
  }

  function ascolta(nome) {
    if (nome === nomeCanale) return;
    smetti(); nomeCanale = nome;
    canale = client.channel('colpevole_' + nome)
      .on('broadcast', { event: 'cambiato' }, () => { rtVivo = true; aggiorna('avviso'); })
      .subscribe(stato => { if (stato !== 'SUBSCRIBED') rtVivo = false; });
  }
  function smetti() { if (canale) client.removeChannel(canale); canale = nomeCanale = null; rtVivo = false; }

  const risveglio = () => { if (document.visibilityState === 'visible') aggiorna('risveglio'); };
  document.addEventListener('visibilitychange', risveglio);
  addEventListener('pageshow', e => { if (e.persisted) risveglio(); });
  addEventListener('online', risveglio);
  addEventListener('offline', () => { if (token) allaRete(false); });

  return {
    pronta, chiama, insisti, aggiorna,
    segui(t, cambio, rete) { this.lascia(); token = t; alCambio = cambio; allaRete = rete; aggiorna('inizio'); },
    lascia() { token = null; versione = null; errori = 0; ancora = false; clearTimeout(timer); if (inCorso) inCorso.abort(); inCorso = null; if (client) smetti(); }
  };
})();
