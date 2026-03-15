#!/usr/bin/env node
/**
 * tid-converter: Import .tid files into TiddlyWiki (0-detail.html) and save result.
 * - Loads 0-detail.html in Puppeteer
 * - Drops files from logs/parsed/tid into the Import drop zone
 * - Clicks Import, then Save changes (que dispara o save do browser / janela de salvar)
 * - O HTML resultante vem do download gerado pelo Save changes, não de page.content()
 * - Salva esse arquivo em tid-converter/result.html
 */

const path = require('path');
const fs = require('fs');
const puppeteer = require('puppeteer');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const DETAIL_HTML = process.env.DETAIL_HTML || path.join(PROJECT_ROOT, '0-detail.html');
const TID_DIR = process.env.TID_DIR || path.join(PROJECT_ROOT, 'logs', 'parsed', 'tid');
const DOWNLOAD_DIR = process.env.DOWNLOAD_DIR || __dirname;
const OUTPUT_HTML = process.env.OUTPUT_HTML || path.join(__dirname, 'result.html');

function getTidFiles() {
  if (!fs.existsSync(TID_DIR)) {
    throw new Error(`Pasta não encontrada: ${TID_DIR}`);
  }
  const names = fs.readdirSync(TID_DIR).filter((n) => n.endsWith('.tid'));
  return names.map((n) => path.join(TID_DIR, n));
}

async function run() {
  const tidFiles = getTidFiles();
  if (tidFiles.length === 0) {
    throw new Error(`Nenhum arquivo .tid em ${TID_DIR}`);
  }

  if (!fs.existsSync(DETAIL_HTML)) {
    throw new Error(`Arquivo não encontrado: ${DETAIL_HTML}`);
  }

  const fileUrl = `file://${DETAIL_HTML.replace(/\\/g, '/')}#$:/Import`;
  console.log('Abrindo', fileUrl);
  console.log('Arquivos .tid:', tidFiles.length);

  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const page = await browser.newPage();

    await page.goto(fileUrl, {
      waitUntil: 'networkidle0',
      timeout: 60000,
    });

    // Wait for Import UI (drop zone or droppable area)
    await page.waitForSelector('.tc-dropzone, .tc-import-droppable, [data-tiddler-title="$:/Import"]', {
      timeout: 15000,
    }).catch(() => {});

    // Small delay for TW to be ready
    await new Promise((r) => setTimeout(r, 1500));

    // Strategy: inject a hidden file input, set files via Puppeteer, then dispatch drop event with those files
    const dropZoneSelector = '.tc-dropzone, .tc-import-droppable, .tc-tiddler-frame';
    const injected = await page.evaluate((sel) => {
      const zone = document.querySelector(sel) || document.querySelector('.tc-tiddler-body');
      if (!zone) return false;
      const input = document.createElement('input');
      input.type = 'file';
      input.multiple = true;
      input.style.cssText = 'position:absolute;opacity:0;width:100%;height:100%;top:0;left:0;pointer-events:none;';
      input.id = 'tid-converter-file-input';
      zone.style.position = 'relative';
      zone.appendChild(input);
      return true;
    }, dropZoneSelector);

    if (!injected) {
      throw new Error('Não foi possível encontrar a zona de drop do Import.');
    }

    const fileInput = await page.$('#tid-converter-file-input');
    if (!fileInput) throw new Error('Input de arquivo não encontrado.');
    await fileInput.uploadFile(...tidFiles);

    // Dispatch drop event using the files from the input
    await page.evaluate(() => {
      const input = document.getElementById('tid-converter-file-input');
      const zone = input && input.parentElement;
      if (!input || !input.files || input.files.length === 0 || !zone) return false;
      const dt = new DataTransfer();
      for (let i = 0; i < input.files.length; i++) dt.items.add(input.files[i]);
      const rect = zone.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      ['dragenter', 'dragover', 'drop'].forEach((type) => {
        const e = new DragEvent(type, {
          bubbles: true,
          cancelable: true,
          dataTransfer: dt,
          clientX: x,
          clientY: y,
        });
        zone.dispatchEvent(e);
      });
      return true;
    });

    // Wait for "These tiddlers are ready to import" and Import button
    await page.waitForFunction(
      () => {
        const text = document.body.innerText || '';
        return text.includes('ready to import') || text.includes('Import');
      },
      { timeout: 20000 }
    );

    await new Promise((r) => setTimeout(r, 1000));

    // Click Import button
    const importClicked = await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const btn = buttons.find((b) => /Import/i.test(b.textContent || ''));
      if (btn) {
        btn.click();
        return true;
      }
      return false;
    });
    if (!importClicked) throw new Error('Botão Import não encontrado.');

    await new Promise((r) => setTimeout(r, 3000));

    // Configurar download: o clique em Save changes abrirá o fluxo de salvar do browser;
    // redirecionamos o arquivo para DOWNLOAD_DIR e usamos o arquivo baixado como resultado.
    if (!fs.existsSync(DOWNLOAD_DIR)) fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });
    const client = await page.createCDPSession();
    await client.send('Page.setDownloadBehavior', {
      behavior: 'allow',
      downloadPath: DOWNLOAD_DIR,
    });

    const filesBefore = new Set(fs.readdirSync(DOWNLOAD_DIR));

    // Click Save changes (toolbar) — dispara o save que gera o download
    const saveClicked = await page.evaluate(() => {
      const byTitle = document.querySelector('[title="Save changes"]');
      if (byTitle) {
        byTitle.click();
        return true;
      }
      const buttons = Array.from(document.querySelectorAll('button'));
      const btn = buttons.find((b) => /Save changes/i.test(b.textContent || ''));
      if (btn) {
        btn.click();
        return true;
      }
      const links = Array.from(document.querySelectorAll('a, span'));
      const link = links.find((el) => /Save changes/i.test(el.textContent || ''));
      if (link) {
        link.click();
        return true;
      }
      return false;
    });
    if (!saveClicked) throw new Error('Botão Save changes não encontrado.');

    // Aguardar o arquivo baixado (resultado do Save changes) aparecer na pasta
    const timeoutMs = 30000;
    const pollMs = 300;
    const start = Date.now();
    let downloadedPath = null;
    while (Date.now() - start < timeoutMs) {
      const current = fs.readdirSync(DOWNLOAD_DIR);
      const added = current.filter((f) => !filesBefore.has(f));
      const complete = added.find((f) => !f.endsWith('.crdownload'));
      if (complete) {
        downloadedPath = path.join(DOWNLOAD_DIR, complete);
        break;
      }
      await new Promise((r) => setTimeout(r, pollMs));
    }
    if (!downloadedPath) throw new Error('Download do HTML não concluído (timeout).');

    // Garantir que o resultado final fique em result.html
    if (path.resolve(downloadedPath) !== path.resolve(OUTPUT_HTML)) {
      fs.renameSync(downloadedPath, OUTPUT_HTML);
    }
    console.log('HTML salvo em:', OUTPUT_HTML);
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
