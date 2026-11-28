import React, { useEffect } from 'react';
import { GuideCard, useConnections } from './ConnectionGuide.jsx';
import { pageLink } from './navigation.js';

// Anúncios abre o minerador (tela antiga). Empresa nova sem token da Meta vê antes o tutorial.
export function AdsGate() {
  const [connections, reload] = useConnections();
  const showGuide = connections?.features?.meta?.showGuide;
  useEffect(() => { if (connections && !showGuide) window.location.replace(pageLink('ads')); }, [connections, showGuide]);
  if (!connections || !showGuide) return <p className="ploa-note">Abrindo o minerador…</p>;
  return <section className="view-panel next-operation next-enter" data-view-panel="anuncios"><GuideCard feature="meta" onDone={reload} /></section>;
}
