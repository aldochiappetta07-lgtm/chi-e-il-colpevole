// Gusti di questo telefono: tema, suoni, vibrazione. E i coriandoli.
window.Effetti = (() => {
  const temi = { oro: ['Oro', '#060403'], rosso: ['Rosso', '#080303'], viola: ['Viola', '#060309'], blu: ['Blu', '#03060a'], verde: ['Verde', '#030805'], rosa: ['Rosa', '#090307'] };
  const gusti = { tema: 'oro', suoni: true, vibrazione: true };
  try { Object.assign(gusti, JSON.parse(localStorage.getItem('colpevole_gusti') || '{}')); } catch (e) { /* memoria bloccata */ }
  if (!Object.hasOwn(temi, gusti.tema)) gusti.tema = 'oro';

  function applica() {
    document.documentElement.dataset.tema = gusti.tema;
    document.querySelector('meta[name=theme-color]').content = temi[gusti.tema][1];
  }
  function imposta(nome, valore) {
    gusti[nome] = valore; applica();
    try { localStorage.setItem('colpevole_gusti', JSON.stringify(gusti)); } catch (e) { /* memoria bloccata */ }
  }
  applica();

  // ---- suoni e vibrazione: i browser li permettono solo dopo il primo tocco ----
  let audio = null, toccato = false;
  const Audio = window.AudioContext || window.webkitAudioContext;
  document.addEventListener('click', () => {
    toccato = true;
    if (!gusti.suoni || !Audio) return;
    try { audio = audio || new Audio(); if (audio.state !== 'running') audio.resume().catch(() => {}); } catch (e) { audio = null; }
  });
  function nota(hz, inizio, durata, volume = 0.12, forma = 'triangle') {
    const t = audio.currentTime + inizio, o = audio.createOscillator(), g = audio.createGain();
    o.type = forma; o.frequency.value = hz;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(volume, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + durata);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + durata + 0.05);
  }
  const suoni = {
    turno: [() => { nota(523, 0, 0.25); nota(784, 0.16, 0.4); }, [90, 60, 90]],
    voto: [() => nota(659, 0, 0.3), [60]],
    tutti: [() => { nota(784, 0, 0.18); nota(784, 0.2, 0.18); nota(1047, 0.4, 0.4); }, [60, 50, 60, 50, 60]],
    suspense: [() => { for (let i = 0; i < 9; i++) nota(i % 2 ? 98 : 110, i * 0.3, 0.22, 0.16, 'sine'); }, [30]],
    verdetto: [() => [392, 523, 659, 784, 1047].forEach((f, i) => nota(f, i * 0.11, i === 4 ? 0.9 : 0.25)), [220]],
    conto: [() => nota(880, 0, 0.16), [40]],
    esito: [() => { nota(659, 0, 0.2); nota(880, 0.13, 0.35); }, [50]]
  };
  function suona(nome) {
    if (!toccato || document.visibilityState !== 'visible') return;
    const [note, ritmo] = suoni[nome];
    if (gusti.suoni && audio && audio.state === 'running') note();
    if (gusti.vibrazione && navigator.vibrate) navigator.vibrate(ritmo);
  }

  // ---- coriandoli: leggeri, sopra a tutto ma mai toccabili ----
  let ferma = null;
  function coriandoli(quanti = 90, sopraTutto = false) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.visibilityState !== 'visible') return;
    if (ferma) ferma();
    const tela = document.createElement('canvas'), c = tela.getContext('2d');
    if (!c) return;
    const L = innerWidth, A = innerHeight, k = Math.min(devicePixelRatio || 1, 2), caso = (a, b) => a + Math.random() * (b - a);
    const stile = getComputedStyle(document.documentElement);
    const colori = ['#f9d28d', '#e8b76d', '#c89349', '#fff3d6', stile.getPropertyValue('--accento').trim(), stile.getPropertyValue('--accento-chiaro').trim()];
    tela.id = 'coriandoli'; if (sopraTutto) tela.className = 'sopra'; tela.setAttribute('aria-hidden', 'true'); tela.width = L * k; tela.height = A * k; c.scale(k, k);
    const pezzi = Array.from({ length: quanti }, (_, i) => ({ x: caso(0, L), y: caso(-A * 0.6, -10), vx: caso(-25, 25), vy: caso(150, 300), l: caso(5, 10), h: caso(3, 6), giro: caso(0, 6), vg: caso(-6, 6), fase: caso(0, 6), colore: colori[i % colori.length] }));
    document.body.append(tela);
    const inizio = performance.now(); let prima = inizio, id = 0;
    ferma = () => { cancelAnimationFrame(id); tela.remove(); ferma = null; };
    const passo = ora => {
      const dt = Math.min((ora - prima) / 1000, 0.05), vita = ora - inizio; prima = ora;
      if (vita > 4500) return ferma();
      c.clearRect(0, 0, L, A); c.globalAlpha = Math.min(1, (4500 - vita) / 900);
      for (const p of pezzi) {
        p.x += (p.vx + Math.sin(vita / 400 + p.fase) * 30) * dt; p.y += p.vy * dt; p.giro += p.vg * dt;
        c.save(); c.translate(p.x, p.y); c.rotate(p.giro); c.scale(1, Math.cos(vita / 180 + p.fase)); c.fillStyle = p.colore; c.fillRect(-p.l / 2, -p.h / 2, p.l, p.h); c.restore();
      }
      id = requestAnimationFrame(passo);
    };
    id = requestAnimationFrame(passo);
  }
  return { temi, gusti, imposta, suona, coriandoli, vibra: !!navigator.vibrate };
})();
