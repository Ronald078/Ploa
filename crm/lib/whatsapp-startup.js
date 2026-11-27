'use strict';

async function inspectStartupPage(client) {
  try {
    return await client.pupPage.evaluate(() => {
      const hasWindowRequire = typeof window.require === 'function';
      const moduleAvailability = {};
      for (const name of ['WAWebSocketModel', 'WAWebConnModel', 'WAWebCmd', 'WAWebAltDeviceLinkingApi', 'WAWebUserPrefsMeUser']) {
        try { moduleAvailability[name] = Boolean(window.require?.(name)); }
        catch { moduleAvailability[name] = false; }
      }
      let socketModelAvailable = false;
      let socketAvailable = false;
      let socketModuleError = false;
      let socketState;
      try {
        const model = window.require?.('WAWebSocketModel');
        socketModelAvailable = Boolean(model);
        socketAvailable = Boolean(model?.Socket);
        socketState = model?.Socket?.state;
      } catch {
        socketModuleError = true;
      }
      const allowedStates = new Set(['OPENING', 'UNLAUNCHED', 'PAIRING', 'UNPAIRED', 'UNPAIRED_IDLE', 'CONNECTED']);
      const debugVersion = String(window.Debug?.VERSION ?? '');
      const normalizedVersion = /^\d{1,3}\.\d{1,5}\.\d{5,20}$/.test(debugVersion) ? debugVersion : 'OTHER';
      const whatsappResourceCount = performance.getEntriesByType('resource').reduce((count, entry) => {
        try {
          const host = new URL(entry.name).hostname;
          return count + (host === 'web.whatsapp.com' || host === 'static.whatsapp.net' ? 1 : 0);
        } catch { return count; }
      }, 0);
      return {
        pageHost: ['web.whatsapp.com', 'whatsapp.com'].includes(location.hostname) ? location.hostname : 'OTHER',
        documentReady: document.readyState,
        debugVersion: normalizedVersion,
        titleLooksLikeWhatsApp: /whatsapp/i.test(document.title),
        loadedScriptCount: document.scripts.length,
        whatsappResourceCount,
        hasWindowRequire,
        moduleAvailability,
        socketModelAvailable,
        socketAvailable,
        socketModuleError,
        socketState: allowedStates.has(socketState) ? socketState : 'UNAVAILABLE',
      };
    });
  } catch {
    return { pageHost: 'UNAVAILABLE', documentReady: 'UNAVAILABLE', debugVersion: 'UNAVAILABLE', titleLooksLikeWhatsApp: false, loadedScriptCount: 0, whatsappResourceCount: 0, hasWindowRequire: false, moduleAvailability: {}, socketModelAvailable: false, socketAvailable: false, socketModuleError: false, socketState: 'UNAVAILABLE' };
  }
}

