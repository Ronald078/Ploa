'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { findBrowserExecutable, findWhatsAppBrowserExecutable } = require('./browser-executable');

// Em modo oculto o Chrome se apresenta como "HeadlessChrome". Usa a assinatura normal do
// navegador instalado, com a versão real lida da pasta do programa.
function desktopUserAgent(executablePath,{readdir=fs.readdirSync}={}){
  if(!executablePath)return '';
  let major='';
  try{
    const parse=name=>name.split('.').map(Number);
    const versions=readdir(path.dirname(executablePath)).filter(name=>/^\d+\.\d+\.\d+\.\d+$/.test(name))
      .sort((a,b)=>{const x=parse(a),y=parse(b);for(let i=0;i<4;i++)if(x[i]!==y[i])return y[i]-x[i];return 0;});
    major=versions[0]?.split('.')[0]||'';
  }catch{}
  if(!major)return '';
  return `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${major}.0.0.0 Safari/537.36`;
}
function whatsappBrowserOptions({env=process.env,executablePath=findWhatsAppBrowserExecutable({env})}={}){
  const opera=/(?:^|[\\/])opera(?:\.exe)?$/i.test(executablePath||'');
  const userAgent=desktopUserAgent(executablePath);
  return {
    executablePath,headless:true,
    args:['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage',
      '--disable-accelerated-2d-canvas','--disable-gpu','--no-first-run','--no-default-browser-check',
      ...(opera?['--disable-splash-screen']:[]),...(userAgent?['--user-agent='+userAgent]:[])],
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

module.exports = { whatsappBrowserOptions, localWhatsAppBrowser, desktopUserAgent };
