/* CCG file check for the web shop – slim customer version of the prepress check.
   Needs pdf-lib 1.17.1 (window.PDFLib) and pdf.js 3.11.174 (window.pdfjsLib) on the page.
   Nothing is uploaded or changed by this code: it reads the PDF in the browser, shows the customer what could go wrong,
   and hands the shop a result (issues, customer's choice, to-do list for the order dashboard).

   Use:
     const fc = CCGFileCheck.mount(container, {
       lang: 'fr' | 'en' | 'nl',
       getFile: () => File,                       // the file the customer uploaded in the shop
       getOrder: () => ({ w: 148, h: 210, paper: 'coated' | 'uncoated', bleed: 3 }),   // finished size in mm, paper type
       onReplace: () => {},                       // customer wants to send another file: open the shop's upload
       onDecision: (result) => {},                // customer confirmed a choice; result.decision, result.todo …
     });
     fc.run();  fc.reset();  fc.setLang('nl');  fc.result
*/
(function () {
  'use strict';
  const MM = 72 / 25.4;
  const DEEP = 12;                 // pages that are rendered (bleed at the edges, image resolution, preview)
  const CCG_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';   // the shop can set window.__pdfWorkerSrc to its own copy
  const OPT = { bleed: 3, ppiBad: 150, ppiWarn: 220, sizeTol: 1 };

  /* ------------------------------------------------------------------ texts */
  const S = {
    fr: {
      btn: 'Vérifiez votre fichier ici', again: 'Vérifier à nouveau', busy: 'Vérification en cours…',
      err: 'Ce fichier ne peut pas être lu. Envoyez un PDF.', notpdf: 'La vérification fonctionne avec des fichiers PDF.',
      sumOk: 'Tout est bon. Votre fichier est prêt pour l’impression.',
      sumFix: 'Votre fichier peut être imprimé. {n} point(s) à voir avant.',
      sumBad: '{n} point(s) à corriger pour un bon résultat.',
      order: 'Commande : {w} × {h} mm, papier {p}', coated: 'couché', uncoated: 'non couché',
      pages: '{n} page(s)', page: 'Page {i} / {n}', sol: 'Solution : ',
      format: 'Format', bleed: 'Fond perdu', fonts: 'Polices', images: 'Images', colour: 'Couleurs', profile: 'Profil couleur',
      fmtOk: '{w} × {h} mm, comme commandé.',
      fmtScale: 'Votre fichier : {fw} × {fh} mm. Commande : {w} × {h} mm. Les proportions sont les mêmes.',
      fmtScaleFix: 'nous adaptons la taille ({pct} %), ou envoyez un fichier au bon format.',
      fmtBad: 'Votre fichier : {fw} × {fh} mm. Commande : {w} × {h} mm.',
      fmtBadFix: 'envoyez un fichier au bon format, ou changez le format de la commande.',
      fmtSome: '{k} page(s) sur {n} n’ont pas le format commandé.',
      blOk: 'Fond perdu de {b} mm présent.', blNone: 'Marges blanches tout autour : pas besoin de fond perdu.',
      blMiss: 'Pas assez de fond perdu. Un filet blanc peut apparaître au bord après la coupe.',
      blFix: 'exportez avec {b} mm de fond perdu, ou nous prolongeons les bords (voir l’aperçu).',
      foOk: 'Toutes les polices sont incorporées.', foNone: 'Pas de polices dans le fichier (texte vectorisé ou image).',
      foBad: '{n} police(s) non incorporée(s) : {l}. Le texte peut changer à l’impression.',
      foFix: 'exportez le PDF avec les polices incorporées, ou vectorisez le texte.',
      imOk: 'Résolution suffisante (la plus basse : {p} ppi).', imNone: 'Pas d’images dans le fichier.',
      imWarn: 'Image la plus basse : {p} ppi (page {g}). Elle peut paraître un peu floue.',
      imBad: 'Image la plus basse : {p} ppi (page {g}). Elle sera floue ou pixélisée.',
      imFix: 'utilisez une image plus grande. Idéal : 300 ppi à la taille imprimée.',
      coRgb: 'Le fichier contient du RVB ({l}). Nous imprimons en CMJN : les couleurs très vives sortent plus ternes.',
      coRgbFix: 'exportez en CMJN, ou nous convertissons pour vous.',
      coSpot: 'Tons directs ({l}) : imprimés en CMJN, la teinte peut différer.',
      rgbImg: '{n} image(s)', rgbVec: 'textes ou formes',
      prOk: '{p}. C’est le bon profil pour ce papier.',
      prNone: 'Pas de profil dans le fichier. Nous imprimons avec {t}.',
      prClass: 'Fichier préparé pour papier {a} ({p}). Votre papier est {b} : nous adaptons vers {t}.',
      prOther: 'Profil du fichier : {p}. Nous adaptons vers {t}, notre standard pour ce papier.',
      pvFile: 'Votre fichier', pvFix: 'Après correction', pvCut: 'ligne de coupe', pvOff: 'ce qui dépasse est coupé', pvNote: 'Aperçu, pas une épreuve couleur.',
      ask: 'Comment voulez-vous continuer ?',
      aNew: 'Envoyer un nouveau fichier', aNewS: 'vous corrigez et remplacez le fichier',
      aFix: 'Click Click corrige', aFixS: 'nous appliquons les solutions proposées',
      aAsIs: 'Imprimer tel quel', aAsIsS: 'sans correction',
      wAsIs: 'D’accord, nous imprimons ce fichier tel quel. Attention : le résultat imprimé sera différent de ce que vous voyez à l’écran.',
      wFix: 'D’accord, nous corrigeons ce que nous pouvons. Le résultat imprimé peut quand même différer un peu de ce que vous voyez à l’écran.',
      wWe: 'Nous corrigeons :', wCant: 'Reste tel quel :', wConcern: 'Concerné :',
      confirm: 'Je confirme', back: 'Retour', replace: 'Remplacer le fichier',
      doneAsIs: 'Noté : impression tel quel.', doneFix: 'Noté : Click Click corrige le fichier.', doneNote: 'Vous pouvez encore remplacer le fichier avant de commander.',
      zoom: 'Cliquez sur l’image pour l’agrandir.', loupe: 'Loupe : passez sur l’image, ou touchez-la, pour voir les détails.', close: 'Fermer', saving: 'Nous préparons le fichier corrigé…',
      wNew: 'Un nouveau fichier corrigé est enregistré avec votre commande.', doneFile: 'Nouveau fichier enregistré : {f}', doneIn: 'Corrigé dans ce fichier :', doneLater: 'Nous faisons encore à l’atelier :',
      failFix: 'Le fichier corrigé n’a pas pu être créé ici. Nous faisons les corrections à l’atelier.',
      tBleed: 'fond perdu ajouté', tRgb: 'conversion RVB → CMJN', tScale: 'taille adaptée', tSpot: 'tons directs → CMJN',
    },
    en: {
      btn: 'Check your file here', again: 'Check again', busy: 'Checking…',
      err: 'This file cannot be read. Please send a PDF.', notpdf: 'The check works with PDF files.',
      sumOk: 'All good. Your file is ready for print.',
      sumFix: 'Your file can be printed. {n} point(s) to look at first.',
      sumBad: '{n} point(s) to fix for a good result.',
      order: 'Order: {w} × {h} mm, {p} paper', coated: 'coated', uncoated: 'uncoated',
      pages: '{n} page(s)', page: 'Page {i} / {n}', sol: 'Fix: ',
      format: 'Size', bleed: 'Bleed', fonts: 'Fonts', images: 'Images', colour: 'Colours', profile: 'Colour profile',
      fmtOk: '{w} × {h} mm, as ordered.',
      fmtScale: 'Your file: {fw} × {fh} mm. Order: {w} × {h} mm. The proportions are the same.',
      fmtScaleFix: 'we resize it ({pct}%), or send a file in the right size.',
      fmtBad: 'Your file: {fw} × {fh} mm. Order: {w} × {h} mm.',
      fmtBadFix: 'send a file in the right size, or change the size of the order.',
      fmtSome: '{k} of {n} page(s) do not have the ordered size.',
      blOk: '{b} mm bleed present.', blNone: 'White margins all around: no bleed needed.',
      blMiss: 'Not enough bleed. A thin white line can show at the edge after cutting.',
      blFix: 'export with {b} mm bleed, or we extend the edges (see preview).',
      foOk: 'All fonts are embedded.', foNone: 'No fonts in the file (text is outlined or an image).',
      foBad: '{n} font(s) not embedded: {l}. The text can change in print.',
      foFix: 'export the PDF with fonts embedded, or convert the text to outlines.',
      imOk: 'Resolution is fine (lowest: {p} ppi).', imNone: 'No images in the file.',
      imWarn: 'Lowest image: {p} ppi (page {g}). It may look slightly soft.',
      imBad: 'Lowest image: {p} ppi (page {g}). It will look blurry or pixelated.',
      imFix: 'use a larger image. Ideal: 300 ppi at print size.',
      coRgb: 'The file contains RGB ({l}). We print in CMYK: very bright colours come out duller.',
      coRgbFix: 'export in CMYK, or we convert it for you.',
      coSpot: 'Spot colours ({l}): printed in CMYK, the shade can differ.',
      rgbImg: '{n} image(s)', rgbVec: 'text or shapes',
      prOk: '{p}. The right profile for this paper.',
      prNone: 'No profile in the file. We print with {t}.',
      prClass: 'File prepared for {a} paper ({p}). Your paper is {b}: we adjust to {t}.',
      prOther: 'Profile in the file: {p}. We adjust to {t}, our standard for this paper.',
      pvFile: 'Your file', pvFix: 'After correction', pvCut: 'cut line', pvOff: 'everything outside it is cut off', pvNote: 'Preview, not a colour proof.',
      ask: 'How do you want to continue?',
      aNew: 'Send a new file', aNewS: 'you fix it and replace the file',
      aFix: 'Click Click fixes it', aFixS: 'we apply the proposed fixes',
      aAsIs: 'Print as it is', aAsIsS: 'no correction',
      wAsIs: 'OK, we print this file as it is. Please note: the printed result will be different from what you see on screen.',
      wFix: 'OK, we fix what we can. The printed result can still differ a little from what you see on screen.',
      wWe: 'We fix:', wCant: 'Stays as it is:', wConcern: 'Concerned:',
      confirm: 'I confirm', back: 'Back', replace: 'Replace the file',
      doneAsIs: 'Noted: print as it is.', doneFix: 'Noted: Click Click fixes the file.', doneNote: 'You can still replace the file before ordering.',
      zoom: 'Click the image to enlarge it.', loupe: 'Magnifier: move over the image, or touch it, to see the details.', close: 'Close', saving: 'Preparing the corrected file…',
      wNew: 'A new, corrected file is saved with your order.', doneFile: 'New file saved: {f}', doneIn: 'Corrected in this file:', doneLater: 'We still do in the workshop:',
      failFix: 'The corrected file could not be made here. We make the corrections in the workshop.',
      tBleed: 'bleed added', tRgb: 'RGB → CMYK conversion', tScale: 'size adjusted', tSpot: 'spot colours → CMYK',
    },
    nl: {
      btn: 'Controleer hier je bestand', again: 'Opnieuw controleren', busy: 'Bezig met controleren…',
      err: 'Dit bestand kan niet gelezen worden. Stuur een pdf.', notpdf: 'De controle werkt met pdf-bestanden.',
      sumOk: 'Alles in orde. Je bestand is klaar om te drukken.',
      sumFix: 'Je bestand kan gedrukt worden. Eerst {n} punt(en) om na te kijken.',
      sumBad: '{n} punt(en) te verbeteren voor een goed resultaat.',
      order: 'Bestelling: {w} × {h} mm, {p} papier', coated: 'gestreken', uncoated: 'ongestreken',
      pages: '{n} pagina(’s)', page: 'Pagina {i} / {n}', sol: 'Oplossing: ',
      format: 'Formaat', bleed: 'Afloop', fonts: 'Lettertypes', images: 'Beelden', colour: 'Kleuren', profile: 'Kleurprofiel',
      fmtOk: '{w} × {h} mm, zoals besteld.',
      fmtScale: 'Je bestand: {fw} × {fh} mm. Bestelling: {w} × {h} mm. De verhoudingen zijn dezelfde.',
      fmtScaleFix: 'wij passen de grootte aan ({pct} %), of stuur een bestand in het juiste formaat.',
      fmtBad: 'Je bestand: {fw} × {fh} mm. Bestelling: {w} × {h} mm.',
      fmtBadFix: 'stuur een bestand in het juiste formaat, of wijzig het formaat van de bestelling.',
      fmtSome: '{k} van de {n} pagina(’s) hebben niet het bestelde formaat.',
      blOk: '{b} mm afloop aanwezig.', blNone: 'Witte marges rondom: geen afloop nodig.',
      blMiss: 'Te weinig afloop. Na het snijden kan er een wit randje zichtbaar zijn.',
      blFix: 'exporteer met {b} mm afloop, of wij verlengen de randen (zie voorbeeld).',
      foOk: 'Alle lettertypes zijn ingesloten.', foNone: 'Geen lettertypes in het bestand (tekst is omgezet naar contouren of beeld).',
      foBad: '{n} lettertype(s) niet ingesloten: {l}. De tekst kan veranderen bij het drukken.',
      foFix: 'exporteer de pdf met ingesloten lettertypes, of zet de tekst om naar contouren.',
      imOk: 'Resolutie is voldoende (laagste: {p} ppi).', imNone: 'Geen beelden in het bestand.',
      imWarn: 'Laagste beeld: {p} ppi (pagina {g}). Het kan wat onscherp lijken.',
      imBad: 'Laagste beeld: {p} ppi (pagina {g}). Het wordt wazig of korrelig.',
      imFix: 'gebruik een groter beeld. Ideaal: 300 ppi op drukformaat.',
      coRgb: 'Het bestand bevat RGB ({l}). Wij drukken in CMYK: heel felle kleuren worden doffer.',
      coRgbFix: 'exporteer in CMYK, of wij zetten het voor je om.',
      coSpot: 'Steunkleuren ({l}): gedrukt in CMYK, de tint kan afwijken.',
      rgbImg: '{n} beeld(en)', rgbVec: 'tekst of vormen',
      prOk: '{p}. Het juiste profiel voor dit papier.',
      prNone: 'Geen profiel in het bestand. Wij drukken met {t}.',
      prClass: 'Bestand gemaakt voor {a} papier ({p}). Je papier is {b}: wij passen aan naar {t}.',
      prOther: 'Profiel in het bestand: {p}. Wij passen aan naar {t}, onze standaard voor dit papier.',
      pvFile: 'Je bestand', pvFix: 'Na correctie', pvCut: 'snijlijn', pvOff: 'alles daarbuiten wordt weggesneden', pvNote: 'Voorbeeld, geen kleurproef.',
      ask: 'Hoe wil je verdergaan?',
      aNew: 'Een nieuw bestand sturen', aNewS: 'je verbetert en vervangt het bestand',
      aFix: 'Click Click verbetert', aFixS: 'wij passen de voorgestelde oplossingen toe',
      aAsIs: 'Drukken zoals het is', aAsIsS: 'zonder correctie',
      wAsIs: 'Oké, we drukken dit bestand zoals het is. Let op: het gedrukte resultaat zal anders zijn dan wat je op je scherm ziet.',
      wFix: 'Oké, we verbeteren wat we kunnen. Het gedrukte resultaat kan toch wat afwijken van wat je op je scherm ziet.',
      wWe: 'Wij verbeteren:', wCant: 'Blijft zoals het is:', wConcern: 'Het gaat om:',
      confirm: 'Ik bevestig', back: 'Terug', replace: 'Bestand vervangen',
      doneAsIs: 'Genoteerd: drukken zoals het is.', doneFix: 'Genoteerd: Click Click verbetert het bestand.', doneNote: 'Je kan het bestand nog vervangen voor je bestelt.',
      zoom: 'Klik op het beeld om het te vergroten.', loupe: 'Vergrootglas: beweeg over het beeld, of raak het aan, om de details te zien.', close: 'Sluiten', saving: 'We maken het verbeterde bestand…',
      wNew: 'Een nieuw, verbeterd bestand wordt bij je bestelling bewaard.', doneFile: 'Nieuw bestand bewaard: {f}', doneIn: 'Verbeterd in dit bestand:', doneLater: 'Dit doen we nog in het atelier:',
      failFix: 'Het verbeterde bestand kon hier niet gemaakt worden. We doen de correcties in het atelier.',
      tBleed: 'afloop toegevoegd', tRgb: 'omzetting RGB → CMYK', tScale: 'grootte aangepast', tSpot: 'steunkleuren → CMYK',
    },
  };
  const tx = (lang, k, v) => { let s = (S[lang] || S.fr)[k]; if (s === undefined) s = S.fr[k] || k; return v ? s.replace(/\{(\w+)\}/g, (m, x) => (v[x] !== undefined ? v[x] : m)) : s; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const f1 = (n) => { const r = Math.round(n * 10) / 10; return String(Number.isInteger(r) ? r : r.toFixed(1)); };

  /* ------------------------------------------------------------------ reading the PDF (same logic as the prepress tool) */
  const P = () => window.PDFLib;
  const lk = (ctx, o) => (o instanceof P().PDFRef ? ctx.lookup(o) : o);
  const txt = (o) => { try { if (!o) return ''; if (o instanceof P().PDFString || o instanceof P().PDFHexString || o instanceof P().PDFName) return o.decodeText(); return String(o); } catch (e) { return ''; } };
  function csKind(ctx, cs, depth) {
    const L = P(); depth = depth || 0; cs = lk(ctx, cs); if (!cs || depth > 5) return { k: '?' };
    if (cs instanceof L.PDFName) { const n = cs.decodeText(); if (n === 'DeviceRGB' || n === 'RGB' || n === 'CalRGB') return { k: 'RGB' }; if (n === 'DeviceCMYK' || n === 'CMYK') return { k: 'CMYK' }; return { k: n }; }
    if (cs instanceof L.PDFArray) {
      const head = lk(ctx, cs.get(0)), h = head instanceof L.PDFName ? head.decodeText() : '';
      if (h === 'ICCBased') { const st = lk(ctx, cs.get(1)); const N = st && st.dict ? lk(ctx, st.dict.get(L.PDFName.of('N'))) : null; const n = N ? N.asNumber() : 0; return { k: n === 3 ? 'RGB' : n === 4 ? 'CMYK' : n === 1 ? 'Gray' : 'ICC' }; }
      if (h === 'Indexed' || h === 'I') return csKind(ctx, cs.get(1), depth + 1);
      if (h === 'Separation') return { k: 'Spot', names: [txt(lk(ctx, cs.get(1)))] };
      if (h === 'DeviceN') { const arr = lk(ctx, cs.get(1)), names = []; if (arr instanceof L.PDFArray) for (let i = 0; i < arr.size(); i++) names.push(txt(lk(ctx, arr.get(i)))); return { k: 'DeviceN', names }; }
      if (h === 'CalRGB' || h === 'Lab') return { k: 'RGB' };
      return { k: h || '?' };
    }
    return { k: '?' };
  }
  const PROCESS = new Set(['Cyan', 'Magenta', 'Yellow', 'Black', 'None', 'All']);
  function docScan(doc) {
    const L = P(), ctx = doc.context, N = (k) => L.PDFName.of(k);
    const out = { fonts: [], rgbImages: 0, rgbVector: false, spots: new Set(), oi: '', oiId: '' };
    const seen = new Set();
    const csDict = (d) => { d = lk(ctx, d); if (!(d instanceof L.PDFDict)) return; for (const [, v] of d.entries()) { const r = csKind(ctx, v); if (r.k === 'RGB') out.rgbVector = true; (r.names || []).forEach((n) => { if (!PROCESS.has(n)) out.spots.add(n); }); } };
    for (const [ref, obj] of ctx.enumerateIndirectObjects()) {
      if (obj instanceof L.PDFDict && !(obj instanceof L.PDFRawStream)) {
        const t = lk(ctx, obj.get(N('Type')));
        if (t instanceof L.PDFName && t.decodeText() === 'Font' && !seen.has(ref.toString())) {
          seen.add(ref.toString());
          const sub = txt(lk(ctx, obj.get(N('Subtype'))));
          if (sub === 'CIDFontType0' || sub === 'CIDFontType2') continue;
          let base = txt(lk(ctx, obj.get(N('BaseFont')))) || txt(lk(ctx, obj.get(N('Name'))));
          let fd = lk(ctx, obj.get(N('FontDescriptor')));
          if (sub === 'Type0') { const df = lk(ctx, obj.get(N('DescendantFonts'))); if (df instanceof L.PDFArray) { const d0 = lk(ctx, df.get(0)); if (d0) fd = lk(ctx, d0.get(N('FontDescriptor'))); } }
          if (!base && fd instanceof L.PDFDict) base = txt(lk(ctx, fd.get(N('FontName'))));
          let emb = sub === 'Type3';
          if (fd instanceof L.PDFDict) emb = emb || ['FontFile', 'FontFile2', 'FontFile3'].some((k) => fd.get(N(k)));
          out.fonts.push({ name: (base || '?').replace(/^[A-Z]{6}\+/, ''), emb });
        }
        const cs = obj.get(N('ColorSpace')); if (cs) csDict(cs);
      }
      if (obj instanceof L.PDFRawStream) {
        const d = obj.dict, st = txt(lk(ctx, d.get(N('Subtype'))));
        if (st === 'Image') {
          const im = lk(ctx, d.get(N('ImageMask'))); if (im && im.toString() === 'true') continue;
          const r = csKind(ctx, d.get(N('ColorSpace')));
          if (r.k === 'RGB') out.rgbImages++;
          (r.names || []).forEach((n) => { if (!PROCESS.has(n)) out.spots.add(n); });
        } else if (st === 'Form' || !st) {
          const res = lk(ctx, d.get(N('Resources'))); if (res instanceof L.PDFDict) { const cs = res.get(N('ColorSpace')); if (cs) csDict(cs); }
          if (!out.rgbVector && (st === 'Form' || d.get(N('Length')))) {
            try {
              if (d.get(N('Type')) || d.get(N('N')) || d.get(N('FunctionType'))) continue;
              const bytes = L.decodePDFRawStream(obj).decode();
              const s = new TextDecoder('latin1').decode(bytes.length > 3e6 ? bytes.subarray(0, 3e6) : bytes);
              if (/(?:^|[\s\]])-?[\d.]+\s+-?[\d.]+\s+-?[\d.]+\s+(?:rg|RG)(?=[\s\/\[]|$)/.test(s) || /\/DeviceRGB\s+(?:cs|CS)\b/.test(s)) out.rgbVector = true;
            } catch (e) {}
          }
        }
      }
    }
    doc.getPages().forEach((p) => { const res = p.node.Resources(); if (res) { const cs = res.get(N('ColorSpace')); if (cs) csDict(cs); } });
    const ois = doc.catalog.lookup(N('OutputIntents'));
    if (ois instanceof L.PDFArray && ois.size() > 0) { const d = lk(ctx, ois.get(0)); if (d instanceof L.PDFDict) { out.oiId = txt(lk(ctx, d.get(N('OutputConditionIdentifier')))) || ''; out.oi = txt(lk(ctx, d.get(N('Info')))) || txt(lk(ctx, d.get(N('OutputCondition')))) || out.oiId || 'output intent'; } }
    return out;
  }
  function box(page, key, inherit) {
    const L = P(); let node = page.node;
    for (let i = 0; i < (inherit ? 20 : 1) && node; i++) {
      const a = node.lookup(L.PDFName.of(key));
      if (a instanceof L.PDFArray) { const v = [0, 1, 2, 3].map((j) => a.lookup(j).asNumber()); return { x0: Math.min(v[0], v[2]), y0: Math.min(v[1], v[3]), x1: Math.max(v[0], v[2]), y1: Math.max(v[1], v[3]) }; }
      node = node.lookup(L.PDFName.of('Parent'));
    }
    return null;
  }
  const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
  async function imagePpi(page) {
    const OPS = window.pdfjsLib.OPS, ol = await page.getOperatorList();
    let ctm = [1, 0, 0, 1, 0, 0]; const stack = [], res = [];
    for (let i = 0; i < ol.fnArray.length; i++) {
      const fn = ol.fnArray[i], a = ol.argsArray[i];
      if (fn === OPS.save) stack.push(ctm.slice());
      else if (fn === OPS.restore) ctm = stack.pop() || [1, 0, 0, 1, 0, 0];
      else if (fn === OPS.transform) ctm = mul(ctm, a);
      else if (fn === OPS.paintFormXObjectBegin) { stack.push(ctm.slice()); if (a && a[0] && a[0].length === 6) ctm = mul(ctm, a[0]); }
      else if (fn === OPS.paintFormXObjectEnd) ctm = stack.pop() || [1, 0, 0, 1, 0, 0];
      else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject || fn === OPS.paintImageXObjectRepeat) {
        let w, h; if (fn === OPS.paintInlineImageXObject) { w = a[0] && a[0].width; h = a[0] && a[0].height; } else { w = a[1]; h = a[2]; }
        const dw = Math.hypot(ctm[0], ctm[1]), dh = Math.hypot(ctm[2], ctm[3]);
        if (w && h && dw > 3 && dh > 3) res.push({ ppi: Math.min(w / (dw / 72), h / (dh / 72)), wmm: dw / MM, hmm: dh / MM });
      }
    }
    return res;
  }

  /* ------------------------------------------------------------------ analysis */
  const near = (a, b, tol) => Math.abs(a - b) <= tol;
  async function analyse(bytes, order) {
    const L = P(), need = order.bleed != null ? order.bleed : OPT.bleed;
    const doc = await L.PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
    const scan = docScan(doc);
    try { const g = window.pdfjsLib.GlobalWorkerOptions; if (!g.workerSrc) g.workerSrc = window.__pdfWorkerSrc || CCG_WORKER; } catch (e) {}
    const pj = await window.pdfjsLib.getDocument({ data: bytes.slice(0), isEvalSupported: false, disableFontFace: !!window.__ccgNoFontFace }).promise;
    const n = doc.getPageCount(), pages = [];
    for (let i = 0; i < n; i++) {
      const p = doc.getPage(i);
      const media = box(p, 'MediaBox', true) || { x0: 0, y0: 0, x1: 595, y1: 842 };
      const crop = box(p, 'CropBox', true), trimExp = box(p, 'TrimBox'), bleedExp = box(p, 'BleedBox');
      const rot = ((p.getRotation().angle % 360) + 360) % 360;
      let trim = trimExp || crop || media;
      if (!trimExp) {   // no trim box: a page that is exactly "ordered size + equal bleed all around" is read as such
        const w = (trim.x1 - trim.x0) / MM, h = (trim.y1 - trim.y0) / MM;
        for (const [ow, oh] of [[order.w, order.h], [order.h, order.w]]) {
          const dx = (w - ow) / 2, dy = (h - oh) / 2;
          if (dx >= 1 && dx <= 6 && near(dx, dy, 0.6)) { trim = { x0: trim.x0 + dx * MM, y0: trim.y0 + dy * MM, x1: trim.x1 - dx * MM, y1: trim.y1 - dy * MM }; break; }
        }
      }
      const rb = bleedExp || media;
      const ex = { L: (trim.x0 - rb.x0) / MM, R: (rb.x1 - trim.x1) / MM, B: (trim.y0 - rb.y0) / MM, T: (rb.y1 - trim.y1) / MM };
      const pg = { i, trim, media, rot, w: (trim.x1 - trim.x0) / MM, h: (trim.y1 - trim.y0) / MM, boxBleed: Math.max(0, Math.min(ex.L, ex.R, ex.B, ex.T)), imgs: [], sides: null, canvas: null };
      if (rot === 90 || rot === 270) { const t = pg.w; pg.w = pg.h; pg.h = t; }
      if (i < DEEP) await deepPage(pj, pg, need);
      pages.push(pg);
    }
    try { pj.destroy(); } catch (e) {}
    return { scan, pages, need };
  }
  // Renders one page (for the preview) and reads from the picture where bleed is missing and how sharp the images are.
  async function deepPage(pj, pg, need) {
    const trim = pg.trim;
    try {
      const jp = await pj.getPage(pg.i + 1);
      try { pg.imgs = await imagePpi(jp); } catch (e) {}
      const v0 = jp.getViewport({ scale: 1 });
      const k = Math.min(16 * 25.4 / 72, 1300 / Math.max(v0.width, v0.height));      // long side about 1300 px whatever the format (small flyers too), at most 16 px per mm
      const vp = jp.getViewport({ scale: k });
      const cv = document.createElement('canvas'); cv.width = Math.ceil(vp.width); cv.height = Math.ceil(vp.height);
      const cx = cv.getContext('2d', { willReadFrequently: true }); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
      await jp.render({ canvasContext: cx, viewport: vp }).promise;
      const m = vp.transform, pt = (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];   // PDF point -> canvas pixel (handles rotated pages)
      const r = [...pt(trim.x0, trim.y0), ...pt(trim.x1, trim.y1)];
      pg.canvas = cv; pg.pxmm = k * MM;
      pg.tr = { x0: Math.min(r[0], r[2]), y0: Math.min(r[1], r[3]), x1: Math.max(r[0], r[2]), y1: Math.max(r[1], r[3]) };
      const px = (x0, y0, x1, y1) => { const a = pt(x0, y0), c = pt(x1, y1); return [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[0], c[0]), Math.max(a[1], c[1])]; };
      if (!pg.sides) { const e = edgeSides(cx, cv, trim, px, need); pg.sides = e.pdf; pg.vs = e.view; }
    } catch (e) { pg.err = String((e && e.message) || e); console.warn('CCG file check: page ' + (pg.i + 1) + ' not rendered', e); }
  }
  // Per side of the page: does artwork reach the cut line, and is there artwork in the bleed zone outside it?
  // Sides are found in PDF space (L, R, B, T of the unrotated page: what the corrected file needs) and also named as seen on screen (for the preview).
  function edgeSides(cx, cv, t, px, need) {
    const data = cx.getImageData(0, 0, cv.width, cv.height).data, W = cv.width, H = cv.height;
    const cov = (r) => {
      const x0 = Math.max(0, Math.floor(r[0])), y0 = Math.max(0, Math.floor(r[1])), x1 = Math.min(W, Math.ceil(r[2])), y1 = Math.min(H, Math.ceil(r[3]));
      if (x1 <= x0 || y1 <= y0) return -1;      // zone is outside the page: no bleed there at all
      let n = 0, c = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * W + x) * 4; n++; if (data[i] < 243 || data[i + 1] < 243 || data[i + 2] < 243) c++; }
      return n ? c / n : -1;
    };
    const a = 1.2 * MM, o0 = 0.6 * MM, o1 = Math.max(o0 + 0.5 * MM, (need - 0.4) * MM);
    const Z = {
      L: [[t.x0, t.y0, t.x0 + a, t.y1], [t.x0 - o1, t.y0, t.x0 - o0, t.y1]], R: [[t.x1 - a, t.y0, t.x1, t.y1], [t.x1 + o0, t.y0, t.x1 + o1, t.y1]],
      B: [[t.x0, t.y0, t.x1, t.y0 + a], [t.x0, t.y0 - o1, t.x1, t.y0 - o0]], T: [[t.x0, t.y1 - a, t.x1, t.y1], [t.x0, t.y1 + o0, t.x1, t.y1 + o1]],
    };
    const tp = px(t.x0, t.y0, t.x1, t.y1), cxm = (tp[0] + tp[2]) / 2, cym = (tp[1] + tp[3]) / 2, pdf = {}, view = {};
    for (const sd of 'LRBT') {
      const zi = px(...Z[sd][0]), zo = px(...Z[sd][1]), inside = cov(zi), outside = cov(zo);
      const state = inside < 0.03 ? 'none' : (outside >= 0.6 * inside ? 'ok' : 'missing');
      const dx = (zo[0] + zo[2]) / 2 - cxm, dy = (zo[1] + zo[3]) / 2 - cym;
      pdf[sd] = state; view[Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'L' : 'R') : (dy < 0 ? 'T' : 'B')] = state;
    }
    return { pdf, view };
  }
  function paperClass(d) { if (!d) return null; if (/uncoated|fogra\s*(29|47|52)/i.test(d)) return 'uncoated'; if (/coated|fogra\s*(27|39|51)/i.test(d)) return 'coated'; return null; }
  const accepted = (d) => /fogra\s*(27|29|39|47|51|52)|iso\s*_?coated\s*_?v2|pso\s*_?(un)?coated/i.test(d || '');

  // Turns the raw analysis into the short list the customer sees. Texts are keys + values, so the language can change without a new check.
  function evaluate(A, order) {
    const items = [], todo = [], need = A.need, pages = A.pages, n = pages.length;
    const add = (id, level, msg, fix, extra) => items.push(Object.assign({ id, level, msg, fix: fix || null }, extra || {}));
    // format
    const fit = (pg) => {
      for (const [ow, oh] of [[order.w, order.h], [order.h, order.w]]) if (near(pg.w, ow, OPT.sizeTol) && near(pg.h, oh, OPT.sizeTol)) return 'ok';
      for (const [ow, oh] of [[order.w, order.h], [order.h, order.w]]) if (Math.abs((pg.w / pg.h) / (ow / oh) - 1) <= 0.015) return 'scale';
      return 'bad';
    };
    const fits = pages.map(fit); pages.forEach((pg, i) => { pg.fit = fits[i]; });
    const off = fits.filter((x) => x !== 'ok').length, p0 = pages[fits.findIndex((x) => x !== 'ok')] || pages[0];
    const V = { w: f1(order.w), h: f1(order.h), fw: f1(p0.w), fh: f1(p0.h) };
    let scaled = false;
    if (!off) add('format', 'ok', ['fmtOk', V]);
    else if (fits.every((x) => x === 'scale')) {
      const land = (p0.w > p0.h) !== (order.w > order.h), pct = Math.round(100 * (land ? order.h : order.w) / p0.w);
      scaled = true; add('format', 'fix', ['fmtScale', V], ['fmtScaleFix', { pct }], { canFix: 'tScale' });
      todo.push({ code: 'scale', text: 'Size: file ' + V.fw + ' × ' + V.fh + ' mm, order ' + V.w + ' × ' + V.h + ' mm → scale to ' + pct + ' %' });
    } else {
      add('format', 'bad', off < n ? ['fmtSome', { k: off, n }] : ['fmtBad', V], ['fmtBadFix'], off < n ? { more: ['fmtBad', V] } : null);
      todo.push({ code: 'size_wrong', text: 'Size: ' + off + ' of ' + n + ' page(s) not ' + V.w + ' × ' + V.h + ' mm (e.g. ' + V.fw + ' × ' + V.fh + ' mm)' });
    }
    // bleed
    let miss = 0, edge = 0;
    pages.forEach((pg) => {
      if (pg.sides) { const v = Object.values(pg.sides); if (v.some((s) => s !== 'none')) edge++; pg.bleedMissing = v.includes('missing'); }
      else { edge++; pg.bleedMissing = pg.boxBleed < need - 0.2; }
      if (pg.bleedMissing) miss++;
    });
    if (miss) { add('bleed', 'fix', ['blMiss'], ['blFix', { b: f1(need) }], { canFix: 'tBleed' }); todo.push({ code: 'bleed_add', text: 'Bleed: missing on ' + miss + ' of ' + n + ' page(s) → add ' + f1(need) + ' mm (mirror edges)' }); }
    else add('bleed', 'ok', edge ? ['blOk', { b: f1(need) }] : ['blNone']);
    // fonts
    const bad = [...new Set(A.scan.fonts.filter((f) => !f.emb).map((f) => f.name))];
    if (bad.length) { add('fonts', 'bad', ['foBad', { n: bad.length, l: bad.slice(0, 4).join(', ') + (bad.length > 4 ? '…' : '') }], ['foFix']); todo.push({ code: 'fonts', text: 'Fonts not embedded: ' + bad.join(', ') }); }
    else add('fonts', 'ok', [A.scan.fonts.length ? 'foOk' : 'foNone']);
    // images
    let low = null, any = false;
    pages.forEach((pg) => pg.imgs.forEach((im) => { if (im.wmm < 10 || im.hmm < 10) return; any = true; if (!low || im.ppi < low.ppi) low = { ppi: im.ppi, page: pg.i + 1 }; }));
    if (!any) add('images', 'ok', ['imNone']);
    else { const v = { p: Math.round(low.ppi), g: low.page };
      if (low.ppi < OPT.ppiBad) { add('images', 'bad', ['imBad', v], ['imFix']); todo.push({ code: 'lowres', text: 'Images: lowest ' + v.p + ' ppi (page ' + v.g + ')' }); }
      else if (low.ppi < OPT.ppiWarn) { add('images', 'fix', ['imWarn', v], ['imFix']); todo.push({ code: 'lowres', text: 'Images: lowest ' + v.p + ' ppi (page ' + v.g + ')' }); }
      else add('images', 'ok', ['imOk', v]); }
    // colour: only when something is not CMYK
    const rgb = A.scan.rgbImages > 0 || A.scan.rgbVector, spots = [...A.scan.spots];
    if (rgb) { add('colour', 'fix', ['coRgb', { rgb: { img: A.scan.rgbImages, vec: A.scan.rgbVector } }], ['coRgbFix'], { canFix: 'tRgb' }); todo.push({ code: 'rgb_convert', text: 'Colour: RGB in the file (' + [A.scan.rgbImages ? A.scan.rgbImages + ' image(s)' : '', A.scan.rgbVector ? 'text/shapes' : ''].filter(Boolean).join(', ') + ') → convert to CMYK' }); }
    if (spots.length) { add('spot', 'fix', ['coSpot', { l: spots.slice(0, 3).join(', ') + (spots.length > 3 ? '…' : '') }], null, { canFix: 'tSpot' }); todo.push({ code: 'spot_convert', text: 'Colour: spot colours (' + spots.join(', ') + ') → CMYK' }); }
    // profile: always shown, never a reason to stop the customer
    const tgt = order.paper === 'uncoated' ? 'PSO Uncoated v3 (FOGRA52)' : 'PSO Coated v3 (FOGRA51)';
    const d = A.scan.oi, cls = paperClass(d + ' ' + A.scan.oiId);
    if (!d) { add('profile', 'info', ['prNone', { t: tgt }]); todo.push({ code: 'profile_assign', text: 'Profile: none in the file → declare ' + tgt }); }
    else if (accepted(d + ' ' + A.scan.oiId) && cls === order.paper) add('profile', 'ok', ['prOk', { p: d }]);
    else if (accepted(d + ' ' + A.scan.oiId) && cls) { add('profile', 'info', ['prClass', { p: d, cls, t: tgt }]); todo.push({ code: 'profile_adjust', text: 'Profile: file is ' + d + ' (' + cls + '), paper is ' + order.paper + ' → adjust to ' + tgt }); }
    else { add('profile', 'info', ['prOther', { p: d, t: tgt }]); todo.push({ code: 'profile_adjust', text: 'Profile: file is ' + d + ' → adjust to ' + tgt }); }
    const nBad = items.filter((x) => x.level === 'bad').length, nFix = items.filter((x) => x.level === 'fix').length;
    pages.forEach((pg) => { if (!scaled) pg.fit = pg.fit === 'scale' ? 'bad' : pg.fit; });
    const inFile = []; if (miss) inFile.push('tBleed'); if (scaled) inFile.push('tScale');      // what the corrected file contains; the rest is prepress work
    return { status: nBad ? 'bad' : nFix ? 'fix' : 'ok', nBad, nFix, items, todo, pages: n, scaled, inFile };
  }

  /* ------------------------------------------------------------------ preview: the page with the cut line; missing bleed shown as mirrored edges */
  // Where the page sits in the preview, in whole pixels. The cut line is taken one pixel inside the page: the outermost pixel row of a
  // rendered page is half page, half white, and mirroring it drew thin light lines in the added bleed.
  function pvGeo(pg, need) {
    const tr = pg.tr, X0 = Math.ceil(tr.x0) + 1, Y0 = Math.ceil(tr.y0) + 1;
    return { B: Math.round(need * pg.pxmm), X0, Y0, tw: Math.floor(tr.x1) - 1 - X0, th: Math.floor(tr.y1) - 1 - Y0 };
  }
  function drawPreview(target, pg, need, withFix) {
    const { B, X0, Y0, tw, th } = pvGeo(pg, need), W = tw + 2 * B, H = th + 2 * B;
    target.width = W; target.height = H;
    const cx = target.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, W, H);
    cx.drawImage(pg.canvas, X0 - B, Y0 - B, W, H, 0, 0, W, H);
    if (withFix && pg.vs) {
      const snap = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(target, 0, 0); return c; };
      let s = snap();
      if (pg.vs.L === 'missing') { cx.save(); cx.translate(B, 0); cx.scale(-1, 1); cx.drawImage(s, B, 0, B, H, 0, 0, B, H); cx.restore(); }
      if (pg.vs.R === 'missing') { cx.save(); cx.translate(W - B, 0); cx.scale(-1, 1); cx.drawImage(s, W - 2 * B, 0, B, H, -B, 0, B, H); cx.restore(); }
      s = snap();
      if (pg.vs.T === 'missing') { cx.save(); cx.translate(0, B); cx.scale(1, -1); cx.drawImage(s, 0, B, W, B, 0, 0, W, B); cx.restore(); }
      if (pg.vs.B === 'missing') { cx.save(); cx.translate(0, H - B); cx.scale(1, -1); cx.drawImage(s, 0, H - 2 * B, W, B, 0, -B, W, B); cx.restore(); }
    }
    // the bleed outside the cut line is shown in its real colours (no veil over it); the dashed line alone marks the cut
    cx.lineWidth = Math.max(2, Math.max(W, H) / 330);
    cx.setLineDash([]); cx.strokeStyle = '#fffdf8'; cx.strokeRect(B + .5, B + .5, tw - 1, th - 1);          // white under the dashes: the line stays visible on any artwork
    cx.setLineDash([cx.lineWidth * 5, cx.lineWidth * 4]); cx.strokeStyle = '#4200ff'; cx.strokeRect(B + .5, B + .5, tw - 1, th - 1);
  }

  /* ------------------------------------------------------------------ the corrected file: bleed added by mirroring the edges, size adjusted
     Colours and profiles are not touched here (no profiles in the shop): that stays on the to-do list for prepress. */
  async function buildFixed(bytes, A, order) {
    const L = P(), src = await L.PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false }), out = await L.PDFDocument.create();
    const B = A.need * MM;
    for (const pg of A.pages) {
      const sp = src.getPage(pg.i), t = pg.trim, m = pg.media;
      let sx = 1, sy = 1;      // same proportions, other size: scaled to the ordered size (the two directions differ by 1.5 % at most)
      if (pg.fit === 'scale') { const same = (pg.w > pg.h) === (order.w > order.h), ow = same ? order.w : order.h, oh = same ? order.h : order.w, rot = pg.rot === 90 || pg.rot === 270; sx = (rot ? oh : ow) * MM / (t.x1 - t.x0); sy = (rot ? ow : oh) * MM / (t.y1 - t.y0); }
      const tw = (t.x1 - t.x0) * sx, th = (t.y1 - t.y0) * sy, W = tw + 2 * B, H = th + 2 * B;
      const boxMiss = (v) => (v / MM < A.need - 0.2 ? 'missing' : 'ok');
      const sd = pg.sides || { L: boxMiss(t.x0 - m.x0), R: boxMiss(m.x1 - t.x1), B: boxMiss(t.y0 - m.y0), T: boxMiss(m.y1 - t.y1) };
      const ext = (side, avail, k) => (sd[side] === 'missing' ? 0 : Math.max(0, Math.min(B / k, avail)));     // real artwork outside the cut line is kept where it is good
      const eL = ext('L', t.x0 - m.x0, sx), eR = ext('R', m.x1 - t.x1, sx), eB = ext('B', t.y0 - m.y0, sy), eT = ext('T', m.y1 - t.y1, sy);
      const np = out.addPage([W, H]);
      let emb = null;
      try { emb = await out.embedPage(sp, { left: t.x0 - eL, bottom: t.y0 - eB, right: t.x1 + eR, top: t.y1 + eT }); } catch (e) { emb = null; }   // an empty page stays white
      if (emb) {
        const Mw = tw + (eL + eR) * sx, Mh = th + (eB + eT) * sy, x0 = B - eL * sx, y0 = B - eB * sy, o = 0.25;   // o: the mirrored strips run a hair under the page, so no white line can show at the cut
        const mir = (cx, cy, cw, ch, q) => { np.pushOperators(L.pushGraphicsState(), L.rectangle(cx, cy, cw, ch), L.clip(), L.endPath()); np.drawPage(emb, q); np.pushOperators(L.popGraphicsState()); };
        const mL = sd.L === 'missing', mR = sd.R === 'missing', mB = sd.B === 'missing', mT = sd.T === 'missing';
        const xl = B + o, xr = B + tw + Mw - o, yb = B + o, yt = B + th + Mh - o;                       // where the flipped copy is anchored
        if (mL) mir(0, 0, B + o, H, { x: xl, y: y0, xScale: -sx, yScale: sy });
        if (mR) mir(B + tw - o, 0, B + o, H, { x: xr, y: y0, xScale: -sx, yScale: sy });
        if (mB) mir(0, 0, W, B + o, { x: x0, y: yb, xScale: sx, yScale: -sy });
        if (mT) mir(0, B + th - o, W, B + o, { x: x0, y: yt, xScale: sx, yScale: -sy });
        if (mL && mB) mir(0, 0, B + o, B + o, { x: xl, y: yb, xScale: -sx, yScale: -sy });
        if (mL && mT) mir(0, B + th - o, B + o, B + o, { x: xl, y: yt, xScale: -sx, yScale: -sy });
        if (mR && mB) mir(B + tw - o, 0, B + o, B + o, { x: xr, y: yb, xScale: -sx, yScale: -sy });
        if (mR && mT) mir(B + tw - o, B + th - o, B + o, B + o, { x: xr, y: yt, xScale: -sx, yScale: -sy });
        np.drawPage(emb, { x: x0, y: y0, xScale: sx, yScale: sy });
      }
      np.setTrimBox(B, B, tw, th); np.setBleedBox(0, 0, W, H);
      if (pg.rot) np.setRotation(L.degrees(pg.rot));
    }
    try {   // keep the colour profile declared in the customer's file
      const oi = src.catalog.lookup(L.PDFName.of('OutputIntents'));
      if (oi instanceof L.PDFArray && oi.size() > 0) out.catalog.set(L.PDFName.of('OutputIntents'), L.PDFObjectCopier.for(src.context, out.context).copy(oi));
    } catch (e) {}
    try { out.setTitle(src.getTitle() || ''); } catch (e) {}
    out.setProducer('CCG shop file check (pdf-lib)');
    return out.save();
  }
  const fixedName = (name, order, need) => name.replace(/\.pdf$/i, '').replace(/_\d+(\.\d+)?x\d+(\.\d+)?mm_fp\d+(\.\d+)?mm$/, '').slice(0, 80) + '_' + f1(order.w) + 'x' + f1(order.h) + 'mm_fp' + f1(need) + 'mm.pdf';

  /* ------------------------------------------------------------------ interface */
  const CSS = `
.ccgfc{--fc-blue:var(--ccgfc-blue,#4200ff);--fc-ink:var(--ccgfc-ink,#1c1a5e);--fc-soft:var(--ccgfc-soft,#5d5b86);--fc-bg:var(--ccgfc-bg,#fffdf8);--fc-tint:var(--ccgfc-tint,#efe6d4);--fc-rule:var(--ccgfc-rule,#e2d8c4);--fc-on:var(--ccgfc-on,#fffdf8);color:var(--fc-ink);font:inherit;line-height:1.45}
.ccgfc *{box-sizing:border-box}
.ccgfc button{font:inherit;cursor:pointer}
.ccgfc .fc-go{display:inline-flex;align-items:center;gap:8px;padding:10px 18px;border-radius:999px;border:0;background:var(--fc-blue);color:var(--fc-on);font-weight:700}
.ccgfc .fc-go[disabled]{opacity:.6;cursor:default}
.ccgfc .fc-msg{margin:8px 0 0;color:var(--fc-soft)}
.ccgfc .fc-box{margin-top:14px;border:1px solid var(--fc-rule);border-radius:14px;background:var(--fc-bg);overflow:hidden}
.ccgfc .fc-sum{display:flex;gap:12px;align-items:center;padding:14px 16px;border-bottom:1px solid var(--fc-rule)}
.ccgfc .fc-sum b{font-size:1.05em}
.ccgfc .fc-sum small{display:block;color:var(--fc-soft)}
.ccgfc .fc-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,300px);gap:0}
.ccgfc .fc-list{list-style:none;margin:0;padding:4px 16px}
.ccgfc .fc-list li{display:grid;grid-template-columns:34px minmax(0,1fr);gap:10px;padding:11px 0;border-bottom:1px solid var(--fc-rule)}
.ccgfc .fc-list li:last-child{border-bottom:0}
.ccgfc .fc-list h4{margin:0;font-size:.78em;letter-spacing:.06em;text-transform:uppercase;color:var(--fc-soft);font-weight:700}
.ccgfc .fc-list p{margin:2px 0 0;overflow-wrap:anywhere}
.ccgfc .fc-list .fc-fix{color:var(--fc-soft)}
.ccgfc .fc-list .fc-fix b{color:var(--fc-ink)}
.ccgfc .fc-ic{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:.95em;border:2px solid var(--fc-blue);color:var(--fc-blue);flex:none}
.ccgfc .fc-ic.fix{background:var(--fc-tint);border-color:var(--fc-ink);color:var(--fc-ink)}
.ccgfc .fc-ic.bad{background:var(--fc-blue);color:var(--fc-on)}
.ccgfc .fc-ic.info{border-color:var(--fc-rule);color:var(--fc-soft);font-style:italic;font-family:Georgia,serif}
.ccgfc .fc-pv{padding:14px 16px;border-left:1px solid var(--fc-rule);background:var(--fc-tint)}
.ccgfc .fc-zoom{display:block;margin:0 auto;padding:0;border:0;background:none;cursor:zoom-in;max-width:100%}
.ccgfc .fc-pv canvas{display:block;max-width:100%;max-height:340px;margin:0 auto;background:#fff;box-shadow:0 1px 8px rgba(28,26,94,.18)}
.ccgfc-big{position:fixed;inset:0;z-index:99999;background:rgba(20,19,58,.96);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:16px;font:inherit}
.ccgfc-big .fc-bar{display:flex;gap:8px;align-items:center;justify-content:space-between;max-width:100%;min-width:min(100%,250px)}
.ccgfc-big .fc-stage{display:flex;align-items:center;justify-content:center;gap:12px;width:100%;max-width:1100px;min-height:0}
.ccgfc-big canvas{flex:none;background:#fff;box-shadow:0 4px 30px rgba(0,0,0,.4)}
.ccgfc-big .fc-ar{flex:none;font:inherit;font-weight:800;font-size:1.3em;line-height:1;width:44px;height:44px;border-radius:50%;border:1.5px solid #fffdf8;background:transparent;color:#fffdf8;cursor:pointer}
.ccgfc-big .fc-ar[disabled]{opacity:.3;cursor:default}
.ccgfc-big .fc-seg{display:inline-flex;border:1.5px solid #fffdf8;border-radius:999px;overflow:hidden}
.ccgfc-big .fc-seg button,.ccgfc-big .fc-x{font:inherit;font-weight:700;font-size:.9em;padding:6px 14px;border:0;background:transparent;color:#fffdf8;cursor:pointer}
.ccgfc-big .fc-seg button[aria-pressed="true"]{background:#fffdf8;color:#1c1a5e}
.ccgfc-big .fc-x{border:1.5px solid #fffdf8;border-radius:999px;white-space:nowrap}
.ccgfc-big p{margin:0;color:#fffdf8;opacity:.8;font-size:.85em;text-align:center}
@media (max-width:560px){.ccgfc-big .fc-seg button,.ccgfc-big .fc-x{padding:5px 9px;font-size:.78em}.ccgfc-big .fc-ar{width:34px;height:34px}.ccgfc-big .fc-stage{gap:8px}}
.ccgfc-big .fc-lens{position:fixed;z-index:2;border-radius:50%;border:3px solid #fffdf8;box-shadow:0 6px 28px rgba(0,0,0,.55);pointer-events:none;background:#fff;max-width:none;max-height:none}
.ccgfc-big .fc-wait{color:#fffdf8;padding:60px 20px}
.ccgfc .fc-pvbar{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;align-items:center;margin-bottom:10px}
.ccgfc .fc-seg{display:inline-flex;border:1.5px solid var(--fc-blue);border-radius:999px;overflow:hidden}
.ccgfc .fc-seg button{border:0;background:transparent;color:var(--fc-blue);font-weight:700;font-size:.8em;padding:4px 11px}
.ccgfc .fc-seg button[aria-pressed="true"]{background:var(--fc-blue);color:var(--fc-on)}
.ccgfc .fc-nav{display:flex;gap:8px;justify-content:center;align-items:center;margin-top:8px;font-size:.85em;color:var(--fc-soft)}
.ccgfc .fc-nav button{border:1px solid var(--fc-rule);background:var(--fc-bg);color:var(--fc-ink);border-radius:999px;width:28px;height:28px;font-weight:700}
.ccgfc .fc-nav button[disabled]{opacity:.35;cursor:default}
.ccgfc .fc-leg{margin:8px 0 0;text-align:center;font-size:.8em;color:var(--fc-soft)}
.ccgfc .fc-leg i{display:inline-block;width:22px;border-top:2px dashed var(--fc-blue);vertical-align:middle;margin-right:4px}
.ccgfc .fc-ask{padding:14px 16px;border-top:1px solid var(--fc-rule)}
.ccgfc .fc-ask h3{margin:0 0 10px;font-size:1em}
.ccgfc .fc-opts{display:flex;flex-wrap:wrap;gap:8px}
.ccgfc .fc-opt{flex:1 1 170px;text-align:left;padding:10px 14px;border-radius:12px;border:1.5px solid var(--fc-blue);background:transparent;color:var(--fc-blue)}
.ccgfc .fc-opt b{display:block}
.ccgfc .fc-opt small{color:var(--fc-soft)}
.ccgfc .fc-opt.main{background:var(--fc-blue);color:var(--fc-on)}
.ccgfc .fc-opt.main small{color:var(--fc-on);opacity:.85}
.ccgfc .fc-warn{padding:12px 14px;border-radius:12px;background:var(--fc-tint);margin-bottom:10px}
.ccgfc .fc-warn p{margin:0 0 6px}
.ccgfc .fc-warn p:last-child{margin:0}
.ccgfc .fc-link{border:0;background:none;color:var(--fc-blue);font-weight:700;padding:0;text-decoration:underline}
@media (max-width:640px){.ccgfc .fc-grid{grid-template-columns:1fr}.ccgfc .fc-pv{border-left:0;border-top:1px solid var(--fc-rule)}}
`;
  let cssDone = false;
  const ICON = { ok: '✓', fix: '!', bad: '!!', info: 'i' };

  function mount(container, opts) {
    if (!cssDone) { const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); cssDone = true; }
    const st = { lang: opts.lang || 'fr', A: null, R: null, order: null, name: '', bytes: null, fixed: null, fixErr: false, pj: null, lazy: [], hi: null, page: 0, withFix: true, step: 'ask', choice: null, busy: false, error: '' };
    const root = document.createElement('div'); root.className = 'ccgfc'; container.appendChild(root);
    const T = (k, v) => tx(st.lang, k, v);
    const api = { run, reset, setLang, get result() { return result(); } };

    function result() {
      if (!st.R) return null;
      return { file: st.name, pages: st.R.pages, order: st.order, status: st.R.status,
        issues: st.R.items.filter((x) => x.level !== 'ok').map((x) => ({ id: x.id, level: x.level })),
        todo: st.R.todo.map((t) => Object.assign({}, t, { done: !!st.fixed && (t.code === 'bleed_add' || t.code === 'scale') })),
        decision: st.choice || (st.R.status === 'ok' ? 'ok' : null), correctedFile: st.fixed || null };
    }
    function line(m) {
      if (!m) return '';
      const v = Object.assign({}, m[1] || {});
      if (v.rgb) { const l = []; if (v.rgb.img) l.push(T('rgbImg', { n: v.rgb.img })); if (v.rgb.vec) l.push(T('rgbVec')); v.l = l.join(', '); }
      if (v.cls) { v.a = T(v.cls); v.b = T(st.order.paper); }
      for (const k in v) if (typeof v[k] === 'string') v[k] = esc(v[k]);
      return T(m[0], v);
    }
    function render() {
      if (!st.R) {
        root.innerHTML = `<button type="button" class="fc-go" ${st.busy ? 'disabled' : ''}>${esc(st.busy ? T('busy') : T('btn'))}</button>` + (st.error ? `<p class="fc-msg">${esc(T(st.error))}</p>` : '');
        root.querySelector('.fc-go').onclick = run; return;
      }
      const R = st.R, o = st.order, title = R.status === 'ok' ? T('sumOk') : R.status === 'fix' ? T('sumFix', { n: R.nFix }) : T('sumBad', { n: R.nBad + R.nFix });
      const names = { format: 'format', bleed: 'bleed', fonts: 'fonts', images: 'images', colour: 'colour', spot: 'colour', profile: 'profile' };
      const li = R.items.map((x) => `<li><span class="fc-ic ${x.level}" aria-hidden="true">${ICON[x.level]}</span><div><h4>${esc(T(names[x.id]))}</h4><p>${line(x.msg)}${x.more ? ' ' + line(x.more) : ''}</p>${x.fix ? `<p class="fc-fix"><b>${esc(T('sol'))}</b>${line(x.fix)}</p>` : ''}</div></li>`).join('');
      const deep = st.A.pages.filter((p) => p.canvas), pg = deep[Math.min(st.page, deep.length - 1)];
      const pv = pg ? `<div class="fc-pv">${pg.bleedMissing && pg.sides ? `<div class="fc-pvbar"><span class="fc-seg"><button type="button" data-f="0" aria-pressed="${!st.withFix}">${esc(T('pvFile'))}</button><button type="button" data-f="1" aria-pressed="${st.withFix}">${esc(T('pvFix'))}</button></span></div>` : ''}<button type="button" class="fc-zoom" title="${esc(T('zoom'))}" aria-label="${esc(T('zoom'))}"><canvas></canvas></button>`
        + (deep.length > 1 ? `<div class="fc-nav"><button type="button" data-d="-1" ${st.page <= 0 ? 'disabled' : ''} aria-label="‹">‹</button><span>${esc(T('page', { i: pg.i + 1, n: R.pages }))}</span><button type="button" data-d="1" ${st.page >= deep.length - 1 ? 'disabled' : ''} aria-label="›">›</button></div>` : '')
        + `<p class="fc-leg"><i></i>${esc(T('pvCut'))} · ${esc(T('pvOff'))}<br>${esc(T('zoom'))} ${esc(T('pvNote'))}</p></div>` : '';
      let ask = '';
      if (R.status !== 'ok') {
        const fixable = R.items.filter((x) => x.canFix), rest = R.items.filter((x) => x.level !== 'ok' && x.level !== 'info' && !x.canFix);
        const lbl = (x) => esc(T(names[x.id]));
        if (st.step === 'ask') ask = `<h3>${esc(T('ask'))}</h3><div class="fc-opts">
<button type="button" class="fc-opt main" data-a="new"><b>${esc(T('aNew'))}</b><small>${esc(T('aNewS'))}</small></button>
${fixable.length ? `<button type="button" class="fc-opt" data-a="fix"><b>${esc(T('aFix'))}</b><small>${esc(T('aFixS'))}</small></button>` : ''}
<button type="button" class="fc-opt" data-a="asis"><b>${esc(T('aAsIs'))}</b><small>${esc(T('aAsIsS'))}</small></button></div>`;
        else if (st.step === 'confirm') ask = `<div class="fc-warn"><p><b>${esc(T(st.choice === 'fix' ? 'wFix' : 'wAsIs'))}</b></p>`
          + (st.choice === 'fix' ? `<p>${esc(T('wWe'))} ${fixable.map((x) => esc(T(x.canFix))).join(', ')}.</p>` + (rest.length ? `<p>${esc(T('wCant'))} ${rest.map(lbl).join(', ')}.</p>` : '') + (R.inFile.length ? `<p>${esc(T('wNew'))}</p>` : '')
            : `<p>${esc(T('wConcern'))} ${[...new Set(R.items.filter((x) => x.level === 'fix' || x.level === 'bad').map(lbl))].join(', ')}.</p>`)
          + `</div><div class="fc-opts"><button type="button" class="fc-opt main" data-a="yes"><b>${esc(T('confirm'))}</b></button><button type="button" class="fc-opt" data-a="back"><b>${esc(T('back'))}</b></button></div>`;
        else if (st.step === 'saving') ask = `<div class="fc-warn"><p><b>${esc(T('saving'))}</b></p></div>`;
        else {
          const byUs = st.choice === 'fix_by_ccg', later = fixable.map((x) => x.canFix).filter((k) => !(st.fixed && R.inFile.includes(k)));
          ask = `<div class="fc-warn"><p><b>${esc(T(byUs ? 'doneFix' : 'doneAsIs'))}</b></p>`
            + (byUs && st.fixed ? `<p>${esc(T('doneFile', { f: st.fixed.name }))}</p><p>${esc(T('doneIn'))} ${R.inFile.map((k) => esc(T(k))).join(', ')}.</p>` : '')
            + (byUs && st.fixErr ? `<p>${esc(T('failFix'))}</p>` : '')
            + (byUs && later.length ? `<p>${esc(T('doneLater'))} ${later.map((k) => esc(T(k))).join(', ')}.</p>` : '')
            + `<p>${esc(T('doneNote'))} <button type="button" class="fc-link" data-a="new">${esc(T('replace'))}</button></p></div>`;
        }
        ask = `<div class="fc-ask">${ask}</div>`;
      }
      root.innerHTML = `<div class="fc-box"><div class="fc-sum"><span class="fc-ic ${R.status}" aria-hidden="true">${ICON[R.status]}</span><div><b>${esc(title)}</b><small>${esc(st.name)} · ${esc(T('pages', { n: R.pages }))} · ${esc(T('order', { w: f1(o.w), h: f1(o.h), p: T(o.paper) }))}</small></div></div>
<div class="fc-grid"><ul class="fc-list">${li}</ul>${pv}</div>${ask}</div>`;
      const cv = root.querySelector('canvas'); if (cv && pg) drawPreview(cv, pg, st.A.need, st.withFix && pg.bleedMissing);
      const zb = root.querySelector('.fc-zoom'); if (zb && pg) zb.onclick = () => big(pg);
      root.querySelectorAll('[data-f]').forEach((b) => b.onclick = () => { st.withFix = b.dataset.f === '1'; render(); });
      root.querySelectorAll('[data-d]').forEach((b) => b.onclick = () => { st.page = Math.max(0, Math.min(deep.length - 1, st.page + Number(b.dataset.d))); render(); });
      root.querySelectorAll('[data-a]').forEach((b) => b.onclick = () => act(b.dataset.a));
    }
    function act(a) {
      if (a === 'new') { if (opts.onReplace) opts.onReplace(); return; }
      if (a === 'fix' || a === 'asis') { st.choice = a; st.step = 'confirm'; }
      else if (a === 'back') { st.choice = null; st.step = 'ask'; }
      else if (a === 'yes') { confirm(); return; }
      render();
    }
    // "Je confirme": with "Click Click corrige", the corrected file is made now and handed to the shop with the result.
    async function confirm() {
      const byUs = st.choice === 'fix';
      st.choice = byUs ? 'fix_by_ccg' : 'print_as_is'; st.fixed = null; st.fixErr = false;
      if (byUs && st.R.inFile.length) {
        st.step = 'saving'; render();
        try {
          const out = await buildFixed(st.bytes, st.A, st.order);
          st.fixed = new File([out], fixedName(st.name, st.order, st.A.need), { type: 'application/pdf' });
        } catch (e) { console.warn('CCG file check: corrected file not made', e); st.fixErr = true; }
      }
      st.step = 'done'; render();
      if (opts.onDecision) opts.onDecision(result());
    }
    // the preview, large: click the image
    function big(first) {
      const ov = document.createElement('div'); ov.className = 'ccgfc-big'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
      const all = st.A.pages; let idx = first.i, fix = st.withFix, tick = 0, open = true;
      // pages after the first ones are drawn when they are asked for; only a few of those are kept in memory
      async function ensure(pg) {
        if (pg.canvas || pg.err) return;
        if (!st.pj) st.pj = await window.pdfjsLib.getDocument({ data: st.bytes.slice(0), isEvalSupported: false, disableFontFace: !!window.__ccgNoFontFace }).promise;
        await deepPage(st.pj, pg, st.A.need);
        if (pg.canvas) { st.lazy.push(pg); while (st.lazy.length > 6) { const old = st.lazy.shift(); if (old !== pg) old.canvas = null; } }
      }
      async function paint() {
        const pg = all[idx], my = ++tick, miss = () => !!(pg.vs && Object.values(pg.vs).includes('missing'));
        // top bar exactly as wide as the image: file / after correction at its left edge, close at its right edge; page arrows left and right of the image; page number under it
        const bar = (ready) => `<div class="fc-bar"><span class="fc-l">${ready && miss() ? `<span class="fc-seg"><button type="button" data-f="0" aria-pressed="${!fix}">${esc(T('pvFile'))}</button><button type="button" data-f="1" aria-pressed="${fix}">${esc(T('pvFix'))}</button></span>` : ''}</span>`
          + `<span class="fc-r"><button type="button" class="fc-x">${esc(T('close'))} ✕</button></span></div>`;
        const foot = () => `<p>${all.length > 1 ? `<b>${esc(T('page', { i: idx + 1, n: all.length }))}</b> · ` : ''}${esc(T('pvCut'))} · ${esc(T('pvOff'))} · ${esc(T('pvNote'))}<br>${esc(T('loupe'))}</p>`;
        const stage = (inner) => `<div class="fc-stage">${all.length > 1 ? `<button type="button" class="fc-ar" data-d="-1" ${idx <= 0 ? 'disabled' : ''} aria-label="‹">‹</button>` : ''}${inner}${all.length > 1 ? `<button type="button" class="fc-ar" data-d="1" ${idx >= all.length - 1 ? 'disabled' : ''} aria-label="›">›</button>` : ''}</div>`;
        const wire = () => {
          ov.querySelectorAll('[data-f]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); fix = b.dataset.f === '1'; paint(); });
          ov.querySelectorAll('[data-d]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); go(Number(b.dataset.d)); });
          ov.querySelector('.fc-x').onclick = close;
          const c = ov.querySelector('canvas'); if (c) c.onclick = (e) => e.stopPropagation();
        };
        if (!pg.canvas && !pg.err) { ov.innerHTML = bar(false) + stage(`<div class="fc-wait">${esc(T('busy'))}</div>`) + foot(); wire(); try { await ensure(pg); } catch (e) { pg.err = String(e); } if (my !== tick || !open) return; }
        ov.innerHTML = bar(!!pg.canvas) + stage(pg.canvas ? '<canvas></canvas>' : `<div class="fc-wait">${esc(T('err'))}</div>`) + foot();
        if (pg.canvas) drawPreview(ov.querySelector('canvas'), pg, st.A.need, fix && miss());
        wire(); fit(); requestAnimationFrame(fit);
        if (pg.canvas) { loupe(ov.querySelector('canvas'), pg); sharp(pg); }
      }
      // magnifier: a round lens that follows the mouse or the finger and shows that spot of the page enlarged
      // a sharper picture of the page on show, made in the background for the magnifier (one page at a time is kept)
      async function sharp(pg) {
        if (st.hi && st.hi.i === pg.i) return;
        st.hi = null;
        try {
          if (!st.pj) st.pj = await window.pdfjsLib.getDocument({ data: st.bytes.slice(0), isEvalSupported: false, disableFontFace: !!window.__ccgNoFontFace }).promise;
          const jp = await st.pj.getPage(pg.i + 1), k = pg.pxmm / MM, v0 = jp.getViewport({ scale: 1 });
          const f = Math.max(1, Math.min(2.8, 3600 / (Math.max(v0.width, v0.height) * k)));
          const vp = jp.getViewport({ scale: k * f }), c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
          const cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height);
          await jp.render({ canvasContext: cx, viewport: vp }).promise;
          if (open && all[idx] === pg) st.hi = { i: pg.i, canvas: c, f };
        } catch (e) { console.warn('CCG file check: sharp preview not made', e); }
      }
      function loupe(cv, pg) {
        const D = Math.min(230, Math.max(150, Math.round(Math.min(window.innerWidth, window.innerHeight) * 0.42))), dpr = Math.min(2, window.devicePixelRatio || 1);
        const lens = document.createElement('canvas'); lens.className = 'fc-lens'; lens.width = lens.height = Math.round(D * dpr); lens.style.width = lens.style.height = D + 'px'; lens.hidden = true;
        ov.appendChild(lens);
        const lx = lens.getContext('2d');
        const show = (e) => {
          const r = cv.getBoundingClientRect(), k = cv.width / r.width;                 // picture pixels per screen pixel
          const z = Math.max(2, Math.min(3.2, k * 1.6));                                  // how much larger than on screen
          const sx = (e.clientX - r.left) * k, sy = (e.clientY - r.top) * k, half = D / 2 / z * k;
          lx.fillStyle = '#fff'; lx.fillRect(0, 0, lens.width, lens.height);
          lx.imageSmoothingQuality = 'high';
          lx.drawImage(cv, sx - half, sy - half, 2 * half, 2 * half, 0, 0, lens.width, lens.height);
          const hi = st.hi && st.hi.i === pg.i ? st.hi : null;
          if (hi) {   // inside the cut line: the sharp picture
            const { B, X0, Y0, tw, th } = pvGeo(pg, st.A.need), q = lens.width / (2 * half), u0 = sx - half, v0 = sy - half;
            lx.save(); lx.beginPath(); lx.rect((B + 1 - u0) * q, (B + 1 - v0) * q, (tw - 2) * q, (th - 2) * q); lx.clip();
            lx.drawImage(hi.canvas, (u0 + X0 - B) * hi.f, (v0 + Y0 - B) * hi.f, 2 * half * hi.f, 2 * half * hi.f, 0, 0, lens.width, lens.height);
            lx.restore();
          }
          const touch = e.pointerType !== 'mouse';
          let x = e.clientX - D / 2, y = touch ? e.clientY - D - 36 : e.clientY - D / 2;      // above the finger, so the finger does not hide it
          if (y < 6) y = touch ? e.clientY + 36 : 6;
          x = Math.max(6, Math.min(window.innerWidth - D - 6, x)); y = Math.min(window.innerHeight - D - 6, y);
          lens.style.left = x + 'px'; lens.style.top = y + 'px'; lens.hidden = false;
        };
        const hide = () => { lens.hidden = true; };
        cv.style.touchAction = 'none'; cv.style.cursor = 'zoom-in';
        cv.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons) show(e); });
        cv.addEventListener('pointerdown', (e) => { try { cv.setPointerCapture(e.pointerId); } catch (x) {} show(e); });
        cv.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') hide(); });
        cv.addEventListener('pointercancel', hide); cv.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
      }
      // the bar takes the width of the image, so its two buttons line up with the image's edges
      const fit = () => {
        const c = ov.querySelector('canvas'), b = ov.querySelector('.fc-bar'), sg = ov.querySelector('.fc-stage');
        if (c && sg) {      // the image fills the room there is, whatever the format; never more than 1.6 times its own pixels
          const arrows = all.length > 1 ? (window.innerWidth <= 560 ? 84 : 112) : 0, foot = ov.querySelector('p');
          const aw = sg.clientWidth - arrows, ah = window.innerHeight - 32 - 24 - (b ? b.offsetHeight : 40) - (foot ? foot.offsetHeight : 40);
          const k = Math.max(0.05, Math.min(aw / c.width, ah / c.height, 1.6));
          c.style.width = Math.floor(c.width * k) + 'px'; c.style.height = Math.floor(c.height * k) + 'px';
        }
        if (b) b.style.width = c ? Math.round(c.getBoundingClientRect().width) + 'px' : '';
      };
      const go = (d) => { const n = Math.max(0, Math.min(all.length - 1, idx + d)); if (n !== idx) { idx = n; paint(); } };
      const key = (e) => { if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1); };
      function close() { open = false; st.hi = null; document.removeEventListener('keydown', key); window.removeEventListener('resize', fit); ov.remove(); st.withFix = fix; render(); }
      ov.onclick = close; document.addEventListener('keydown', key); window.addEventListener('resize', fit); document.body.appendChild(ov); paint();
    }
    function drop() { try { if (st.pj) st.pj.destroy(); } catch (e) {} st.pj = null; st.lazy = []; st.hi = null; }
    async function run() {
      const file = opts.getFile && opts.getFile(); if (!file || st.busy) return;
      drop();
      st.R = null; st.A = null; st.error = ''; st.choice = null; st.step = 'ask'; st.page = 0; st.withFix = true; st.fixed = null; st.fixErr = false; st.bytes = null;
      if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') { st.error = 'notpdf'; render(); return; }
      st.busy = true; render();
      try {
        const order = Object.assign({ bleed: OPT.bleed, paper: 'coated' }, opts.getOrder());
        const bytes = new Uint8Array(await file.arrayBuffer());
        st.A = await analyse(bytes, order); st.R = evaluate(st.A, order); st.order = order; st.name = file.name; st.bytes = bytes;
        const firstMiss = st.A.pages.filter((p) => p.canvas).findIndex((p) => p.bleedMissing); if (firstMiss > 0) st.page = firstMiss;
      } catch (e) { console.warn('CCG file check', e); st.error = 'err'; }
      st.busy = false; render();
      if (st.R && st.R.status === 'ok' && opts.onDecision) opts.onDecision(result());
    }
    function reset() { drop(); st.R = null; st.A = null; st.error = ''; st.choice = null; st.busy = false; st.fixed = null; st.fixErr = false; st.bytes = null; st.step = 'ask'; render(); }
    function setLang(l) { st.lang = S[l] ? l : 'fr'; render(); }
    render();
    return api;
  }
  window.CCGFileCheck = { mount, VERSION: '2026-12-03' };
})();
