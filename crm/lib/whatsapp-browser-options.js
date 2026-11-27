'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { findBrowserExecutable, findWhatsAppBrowserExecutable } = require('./browser-executable');

function whatsappBrowserOptions({env=process.env,executablePath=findWhatsAppBrowserExecutable({env})}={}){
  const opera=/(?:^|[\\/])opera(?:\.exe)?$/i.test(executablePath||'');
  return {
    executablePath,headless:true,
    args:['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage',
      '--disable-accelerated-2d-canvas','--disable-gpu','--no-first-run','--no-default-browser-check',
      ...(opera?['--disable-splash-screen']:[])],
    ...(opera?{env:{...env,OPERA_DISABLE_SPLASH_SCREEN:'1'}}:{}),
  };
}
function localWhatsAppBrowser(root, { env = process.env, isFile } = {}) {
  let browser;
  try {
    browser = fs.readFileSync(path.join(root, '.ploa-local', 'whatsapp-browser.txt'), 'utf8').trim();
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return { auth: {}, puppeteer: whatsappBrowserOptions({ env }) };
  }

  if (browser !== 'chrome') throw new Error('A escolha local do navegador do WhatsApp é inválida.');
  const executablePath = findBrowserExecutable({
    env: { ...env, PUPPETEER_EXECUTABLE_PATH: '' },
    preferredBrowser: 'chrome',
    isFile,
  });
  if (!executablePath || !/(?:^|[\\/])chrome\.exe$/i.test(executablePath)) {
    throw new Error('O Chrome configurado para o WhatsApp do Ploa não está instalado.');
  }

  // Edge and Chrome keep independent authentication profiles under the same root.
  return { auth: { clientId: 'chrome' }, puppeteer: whatsappBrowserOptions({ env, executablePath }) };
}

module.exports = { whatsappBrowserOptions, localWhatsAppBrowser };
