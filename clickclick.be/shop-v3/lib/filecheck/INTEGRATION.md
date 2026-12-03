# File check — built into shop-v3 on 3 Dec 2026 (notes from before the build)

The build is described in shop-v3/README.txt. The notes below were written before it; steps 1-4 are done, step 5 (upload and test on the server) is open.

Online check (Chrome, 3 Dec 2026): the live shop runs in /shop/ and its index.html, lib/i18n.js, site-chrome files and maintenance.html are identical to the local shop-v2. /shop-v2/ does not exist online.
Demo, description and the working copy of the code: Claude-workfolder/CCG-Prepresse/shop-filecheck/ (README.md there).

## Decisions by Kris (3 Dec 2026, 14:33)
- Paper type per paper line: MultiArt = coated. Biotop, RecyStar, Arena, Woodstock = uncoated.
- The check is optional: a button the customer can use; the order goes through without it.
- When a corrected file is made, keep both the original and the corrected file.
- "Click Click corrige" is offered as part of the service (no charge): it is a tool for the customers.

## What is in this folder
| File | What |
|---|---|
| ccg-filecheck.js | the check (copy of CCG-Prepresse/shop-filecheck/ccg-filecheck.js, version 2026-12-03) |
| pdf-lib.min.js | pdf-lib 1.17.1 |
| pdf.min.js, pdf.worker.min.js | pdf.js 3.11.174 |
The three libraries were taken from CCG-Prepresse/mac-app/web/lib/ (downloaded from cdnjs by the Mac app build on 2 Dec 2026).
They must be served from the shop itself: the shop's .htaccess only allows scripts from its own address.

## What was found in the shop code (local copy, index.html of 28 Oct 2026, md5 1b220abf70b55f253b644ecc85e27ff8)
- Upload = step 4 in index.html: #uploadZone, #uploadStatus, functions renderUpload(), uploadFile(), removeFile(), wireUpload() (about lines 2039-2200).
- The shop sends each file to api/upload.php straight away and then only remembers { filename, size }. The file itself is not kept
  in the page. For the check the page has to keep the File in memory (for example a Map "uploadId|filename" -> File).
  After a page reload an earlier upload can no longer be checked.
- Several files per item are allowed (versions x sides), and JPG / PNG / TIFF are accepted. The check only reads PDF.
- Ordered size: PRODUCTS[product].sizes[sizeIdx].k -> CATALOGUE.sizes[k].w / .h (mm). Folders: open size vs closed size (foldInfo). Brochures: pages.
- Paper: PRODUCTS[product].papers[paperIdx].k; the paper line is the part before the first "-" (function paperLine).
  Table decided 3 Dec 2026: MultiArt = coated; Biotop, RecyStar, Arena, Woodstock = uncoated. A paper line not in the table: to decide (suggestion: treat as uncoated and flag it in the Dashboard).
- Delete / replace: removeFile(idx) already deletes on the server (DELETE upload.php). "Envoyer un nouveau fichier" should call it and
  leave the customer at the drop zone (rule from Kris: do not open the file window by itself).
- Corrected file: can go through the same api/upload.php with the same upload_id, so it lands next to the original in orders/temp/<upload_id>/.
  Its name ends in _<w>x<h>mm_fp3mm.pdf. Decided: keep both files.
- Result with the order: api/pay.php validateItems() drops unknown fields; upload_id is carried by hand (about lines 166-168 and 227).
  The check result (choice + to-do list) has to be carried the same way and written into the order JSON.
  api/api-dashboard.php serves the orders to the calculator-v2 Dashboard: that is where prepress should see it.
- Texts: the check has its own FR / EN / NL texts; the language comes from getLang().
- Security rules of the shop (.htaccess, Content-Security-Policy):
  - script-src 'self' 'unsafe-inline' -> libraries from this folder, not from a CDN. Set window.__pdfWorkerSrc to lib/filecheck/pdf.worker.min.js.
  - font-src 'self' -> pdf.js may be refused when it loads the fonts inside a customer PDF. To test; likely fix: disableFontFace: true in the two getDocument() calls.
  - img-src 'self' data: -> the preview is a canvas, no change needed.

## Steps when this is picked up again
1. (done) Paper list settled, see Decisions.
2. Compare the local shop-v2 with the online one before editing anything (Kris: local may be behind online).
3. Test the check here with the real pdf.js 3.11.174 (so far it was only tested with a stand-in library).
4. Add the button and the wiring to index.html, the result to pay.php, the display to the Dashboard.
5. Upload lib/filecheck/ + the changed files to /sites/clickclick.be/shop-v2/. Test in the test shop before go-live.

## Git / VS Code (note, 3 Dec 2026)
ClickClick-Web-tools is already a git repository linked to github.com/KrisCCG/CCG-Web-tools (one commit so far).
Kris prefers VS Code over FileZilla for uploading, with GitHub active. Not set up yet.