async function initializeWithDeadline(client,{timeoutMs=90000,setTimeout=global.setTimeout,clearTimeout=global.clearTimeout}={}){
  const observedPage = { value: null, metrics: { pageErrorTypes: {}, failedResources: { whatsapp: 0, static: 0 }, failedResourceKinds: {}, httpErrors: { whatsapp: {}, static: {} } }, listeners: null };
  const classifyHost = value => {
    try {
      const host = new URL(value).hostname;
      if (host === 'web.whatsapp.com' || host === 'whatsapp.com') return 'whatsapp';
      if (host === 'static.whatsapp.net') return 'static';
    } catch {}
    return '';
  };
  const attachPageDiagnostics = () => {
    const page = client.pupPage;
    if (!page || observedPage.value === page) return;
    observedPage.value = page;
    const pageError = error => {
      const name = ['Error', 'TypeError', 'ReferenceError', 'SyntaxError', 'RangeError', 'EvalError', 'URIError'].includes(error?.name) ? error.name : 'OTHER';
      observedPage.metrics.pageErrorTypes[name] = (observedPage.metrics.pageErrorTypes[name] || 0) + 1;
    };
    const requestFailed = request => {
      const host = classifyHost(request.url());
      if (!host) return;
      observedPage.metrics.failedResources[host] += 1;
      const errorText = request.failure()?.errorText || '';
      const kind = /NAME_NOT_RESOLVED|INTERNET_DISCONNECTED/i.test(errorText) ? 'dns' :
        /TIMED_OUT|CONNECTION_RESET|CONNECTION_CLOSED/i.test(errorText) ? 'network' :
        /CERT_|SSL_|TLS/i.test(errorText) ? 'tls' :
        /BLOCKED/i.test(errorText) ? 'blocked' : 'other';
      observedPage.metrics.failedResourceKinds[kind] = (observedPage.metrics.failedResourceKinds[kind] || 0) + 1;
    };
    const response = result => {
      const host = classifyHost(result.url());
      const status = result.status();
      if (!host || status < 400) return;
      const bucket = status < 500 ? '4xx' : '5xx';
      observedPage.metrics.httpErrors[host][bucket] += (observedPage.metrics.httpErrors[host][bucket] || 0) + 1;
    };
    observedPage.listeners = { pageError, requestFailed, response };
    page.on('pageerror', pageError);
    page.on('requestfailed', requestFailed);
    page.on('response', response);
  };
  const pageWatch = setInterval(attachPageDiagnostics, 25);
  let timer,resolveUsable,rejectTimeout;
  const usable=new Promise(resolve=>{resolveUsable=resolve;});
  const deadline=new Promise((_,reject)=>{rejectTimeout=reject;});
  const timeoutError=()=>new Error('O WhatsApp Web ficou sem avançar na inicialização pelo prazo esperado. A sessão foi preservada; uma nova tentativa usará a mesma conexão.');
  const resetDeadline=()=>{
    clearTimeout(timer);
    timer=setTimeout(()=>rejectTimeout(timeoutError()),timeoutMs);
  };
  const ready=()=>resolveUsable(),qr=()=>resolveUsable();
  // A sincronização do WhatsApp pode levar mais de 90 s. Só expira quando não
  // há progresso; cada avanço de loading_screen renova o prazo sem ocultar
  // travamentos em que a sincronização deixa de avançar.
  try{
    client.once('ready',ready);client.once('qr',qr);
    client.on('authenticated',resetDeadline);
    client.on('loading_screen',resetDeadline);
    resetDeadline();
    await Promise.race([
      Promise.all([Promise.resolve().then(()=>client.initialize()),usable]),
      deadline,
    ]);
  }catch(error){
    const failure=error&&['object','function'].includes(typeof error)?error:new Error(String(error));
    if(client.pupPage){
      failure.whatsappStartupSnapshot=await inspectStartupPage(client);
      const requestedVersion=String(client.options?.webVersion??'');
      failure.whatsappStartupSnapshot.requestedWebVersion=/^\d{1,3}\.\d{1,5}\.\d{5,20}$/.test(requestedVersion)?requestedVersion:'DEFAULT';
      const cacheType=client.options?.webVersionCache?.type;
      failure.whatsappStartupSnapshot.webVersionCacheType=['local','remote','none'].includes(cacheType)?cacheType:'OTHER';
      failure.whatsappStartupSnapshot.runtimeDiagnostics=observedPage.metrics;
      if (failure.whatsappStartupSnapshot.pageHost === 'web.whatsapp.com' && failure.whatsappStartupSnapshot.moduleAvailability?.WAWebSocketModel === false) {
        failure.code = 'PLOA_WHATSAPP_WEB_MODULE_MISSING';
      }
    }
    throw failure;
  }finally{
    clearTimeout(timer);
    clearInterval(pageWatch);
    if(observedPage.value&&observedPage.listeners){
      const remove=typeof observedPage.value.off==='function'?observedPage.value.off.bind(observedPage.value):
        typeof observedPage.value.removeListener==='function'?observedPage.value.removeListener.bind(observedPage.value):null;
      if(remove){
        remove('pageerror',observedPage.listeners.pageError);
        remove('requestfailed',observedPage.listeners.requestFailed);
        remove('response',observedPage.listeners.response);
      }
    }
    client.removeListener('ready',ready);client.removeListener('qr',qr);
    client.removeListener('authenticated',resetDeadline);
    client.removeListener('loading_screen',resetDeadline);
  }
}
module.exports={initializeWithDeadline,inspectStartupPage};
