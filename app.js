(() => {
  'use strict';

  // ---------- STATE ----------
  const $  = sel => document.querySelector(sel);
  const $$ = sel => Array.from(document.querySelectorAll(sel));
  const LS_RESULTS_KEY = 'dm_results_v1';
  const LS_BANK_KEY    = 'dm_bank_override_v1';

  // Rå bank (som i JSON / localStorage) og utvidet bank som appen bruker
  let RawBank   = null;
  window.Bank   = null;
  window.__CURRENT = null;

  // ---------- UTIL ----------
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const iEquals = (a,b) => Number(a) === Number(b);

  function fmtTime(ts){ return new Date(ts).toLocaleString(); }
  function downloadBlob(blob, filename){
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.click();
    setTimeout(()=>URL.revokeObjectURL(url), 1000);
    return url;
  }
  function asCSV(rows){
    const esc = v => {
      if (v == null) return '';
      const s = String(v).replace(/"/g,'""');
      return /[",\n]/.test(s) ? `"${s}"` : s;
    };
    return rows.map(r => r.map(esc).join(',')).join('\n');
  }
  function focusFirstInteractive(root){
    const el = root.querySelector('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    if (el) el.focus();
  }
  function setScreen(id){
    $$('.screen').forEach(s => s.classList.add('hidden'));
    const scr = $(id);
    scr.classList.remove('hidden');
    focusFirstInteractive(scr);
  }

  // ---------- THEME ----------
  const hueRange    = $('#hueRange');
  const themeToggle = $('#themeToggle');
  if (hueRange) hueRange.addEventListener('input', () => {
    document.documentElement.style.setProperty('--hue', hueRange.value);
  });
  if (themeToggle) themeToggle.addEventListener('click', () => {
    const el = document.documentElement;
    const current = el.getAttribute('data-theme') || 'auto';
    const next = current === 'dark' ? 'light' : current === 'light' ? 'dark' : 'dark';
    el.setAttribute('data-theme', next);
    themeToggle.setAttribute('aria-pressed', next === 'dark');
  });

  // ---------- BANK-GENERATOR ----------
  function shuffle(a){ for(let i=a.length-1;i>0;i--){ const j=(Math.random()*(i+1))|0; [a[i],a[j]]=[a[j],a[i]];} return a; }
  function pick2(arr, seed=0){ return [arr[seed % arr.length], arr[(seed+1) % arr.length]]; }

  function makeEasyFiller(n){
    if (n % 2 === 0){
      return {
        id:`auto-taut-${n}`,
        q:"Hva er en tautologi?",
        options:["Utsagn som alltid er sant","Utsagn som alltid er falskt","Utsagn uten sannhetsverdi","Utsagn sant bare noen ganger"],
        answer:0,
        source:{file:"Hovedpensum",page:"(sett)",quote:"Tautology: always true."}
      };
    } else {
      return {
        id:`auto-contr-${n}`,
        q:"Hva er en kontradiksjon?",
        options:["Alltid sann","Alltid falsk","Sant noen ganger","Verken/eller"],
        answer:1,
        source:{file:"Hovedpensum",page:"(sett)",quote:"Contradiction: always false."}
      };
    }
  }

  // Materialiser en template til konkrete spørsmål
  function materializeTemplate(tpl){
    const {family, count=10, source={}} = tpl;
    const out = [];
    const add = (x)=>{ x.source = x.source || source; out.push(x); };

    switch(family){
      // Kapittel 1 – logikk
      case 'de_morgan_and': {
        const letters = ["P","Q","R","S"];
        for (let i=0;i<count;i++){
          const [A,B] = pick2(letters, i);
          add({ id:`dm-and-${i+1}`, q:`De Morgan: ¬(${A} ∧ ${B}) er ekvivalent med …`,
            options:[`¬${A} ∧ ¬${B}`,`${A} ∨ ${B}`,`¬${A} ∨ ¬${B}`,`${A} → ${B}`], answer:2 });
        } break;
      }
      case 'de_morgan_or': {
        const letters = ["P","Q","R","S"];
        for (let i=0;i<count;i++){
          const [A,B] = pick2(letters, i);
          add({ id:`dm-or-${i+1}`, q:`De Morgan: ¬(${A} ∨ ${B}) er ekvivalent med …`,
            options:[`¬${A} ∨ ¬${B}`,`${A} ∧ ${B}`,`¬${A} ∧ ¬${B}`,`${A} ↔ ${B}`], answer:2 });
        } break;
      }
      case 'implication_truth': {
        const cases = [
          {P:"sann", Q:"sann", ans:0},
          {P:"sann", Q:"usann", ans:1},
          {P:"usann", Q:"sann", ans:0},
          {P:"usann", Q:"usann", ans:0}
        ];
        for (let i=0;i<count;i++){
          const c = cases[i % cases.length];
          add({ id:`impl-truth-${i+1}`,
            q:`Hva er sannhetsverdien til P → Q når P er ${c.P} og Q er ${c.Q}?`,
            options:["Sann","Usann","Verken/eller","Avhenger av P ∧ Q"], answer:c.ans });
        } break;
      }
      case 'contrapositive': {
        const props = [["n er partall","n^2 er partall"],["m er multiplum av 3","m er multiplum av 6"],["grafen er tre","grafen er akyklisk"]];
        for (let i=0;i<count;i++){
          const [P,Q] = props[i % props.length];
          add({ id:`contra-${i+1}`, q:`Hva er kontrapositiven av utsagnet: "Hvis ${P}, så ${Q}"?`,
            options:[`Hvis ¬${P}, så ¬${Q}`,`Hvis ${Q}, så ${P}`,`Hvis ¬${Q}, så ¬${P}`,`${P} ∧ ¬${Q}`], answer:2 });
        } break;
      }
      case 'neg_quantifiers_forall': {
        const preds = ["L(x): x har lest kapittel 1","E(x): x er et partall","P(x): x er primtall"];
        for (let i=0;i<count;i++){
          const P = preds[i % preds.length].split(': ')[0];
          add({ id:`neg-forall-${i+1}`, q:`Hva er korrekt negasjon av ∀x ${P}?`,
            options:[`∀x ¬${P}`,`∃x ¬${P}`,`¬∃x ${P}`,`∀x ${P}`], answer:1 });
        } break;
      }
      case 'neg_quantifiers_exists': {
        const preds = ["L(x): x har lest kapittel 1","E(x): x er et partall","P(x): x er primtall"];
        for (let i=0;i<count;i++){
          const P = preds[i % preds.length].split(': ')[0];
          add({ id:`neg-exists-${i+1}`, q:`Hva er korrekt negasjon av ∃x ${P}?`,
            options:[`∃x ¬${P}`,`¬∀x ¬${P}`,`∀x ¬${P}`,`∀x ${P}`], answer:2 });
        } break;
      }
      case 'necessary_sufficient': {
        for (let i=0;i<count;i++){
          const flip = i%2===0;
          add({ id:`nec-suff-${i+1}`,
            q: flip ? "Hva betyr «Q only if P»?" : "Hva betyr «P is sufficient for Q»?",
            options: ["Q → P","P → Q","P ↔ Q","¬Q → ¬P"], answer: flip ? 0 : 1 });
        } break;
      }
      case 'inference_rules': {
        const rules = [
          {stem:"Fra P og (P → Q) kan vi konkludere …", options:["Q","P","¬Q","P ∧ Q"], ans:0},
          {stem:"Fra ¬Q og (P → Q) kan vi konkludere …", options:["Q","¬P","P","P ∧ ¬Q"], ans:1},
          {stem:"Fra (P → Q) og (Q → R) kan vi konkludere …", options:["P → R","R → P","P ↔ R","P ⊕ R"], ans:0},
          {stem:"Fra P og Q kan vi konkludere …", options:["P ∧ Q","P ∨ Q","P","Q"], ans:0},
          {stem:"Fra P ∧ Q kan vi konkludere …", options:["P","Q","P ∨ Q","P → Q"], ans:0}
        ];
        for (let i=0;i<count;i++){
          const r = rules[i % rules.length];
          add({ id:`rule-${i+1}`, q:r.stem, options:r.options, answer:r.ans });
        } break;
      }

      // Kapittel 2 – mengder/relasjoner/funksjoner
      case 'set_ops': {
        const A = ["A","B","C"], B = ["B","C","D"];
        const ops = [
          {q:(X,Y)=>`Hva er ${X} ∪ ${Y}?`, opts:()=>["Elementene i begge","Elementene i minst én","Komplementet","Tom mengde"], ans:1},
          {q:(X,Y)=>`Hva er ${X} ∩ ${Y}?`, opts:()=>["Elementene i begge","Elementene i minst én","Komplementet","Tom mengde"], ans:0},
          {q:(X,Y)=>`Hva er ${X} \\ ${Y}?`, opts:(X,Y)=>["Komplementet til "+X,`De i ${X} men ikke i ${Y}`,"Symmetrisk differanse","Kartesisk produkt"], ans:1}
        ];
        for (let i=0;i<count;i++){
          const X = A[i%A.length], Y = B[i%B.length], o = ops[i%ops.length];
          add({ id:`set-${i+1}`, q:o.q(X,Y), options:o.opts(X,Y), answer:o.ans });
        } break;
      }
      case 'functions_basic': {
        const stems = [
          {q:"En funksjon f: A → B er injektiv hvis …", opts:["Hvert b∈B har minst ett urbildet","Ulike elementer i A får ulike bilder i B","Hvert b∈B har nøyaktig ett urbildet","A er endelig"], ans:1},
          {q:"En funksjon f: A → B er surjektiv hvis …", opts:["Hvert b∈B har minst ett urbildet","Ulike A gir ulike B","Hvert b∈B har nøyaktig ett urbildet","A er endelig"], ans:0},
          {q:"f er bijektiv hvis …", opts:["Injektiv og surjektiv","Bare injektiv","Bare surjektiv","Konstant"], ans:0}
        ];
        for (let i=0;i<count;i++){
          const s = stems[i%stems.length];
          add({ id:`func-${i+1}`, q:s.q, options:s.opts, answer:s.ans });
        } break;
      }
      case 'relations_props': {
        const props = [
          {q:"Relasjonen R på M er refleksiv hvis …", opts:["∀x∈M: (x,x)∈R","∀x,y: (x,y)∈R ⇒ (y,x)∈R","∀x,y,z: (x,y),(y,z)∈R ⇒ (x,z)∈R","Ingen"], ans:0},
          {q:"Relasjonen R på M er symmetrisk hvis …", opts:["∀x∈M: (x,x)∈R","∀x,y: (x,y)∈R ⇒ (y,x)∈R","∀x,y,z: (x,y),(y,z)∈R ⇒ (x,z)∈R","Ingen"], ans:1},
          {q:"Relasjonen R på M er transitiv hvis …", opts:["∀x∈M: (x,x)∈R","∀x,y: (x,y)∈R ⇒ (y,x)∈R","∀x,y,z: (x,y),(y,z)∈R ⇒ (x,z)∈R","Ingen"], ans:2}
        ];
        for (let i=0;i<count;i++){
          const p = props[i%props.length];
          add({ id:`rel-${i+1}`, q:p.q, options:p.opts, answer:p.ans });
        } break;
      }

      // Kapittel 3 – kombinatorikk/sannsynlighet
      case 'counting_basic': {
        const stems = [
          {q:"Antall permutasjoner av n distinkte elementer er …", opts:["n","2^n","n!","n^2"], ans:2},
          {q:"Produktregelen sier at hvis en oppgave består av to trinn med a og b valg, så er antall utfall …", opts:["a+b","ab","a^b","max(a,b)"], ans:1}
        ];
        for (let i=0;i<count;i++){
          const s = stems[i%stems.length];
          add({ id:`cnt-${i+1}`, q:s.q, options:s.opts, answer:s.ans });
        } break;
      }
      case 'binomial': {
        for (let i=0;i<count;i++){
          const n = 5 + (i%6), k = (i%Math.min(n,4));
          add({ id:`binom-${i+1}`, q:`C(${n},${k}) teller …`,
            options:["ordnede utvalg","uordnede utvalg","permutasjoner med repetisjon","antall funksjoner fra k til n"], answer:1 });
        } break;
      }
      case 'prob_basic': {
        const stems = [
          {q:"Hvis P(A)=0.3 og P(B)=0.4 og A,B er disjunkte, P(A∪B)= …", opts:["0.7","0.12","0.3","0.4"], ans:0},
          {q:"Komplementregelen sier at P(A^c)= …", opts:["1-P(A)","P(A)","P(A∩B)","0"], ans:0}
        ];
        for (let i=0;i<count;i++){
          const s = stems[i%stems.length];
          add({ id:`prob-${i+1}`, q:s.q, options:s.opts, answer:s.ans });
        } break;
      }

      // Kapittel 4 – grafer/trær
      case 'graph_defs': {
        const stems = [
          {q:"Graden til et hjørne v i en enkel graf er …", opts:["Antall kanter som møter v","Antall hjørner i grafen","Antall komponenter","Antall sykler"], ans:0},
          {q:"En graf er sammenhengende hvis …", opts:["Det finnes en sti mellom alle par av hjørner","Den har ingen sykler","Den er komplett","Den er regular"], ans:0}
        ];
        for (let i=0;i<count;i++){
          const s = stems[i%stems.length];
          add({ id:`gdef-${i+1}`, q:s.q, options:s.opts, answer:s.ans });
        } break;
      }
      case 'trees_props': {
        const stems = [
          {q:"Et tre er …", opts:["sammenhengende graf uten sykler","graf med minst én sykel","komplett graf","eulergraf"], ans:0},
          {q:"For et tre med |V| noder gjelder at |E|= …", opts:["|V|-1","|V|","|V|+1","2|V|"], ans:0}
        ];
        for (let i=0;i<count;i++){
          const s = stems[i%stems.length];
          add({ id:`tree-${i+1}`, q:s.q, options:s.opts, answer:s.ans });
        } break;
      }
      case 'graph_alg': {
        const stems = [
          {q:"En eulergraf er en graf som …", opts:["har en lukket vandring som bruker hver kant én gang","har en Hamiltonsk sykel","er bipartitt","er komplett"], ans:0},
          {q:"En Hamiltonsk sykel …", opts:["besøker alle hjørner nøyaktig én gang","bruker hver kant én gang","krever at alle grader er partall","er det samme som eulerkrets"], ans:0}
        ];
        for (let i=0;i<count;i++){
          const s = stems[i%stems.length];
          add({ id:`galg-${i+1}`, q:s.q, options:s.opts, answer:s.ans });
        } break;
      }
      default: break;
    }
    return out;
  }

  // Utvid rå-banken (maler + enkel fyll) til full bank, min 150 pr. tema
  function expandGenerators(bank){
    const out = {};
    for (const [topic, arr] of Object.entries(bank || {})){
      const expanded = [];
      for (const item of arr){
        if (item && item.kind === 'template'){
          expanded.push(...materializeTemplate(item));
        } else if (item && item.q && (Array.isArray(item.options) || Array.isArray(item.opts))) {
          const cloned = {...item};
          if (!cloned.options && cloned.opts) cloned.options = cloned.opts;
          expanded.push(cloned);
        }
      }
      while (expanded.length < 150){
        const filler = makeEasyFiller(expanded.length + 1);
        const src = (arr.find(x=>x && x.source) || {}).source || {};
        filler.source = filler.source || src;
        expanded.push(filler);
      }
      out[topic] = shuffle(expanded).slice(0, Math.max(150, expanded.length));
    }
    return out;
  }

  // ---------- LOAD BANK ----------
  async function loadBank(){
    const status = $('#bank-status');

    // 1) localStorage?
    const stored = localStorage.getItem(LS_BANK_KEY);
    if (stored){
      try {
        RawBank   = JSON.parse(stored);
        window.Bank = expandGenerators(RawBank);
        if (status) status.textContent = `Lest fra lokal lagring (${Object.keys(Bank).length} tema)`;
        refreshTopicSelect();
        return;
      } catch {}
    }

    // 2) dm_spm_bank.json ved siden av index.html?
    try {
      const res = await fetch('dm_spm_bank.json', { cache: 'no-store' });
      if (res.ok){
        RawBank = await res.json();
        window.Bank = expandGenerators(RawBank);
        if (status) status.textContent = `Lest dm_spm_bank.json (${Object.keys(Bank).length} tema)`;
        refreshTopicSelect();
        return;
      }
    } catch {}

    // 3) fallback
    RawBank   = window.FallbackBank || {};
    window.Bank = expandGenerators(RawBank);
    if (status) status.textContent = `Fant ikke dm_spm_bank.json – bruker fallback (kun demo)`;
    refreshTopicSelect();
  }

  function refreshTopicSelect(){
    const sel = $('#topic');
    if (!sel) return;
    sel.innerHTML = '';
    const keys = Object.keys(window.Bank || {});
    if (!keys.length){
      const opt = document.createElement('option');
      opt.textContent = 'Ingen tema funnet';
      opt.value = '';
      sel.appendChild(opt);
      return;
    }
    keys.forEach(k => {
      const n = Array.isArray(Bank[k]) ? Bank[k].length : 0;
      const opt = document.createElement('option');
      opt.value = k;
      opt.textContent = `${k} (spm: ${n})`;
      sel.appendChild(opt);
    });
  }

  // ---------- IMPORT/EXPORT BANK ----------
  $('#importBank')?.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try{
      const txt = await file.text();
      const obj = JSON.parse(txt);
      if (obj && typeof obj === 'object'){
        RawBank = obj;
        localStorage.setItem(LS_BANK_KEY, JSON.stringify(obj));  // lagre rå
        window.Bank = expandGenerators(obj);                      // bruk utvidet
        $('#bank-status').textContent = `Importert fra fil (${Object.keys(Bank).length} tema)`;
        refreshTopicSelect();
        alert('Spørsmålsbank importert.');
      } else {
        alert('Kunne ikke lese JSON som objekt.');
      }
    }catch(err){
      alert('Feil ved import: ' + err.message);
    }finally{
      e.target.value = '';
    }
  });

  $('#exportBank')?.addEventListener('click', () => {
    // eksporter utvidet bank slik den brukes nå
    const blob = new Blob([JSON.stringify(window.Bank || {}, null, 2)], {type:'application/json'});
    downloadBlob(blob, 'dm_spm_bank.json');
  });
  $('#reloadBank')?.addEventListener('click', loadBank);

  // Åpne/vis kildeinfo for et spørsmål
function openSource(src){
  if (!src || (typeof src !== 'object')) {
    alert('Ingen kilde oppgitt for dette spørsmålet.');
    return;
  }
  const { file, page, quote, url } = src;

  // Hvis vi har direkte URL -> åpne i ny fane
  if (url && /^https?:\/\//i.test(url)){
    window.open(url, '_blank', 'noopener');
    return;
  }

  // Hvis "file" ser ut som en nettadresse -> åpne
  if (file && /^https?:\/\//i.test(file)){
    window.open(file, '_blank', 'noopener');
    return;
  }

  // Ellers vis et lite sammendrag i en dialog
  const lines = [];
  if (file)  lines.push(`Fil/kilde: ${file}`);
  if (page)  lines.push(`Side: ${page}`);
  if (quote) lines.push(`Sitat/notat:\n${quote}`);
  if (!lines.length) lines.push('Ingen detaljer tilgjengelig.');
  alert(lines.join('\n'));
}
  // ---------- QUIZ ENGINE ----------
  function startQuiz(topic){
    if (!topic || !Bank[topic] || !Array.isArray(Bank[topic]) || !Bank[topic].length){
      alert('Tema mangler eller har ingen spørsmål.');
      return;
    }
    const pool = Bank[topic].slice();
    const total = 10;
    const picked = [];
    const usedIdx = new Set();
    while (picked.length < total){
      if (pool.length >= 10){
        let i; do { i = Math.floor(Math.random()*pool.length); } while (usedIdx.has(i));
        usedIdx.add(i);
        picked.push(pool[i]);
      } else {
        let i = Math.floor(Math.random()*pool.length);
        const q = pool[i];
        if (picked.length === 0 || picked[picked.length-1] !== q) picked.push(q);
      }
    }
    window.__CURRENT = { topic, picked, index: 0, score: 0, answers: [] };
    $('#activeTopic').textContent = topic;
    $('#score').textContent = '0';
    renderQuestion();
    setScreen('#screen-quiz');
  }
  window.__startQuiz = startQuiz;

  function renderQuestion(){
    const C = __CURRENT;
    if (!C) return;
    if (C.index >= C.picked.length){ showResult(); return; }

    const q = C.picked[C.index];
    $('#qIndex').textContent = (C.index+1).toString();
    $('#qText').textContent  = q.q || '(mangler spørsmålstekst)';

    const optsRoot = $('#qOptions');
    optsRoot.innerHTML = '';

    const opts = Array.isArray(q.options) ? q.options
               : Array.isArray(q.opts)    ? q.opts
               : [];
    opts.forEach((text, idx) => {
      const btn = document.createElement('button');
      btn.className = 'option-btn';
      btn.type = 'button';
      btn.setAttribute('data-idx', String(idx));
      btn.innerHTML = `<span class="muted small">(${String.fromCharCode(65+idx)})</span> ${text}`;
      btn.addEventListener('click', () => handleAnswer(idx));
      optsRoot.appendChild(btn);
    });

    $('#nextBtn').disabled = false; // "Neste" = hopp over
    $('#feedback').textContent = '';
    focusFirstInteractive($('#screen-quiz'));
  }

  async function handleAnswer(idx){
    const C = __CURRENT; if (!C) return;
    const q = C.picked[C.index];
    const correctIdx = typeof q.answer === 'number' ? q.answer : null;

    const optionBtns = $$('#qOptions .option-btn');
    optionBtns.forEach((b,i) => { if (i === correctIdx) b.classList.add('correct'); });

    let ok = false;
    if (idx == null){
      $('#feedback').innerHTML = `<span class="bad">(blank)</span>`;
    } else {
      if (iEquals(idx, correctIdx)){ ok = true; C.score++; }
      optionBtns[idx]?.classList.add(ok ? 'correct' : 'wrong');
      $('#feedback').innerHTML = ok ? `<span class="ok">Riktig!</span>` : `<span class="bad">Feil</span>`;
    }
    $('#score').textContent = String(C.score);
    C.answers.push({ chosen: idx, correct: ok, q });

    await sleep(400);
    C.index++;
    if (C.index >= 10) showResult(); else renderQuestion();
  }

  $('#skipBtn')?.addEventListener('click', () => handleAnswer(null));
  $('#nextBtn')?.addEventListener('click', () => handleAnswer(null)); // behandle som hopp over

  function showResult(){
    const C = __CURRENT;
    $('#finalScore').textContent = String(C.score);
    $('#finalTotal').textContent = String(C.picked.length);

    const body = $('#fasitTable tbody');
    body.innerHTML = '';
    C.answers.forEach((a,i) => {
      const tr = document.createElement('tr');
      const q = a.q || {};
      const opts = Array.isArray(q.options) ? q.options
                 : Array.isArray(q.opts)    ? q.opts
                 : [];
      const right     = (typeof q.answer === 'number' && opts[q.answer] != null) ? opts[q.answer] : '(mangler)';
      const chosenTxt = a.chosen == null ? '(blank)' : (opts[a.chosen] ?? '(ukjent)');
      const mark      = a.chosen == null ? '(blank)' : (a.correct ? '✅' : '❌');

      const src  = q.source || {};
      const srcStr = [src.file, src.page, src.quote].filter(Boolean).join(' – ');

      tr.innerHTML = `
        <td>${i+1}</td>
        <td>${escapeHTML(q.q || '')}</td>
        <td>${escapeHTML(chosenTxt)} ${mark}</td>
        <td>${escapeHTML(right)}</td>
        <td>${escapeHTML(srcStr)}</td>
      `;
      body.appendChild(tr);
    });
    setScreen('#screen-result');
  }

  function escapeHTML(s){
    return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }

  // ---------- RESULTS STORAGE ----------
  function getResults(){ try { return JSON.parse(localStorage.getItem(LS_RESULTS_KEY) || '[]'); } catch { return []; } }
  function setResults(arr){ localStorage.setItem(LS_RESULTS_KEY, JSON.stringify(arr)); }

  $('#saveAttempt')?.addEventListener('click', () => {
    if (!__CURRENT) return;
    const arr = getResults();
    arr.push({ ts: Date.now(), topic: __CURRENT.topic, score: __CURRENT.score, total: __CURRENT.picked.length });
    setResults(arr);
    alert('Forsøket er lagret.');
  });
  $('#resetResults')?.addEventListener('click', () => {
    if (confirm('Slette alle resultater?')){
      localStorage.removeItem(LS_RESULTS_KEY);
      alert('Resultater slettet.');
    }
  });
  $('#exportCSV')?.addEventListener('click', () => {
    const rows = [['timestamp','tema','poeng','total']];
    getResults().forEach(r => rows.push([new Date(r.ts).toISOString(), r.topic, r.score, r.total]));
    const csv = asCSV(rows);
    const blob = new Blob([csv], {type:'text/csv'});
    const url  = downloadBlob(blob, 'dm_resultater.csv');
    window.__exportCSV = () => url; // QA hook
  });
  window.__exportCSV = () => {
    const rows = [['timestamp','tema','poeng','total']];
    getResults().forEach(r => rows.push([new Date(r.ts).toISOString(), r.topic, r.score, r.total]));
    const csv = asCSV(rows);
    const blob = new Blob([csv], {type:'text/csv'});
    return downloadBlob(blob, 'dm_resultater.csv');
  };

  // ---------- OVERVIEW ----------
  function renderOverview(){
    const data = getResults();
    // table
    const tbody = $('#attemptsTable tbody');
    tbody.innerHTML = '';
    data.slice().reverse().forEach(r => {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${escapeHTML(fmtTime(r.ts))}</td><td>${escapeHTML(r.topic)}</td><td>${r.score}</td><td>${r.total}</td>`;
      tbody.appendChild(tr);
    });
    // charts (enkle canvas)
    const labels = [];
    const sums   = {};
    const counts = {};
    data.forEach(r => { labels.includes(r.topic) || labels.push(r.topic);
                        sums[r.topic]=(sums[r.topic]||0)+r.score; counts[r.topic]=(counts[r.topic]||0)+1; });
    const avgs = labels.map(k => counts[k]? sums[k]/counts[k] : 0);
    drawBars($('#barChart'), labels, avgs, 0, 10);

    const last = data.slice(-30);
    const xs   = last.map((_,i)=>i+1);
    const ys   = last.map(r => r.score);
    drawLine($('#lineChart'), xs, ys, 0, 10);
  }
  function drawBars(canvas, labels, values, min, max){
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0,0,canvas.width,canvas.height);
    const W = canvas.width, H = canvas.height, pad = 40;
    ctx.beginPath(); ctx.moveTo(pad, pad); ctx.lineTo(pad, H-pad); ctx.lineTo(W-pad, H-pad); ctx.stroke();
    if (!labels.length) return;
    const barW = (W - pad*2) / labels.length * 0.7;
    const step = (W - pad*2) / labels.length;
    labels.forEach((lab,i) => {
      const v = values[i];
      const h = (v - min) / (max - min) * (H - pad*2);
      const x = pad + i*step + (step - barW)/2;
      const y = H - pad - h;
      ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--primary');
      ctx.fillRect(x, y, barW, h);
      ctx.fillStyle = 'currentColor';
      ctx.font = '12px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(lab, x+barW/2, H - pad + 14);
    });
  }
  function drawLine(canvas, xs, ys, min, max){
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0,0,canvas.width,canvas.height);
    const W = canvas.width, H = canvas.height, pad = 40;
    ctx.beginPath(); ctx.moveTo(pad, pad); ctx.lineTo(pad, H-pad); ctx.lineTo(W-pad, H-pad); ctx.stroke();
    if (!xs.length) return;
    const xscale = (W - pad*2) / (xs.length-1 || 1);
    const yscale = (H - pad*2) / (max - min);
    ctx.beginPath();
    xs.forEach((xv,i) => {
      const x = pad + i*xscale;
      const y = H - pad - (ys[i]-min)*yscale;
      if (i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
    });
    ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--primary');
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // ---------- NAV ----------
  $('#toMenuBtn')     ?.addEventListener('click', () => setScreen('#screen-menu'));
  $('#toOverviewBtn') ?.addEventListener('click', () => { setScreen('#screen-overview'); renderOverview(); });
  $('#backToMenu')    ?.addEventListener('click', () => setScreen('#screen-menu'));
  $('#startBtn')      ?.addEventListener('click', () => { const t = $('#topic').value; startQuiz(t); });
  $('#quick10')       ?.addEventListener('click', () => { const t = $('#topic').value; startQuiz(t); });

  // ---------- KEYBOARD ----------
  document.addEventListener('keydown', (e) => {
    const scrQuiz = !$('#screen-quiz')?.classList.contains('hidden');
    if (!scrQuiz) return;
    if (e.key >= '1' && e.key <= '4'){
      const idx = Number(e.key) - 1;
      const btn = $$('#qOptions .option-btn')[idx];
      if (btn){ e.preventDefault(); btn.click(); }
    } else if (e.key.toLowerCase() === 's'){
      e.preventDefault(); $('#skipBtn')?.click();
    } else if (e.key.toLowerCase() === 'n'){
      e.preventDefault(); $('#nextBtn')?.click();
    } else if (e.key === 'Enter'){
      const first = $$('#qOptions .option-btn')[0];
      if (first){ e.preventDefault(); first.click(); }
    }
  });

  // ---------- ZIP PACK ----------
  $('#downloadZip')?.addEventListener('click', async () => {
    const files = [
      { path: 'index.html', data: document.documentElement.outerHTML },
      { path: 'style.css',  data: await fetchTextLocal('style.css') },
      { path: 'app.js',     data: await fetchTextLocal('app.js') },
      { path: 'zipper.js',  data: await fetchTextLocal('zipper.js') },
      { path: 'README.txt', data: makeReadme() },
      { path: 'dm_spm_bank.json', data: JSON.stringify(RawBank || {}, null, 2) }, // ta med råbank for deling
    ];
    const blob = await window.SimpleZip.createZip(files);
    downloadBlob(blob, 'diskret_quiz_offline.zip');
  });

  async function fetchTextLocal(path){
    try {
      const res = await fetch(path, {cache:'no-store'});
      if (res.ok) return await res.text();
    } catch {}
    if (path.endsWith('app.js'))    return '/* app.js unavailable while running from file:// */';
    if (path.endsWith('style.css')) return '/* style.css unavailable while running from file:// */';
    if (path.endsWith('zipper.js')) return '/* zipper.js unavailable while running from file:// */';
    return '';
  }
  function makeReadme(){
    return [
      'Diskret matematikk – Quiz (offline)',
      '==================================',
      '',
      'Åpne lokalt:',
      '- Dobbeltklikk index.html. Fungerer uten nett og uten build.',
      '',
      'Spørsmålsbank:',
      '- dm_spm_bank.json lastes automatisk ved oppstart.',
      '- Eller bruk "Importer bank" for å laste en JSON-fil (lagres i localStorage).',
      '',
      'Resultater: exporter CSV fra menyen.',
      '',
      'Tastatursnarveier: 1–4 (valg), N (neste/hopp), S (hopp), Enter (første valg).'
    ].join('\n');
  }

  // ---------- INIT ----------
  window.addEventListener('load', async () => {
    await loadBank();
    setScreen('#screen-menu');
    // Opprett Kilde-knapp ved oppstart hvis den ikke finnes
const ensureSourceBtn = () => {
  const quizFooter = document.querySelector('#screen-quiz .actions, #screen-quiz .btn-row, #screen-quiz');
  if (!quizFooter) return;
  if (!document.getElementById('sourceBtn')){
    const btn = document.createElement('button');
    btn.id = 'sourceBtn';
    btn.type = 'button';
    btn.className = 'secondary';
    btn.textContent = 'Kilde';
    // legg den etter "Hopp over" hvis mulig, ellers bare sist i quiz-skjermen
    const skip = document.getElementById('skipBtn');
    if (skip && skip.parentNode){
      skip.parentNode.insertBefore(btn, skip.nextSibling);
    } else {
      quizFooter.appendChild(btn);
    }
  }
};
ensureSourceBtn();
  });
})();