// Testi e animali. Qui non c'è nessuna frase della lista segreta.
window.Dati = {
  animali: {
    volpe: ['🦊', 'Volpe'], leone: ['🦁', 'Leone'], tigre: ['🐯', 'Tigre'], panda: ['🐼', 'Panda'], koala: ['🐨', 'Koala'], orso: ['🐻', 'Orso'],
    lupo: ['🐺', 'Lupo'], gatto: ['🐱', 'Gatto'], cane: ['🐶', 'Cane'], coniglio: ['🐰', 'Coniglio'], scimmia: ['🐵', 'Scimmia'], maiale: ['🐷', 'Maiale'],
    mucca: ['🐮', 'Mucca'], rana: ['🐸', 'Rana'], unicorno: ['🦄', 'Unicorno'], cavallo: ['🐴', 'Cavallo'], riccio: ['🦔', 'Riccio'], procione: ['🦝', 'Procione'],
    bradipo: ['🦥', 'Bradipo'], lontra: ['🦦', 'Lontra'], pinguino: ['🐧', 'Pinguino'], gufo: ['🦉', 'Gufo'], aquila: ['🦅', 'Aquila'], pulcino: ['🐥', 'Pulcino'],
    fenicottero: ['🦩', 'Fenicottero'], pappagallo: ['🦜', 'Pappagallo'], polpo: ['🐙', 'Polpo'], squalo: ['🦈', 'Squalo'], delfino: ['🐬', 'Delfino'], tartaruga: ['🐢', 'Tartaruga'],
    coccodrillo: ['🐊', 'Coccodrillo'], dinosauro: ['🦖', 'Dinosauro'], elefante: ['🐘', 'Elefante'], giraffa: ['🦒', 'Giraffa'], granchio: ['🦀', 'Granchio'], farfalla: ['🦋', 'Farfalla']
  },
  regole: [
    'Un giocatore riceve una domanda e la legge ad alta voce.',
    'Tutti votano in segreto la persona che corrisponde di più.',
    'Chi prende più voti è il colpevole. In caso di pareggio si rivota.',
    'Il colpevole sceglie: storia divertente, sfida o domanda scomoda.',
    null, // dipende dalla stanza: con o senza alcol
    'Si può sempre dire «Passo». Chi beve non guida.'
  ],
  // titolo in classifica: vale l'ultimo raggiunto
  titoli: [[0, 'Santo subito'], [2, 'Sta scaldando i motori'], [4, 'Comincia a ballare'], [6, 'Parla con le piante'], [8, 'Vuole bene a tutti'], [10, 'Leggenda di Capodanno']],
  hot: { spento: 'Spento', ogni_tanto: 'Ogni tanto', spesso: 'Spesso' },
  categorie: { sfida: 'Sfida', scomoda: 'Domanda scomoda', storia: 'Storia divertente', domanda: 'Domande' }
};
