import React from 'react';
export default function PublicNavigation(){
  const services=window.location.pathname==='/agendar';
  const legal=['/politica-de-privacidade','/termos-de-uso'].includes(window.location.pathname.replace(/\/+$/,''));
  const consulting=window.location.pathname==='/consultar';
  const active=legal?'':consulting?'consultar':services?'agenda':'portfolio';
  return <nav aria-label="Navegação principal">{[['portfolio','Início','/'],['agenda','Serviços','/#servicos'],['sobre','Sobre nós','/#sobre'],['consultar','Consultar','/consultar']].map(([key,label,href])=><a key={key} href={href} className={active===key?'portfolio-active':''} aria-current={active===key?((key==='agenda'||key==='consultar')?'page':'location'):undefined}>{label}</a>)}</nav>;
}





