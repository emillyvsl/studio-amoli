import React,{useEffect,useState} from 'react';
import {ArrowUp} from 'lucide-react';
import Brand from './brand';
export default function SiteFooter(){
  const [showTop,setShowTop]=useState(false);
  useEffect(()=>{const update=()=>setShowTop(window.scrollY>350);update();window.addEventListener('scroll',update,{passive:true});return()=>window.removeEventListener('scroll',update);},[]);
  return <footer className="studio-footer"><div className="studio-footer-main"><div className="studio-footer-brand"><Brand subtitle="Studio Amoli"/><p>Um cuidado que começa antes do espelho.</p><small>Studio de Cílios</small></div></div><div className="studio-footer-bottom"><span>© {new Date().getFullYear()} Studio Amoli. Todos os direitos reservados.</span><nav className="footer-legal-links" aria-label="Informações legais"><a href="/politica-de-privacidade">Política de Privacidade</a><a href="/termos-de-uso">Termos de Uso</a></nav></div>{showTop&&<button type="button" className="back-to-top" aria-label="Voltar ao topo" title="Voltar ao topo" onClick={()=>window.scrollTo({top:0,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}><ArrowUp size={21} aria-hidden="true"/></button>}</footer>;
}

