import React, {useRef, useState} from 'react';
import './booking-header.css';

export default function BookingHeader(){
  const [open,setOpen]=useState(false);
  const toggle=useRef(null);
  return <header className="booking-header" onKeyDown={event=>{
    if(open && event.key==='Escape'){setOpen(false);toggle.current.focus();}
  }} onBlur={event=>{
    if(event.relatedTarget && !event.currentTarget.contains(event.relatedTarget))setOpen(false);
  }}>
    <div className="nav-wrap">
      <a className="brand" href="/" aria-label="Studio Amoli, início">
        <span className="brand-image"><img src="/images/logo-transparente.png" alt="Studio Amoli"/></span>
      </a>
      <button type="button" className="hamburger" ref={toggle} aria-expanded={open}
        aria-controls="main-nav" aria-label={open?'Fechar menu':'Abrir menu'}
        onClick={()=>setOpen(!open)}><span/><span/></button>
      <nav id="main-nav" className={open?'open':''} aria-label="Navegação principal">
        <a href="/">Início</a>
        <a href="/#servicos" className="active" aria-current="location">Serviços</a>
        <a href="/#sobre">Sobre nós</a>
      </nav>
    </div>
  </header>;
}
