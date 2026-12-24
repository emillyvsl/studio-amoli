import {freeSlots} from './booking-slots.mjs';
import {servicesFor} from './professional-services.mjs';
import BookingGroup,{appointment} from './booking-group';
import {formatWhatsApp} from './phone';
import {canonicalAdminUrl,isAdminPath} from './admin-routes';
import {setupSectionNavigation} from './section-navigation';
import {canComplement} from './service-complements';
import BookingLookup from './booking-lookup';
import LegalPage from './legal-pages';
import PaymentReturn from './payment-return';
import BookingHeader from './booking-header';

import PublicNavigation from './public-navigation';
import SiteFooter from './site-footer';
import React,{ useEffect,useState,useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { Sparkles,Scissors,Check,Clock3,MapPin } from 'lucide-react';
import { api,send,money,dateLabel } from './api';
import Account from './account';
import Admin from './admin';
import Brand from './brand';
import {showError,confirmAction} from './alerts';
import CatalogServices,{isAddon,OptionalServices} from './catalog-services';
import BookingSchedule from './booking-schedule';
import ReservationPayment,{openCheckoutTab,launchCheckout,reservationKey,announcePaymentUpdate} from './reservation-payment';
import './styles.css';
import './design.css';
import './manager-mobile.css';
import './booking-theme.css';

function App() {
  const [items,setItems]=useState([]);
  const [maintenance,setMaintenance]=useState(null);
  const [catalog,setCatalog]=useState(null),[error,setError]=useState(''),[step,setStep]=useState(1),[serviceIds,setServiceIds]=useState([]),[professionalId,setProfessionalId]=useState(''),[date,setDate]=useState(''),[scheduleStage,setScheduleStage]=useState('professional'),[slots,setSlots]=useState([]),[slot,setSlot]=useState(null),[busy,setBusy]=useState(false),[refresh,setRefresh]=useState(0),[user,setUser]=useState(null),[client,setClient]=useState({name:'',birthDate:'',birthdayConsent:false,whatsapp:'',email:'',consent:false,termsAccepted:false}),[booking,setBooking]=useState(null),[paymentConfigured,setPaymentConfigured]=useState(false),[checkoutUrl,setCheckoutUrl]=useState('');
  const reserving=useRef(false);
  useEffect(()=>{
    api('/catalog').then(data=>{
      const requested=new URLSearchParams(location.search).get('servico');
      if(location.pathname==='/agendar' && requested){
        const service=data.services.find(s=>s.name.toLowerCase()===requested.toLowerCase());
        if(!service || !data.professionals.some(p=>p.allServices||p.serviceIds.includes(service.id))){
          setError('Este serviço ainda não está disponível na agenda online.');
          return;
        }
        setServiceIds([service.id]);
        setStep(2);
      }
      setCatalog(data);if(window.location.pathname==='/agendar'&&window.location.hash==='#booking')requestAnimationFrame(()=>requestAnimationFrame(()=>document.getElementById('booking')?.scrollIntoView({block:'start'})));}).catch(e=>setError(e.message));
    api((new URLSearchParams(window.location.search).has('painel')||window.location.pathname==='/equipe')?'/auth/me':'/auth/booking-session').then(async d=>{
      setUser(d.user);
      if(window.location.pathname==='/pagamento-concluido'||window.location.pathname==='/equipe'||new URLSearchParams(window.location.search).has('painel'))return;
      let saved=null;try{const id=Number(localStorage.getItem(reservationKey(d.user.id)));if(Number.isInteger(id)&&id>0)saved=await api(`/bookings/${id}`);}catch{}
      if(!saved?.booking||['Confirmado','Cancelado','Concluído','Em atendimento'].includes(saved.booking.status))saved=await api('/bookings/pending');
      if(saved.booking){setBooking({bookingId:saved.booking.id});setStep(4);}
    }).catch(()=>{});
    api('/payments/config').then(d=>setPaymentConfigured(d.configured)).catch(()=>{});
  },[]);
  useEffect(()=>{
    const focus=()=>{
      if(!slot)setRefresh(v=>v+1);
      api('/payments/config').then(data=>setPaymentConfigured(data.configured)).catch(()=>{});
    };
    window.addEventListener('focus',focus);
    return()=>window.removeEventListener('focus',focus);
  },[slot]);
  useEffect(()=>{
    if(step===3||slot)return;
    setSlots([]);
    if(step===4||!professionalId||!serviceIds.length||!date||scheduleStage!=='datetime'){setBusy(false);return;}
    const controller=new AbortController();setBusy(true);setError('');
    api(`/availability?maintenance=${maintenance?1:0}&date=${date}&professionalId=${professionalId}&serviceIds=${serviceIds.join(',')}`,{signal:controller.signal}).then(d=>setSlots(d.slots)).catch(e=>{if(e.name!=='AbortError')setError(e.message);}).finally(()=>{if(!controller.signal.aborted)setBusy(false);});
    return()=>controller.abort();
  },[date,professionalId,serviceIds,refresh,scheduleStage,step===4,slot,maintenance]);
  useEffect(()=>{if(error)showError(error);},[error]);
  useEffect(()=>{if(step>1)document.getElementById('booking')?.scrollIntoView({behavior:'smooth',block:'start'});},[step]);
  if(new URLSearchParams(window.location.search).has('painel')||window.location.pathname==='/equipe')return <Admin/>;
  if(window.location.pathname==='/pagamento-concluido')return <PaymentReturn/>;
  if(window.location.pathname==='/consultar')return <div className="app-shell catalog-shell lookup-page"><header className="topbar portfolio-topbar"><Brand subtitle="Studio Amoli"/><PublicNavigation/></header><main><BookingLookup/></main><SiteFooter/></div>;
  if(!catalog&&error&&location.pathname==='/agendar'){
    const name=new URLSearchParams(location.search).get('servico');
    return <main className="loading-screen"><p>Não foi possível abrir a agenda para {name}.</p><a href={'https://wa.me/5568984066053?text='+encodeURIComponent('Olá! Gostaria de agendar '+name+'.')}>Agendar pelo WhatsApp</a><a href="/#servicos">Voltar aos serviços</a></main>
  }
  if(!catalog)return <main className="loading-screen">{error||'Preparando seu momento…'}{error&&<button onClick={()=>window.location.reload()}>Tentar novamente</button>}</main>;
  const selected=serviceIds.map(id=>catalog.services.find(s=>s.id===id)).filter(Boolean).map((s,i)=>({
    ...s,duration:s.details?.durations?.[professionalId]??s.duration,
    ...(i===0&&maintenance?{name:s.name+' (manutenção)',price:s.details.maintenance}:{})
  }));
  const total=slot?.totalPrice??selected.reduce((sum,s)=>sum+Number(s.price),0),deposit=slot?.deposit??Math.round(total*100*.3)/100;
  const lockedId=items[0]?.professionalId;
  const eligible=catalog.professionals.filter(p=>(!lockedId||p.id===lockedId)&&
    (p.allServices||serviceIds.every(id=>p.serviceIds.includes(id))));
  const professional=eligible.find(p=>p.id===Number(professionalId));
  const assigned=servicesFor(catalog.services,professional);
  const current=appointment({maintenance:maintenance===true,date,professionalId,serviceIds},slot,selected,catalog.professionals);
  const extraServices=assigned.filter(s=>!isAddon(s)).map(s=>({...s,duration:s.details?.durations?.[professionalId]??s.duration}));
  const toggleService=(id,complement=false)=>setServiceIds(ids=>{const service=catalog.services.find(s=>s.id===id);if(!service)return ids;if(complement){const main=catalog.services.find(s=>s.id===ids[0]);if(!canComplement(main,service))return ids;if(ids.includes(id))return ids.filter(value=>value!==id);const others=String(service.category).toUpperCase()==='PENTEADO'?ids.filter(value=>value===ids[0]||String(catalog.services.find(s=>s.id===value)?.category).toUpperCase()!=='PENTEADO'):ids;return [...others,id];}return ids[0]===id?[]:[id];});
  const addons=(lockedId?assigned:catalog.services).filter(s=>canComplement(selected[0],s));
  const optionalServices=<OptionalServices
    addons={addons}
    selected={serviceIds} chosen={selected}
    professionals={eligible}
    onToggle={(id)=>{setSlots([]);toggleService(id,true);}}
  />;
  function removeCurrent(){
    const previous=items.at(-1);
    setError('');
    setSlots([]);
    if(!previous){
      setSlot(null);
      setServiceIds([]);
      setMaintenance(null);
      setProfessionalId('');
      setDate('');
      setScheduleStage('professional');
      setStep(1);
      document.getElementById('booking')?.scrollIntoView({behavior:'smooth'});
      return;
    }
    setItems(items.slice(0,-1));
    setServiceIds(previous.serviceIds);
    setMaintenance(previous.maintenance??false);
    setProfessionalId(String(previous.professionalId));
    setDate(previous.date);
    setSlot(previous.slot);
    setScheduleStage('datetime');
  }
  function addAppointment(nextId){
    if(!current||busy)return;
    const main=extraServices.find(s=>s.id===(nextId||serviceIds[0]));
    if(!main)return;
    setItems([...items,{...current,slot}]);
    setRefresh(v=>v+1);
    setSlot(null);
    setServiceIds([nextId||serviceIds[0]]);
    setMaintenance(null);
    setSlots([]);
    const hasAddons=assigned.some(s=>canComplement(main,s));
    setScheduleStage(hasAddons?'addons':main.details?.maintenance?'professional':'datetime');
    setStep(2);
    requestAnimationFrame(()=>document.querySelector('.schedule-panel')?.scrollIntoView({behavior:'smooth',block:'start'}));
  }
  async function cancelDraft(){
    if(reserving.current || busy)return;
    const discard=await confirmAction(
      'Cancelar agendamento?',
      'Você perderá os serviços, os horários e os dados preenchidos nesta etapa.',
      'Sim, cancelar agendamento',
      'Continuar preenchendo'
    );
    if(discard && !reserving.current)window.location.replace('/#servicos');
  }
  const reserve=async e=>{
    e.preventDefault();if(reserving.current||!slot)return;reserving.current=true;setError('');setBusy(true);
    let bookingUser=user;
    const tab=paymentConfigured?openCheckoutTab():null;
    try{
      if(!bookingUser||bookingUser.role!=='CLIENT'){const guest=await send('/auth/guest',{name:client.name,whatsapp:client.whatsapp});bookingUser=guest.user;setUser(bookingUser);}
      const result=await send('/bookings',{items:[...items.map(({slot,...item})=>item),current],clientName:client.name,birthDate:client.birthDate,birthdayConsent:client.birthdayConsent,whatsapp:client.whatsapp,clientEmail:client.email,termsAccepted:client.termsAccepted,termsVersion:'2026-11-08',expectedTotalPrice:total,followUpConsent:client.followUpConsent===true,whatsappConsent:client.consent,date,startMinute:slot.start,professionalId:Number(professionalId),serviceIds});
      setBooking(result);setCheckoutUrl('');setStep(4);try{localStorage.setItem(reservationKey(bookingUser.id),String(result.bookingId));}catch{}
      if(paymentConfigured){try{setCheckoutUrl(await launchCheckout(result.bookingId,tab));}catch(e){setError(e.connectionLost?'Sua reserva foi criada, mas a resposta do pagamento foi interrompida. Atualize a situação abaixo antes de tentar novamente.':e.message);}}
    }catch(e){
      if(tab&&!tab.closed)tab.close();
      if(e.connectionLost){
        let pending=null;try{pending=await api('/bookings/pending');}catch{}
        if(pending?.booking){setBooking({bookingId:pending.booking.id});setStep(4);try{localStorage.setItem(reservationKey(bookingUser?.id),String(pending.booking.id));}catch{}setError('Sua reserva foi localizada. Confira o contador e a situação do pagamento abaixo.');}
        else setError('A conexão foi interrompida antes de recebermos a resposta da reserva. Atualize a página para verificar se ela foi criada antes de tentar outra.');
      }else{setError(e.message);if(e.status===409){setSlot(null);setStep(2);setRefresh(v=>v+1);}if(e.status===401)setUser(null);}
    }
    finally{reserving.current=false;setBusy(false);}
  };

  return <div className="app-shell catalog-shell services-shell"><BookingHeader/><main><section className="booking-area" id="booking">{(step>1||serviceIds.length>0)&&<nav className="steps" aria-label="Etapas do agendamento">{['Serviços','Profissional e horário','Seus dados','Reserva'].map((label,index)=><button type="button" className={step===index+1?'step active':'step'} key={label} aria-current={step===index+1?'step':undefined} disabled={busy||index+1>=step||!!booking?.bookingId} onClick={()=>{if(index===0){location.assign('/#servicos');return;}setError('');setStep(index+1);document.getElementById('booking')?.scrollIntoView({behavior:'smooth',block:'start'});}}><span>{index+1}</span>{label}</button>)}</nav>}{error&&<p className="notice" role="alert">{error}</p>}
  {step===1&&<CatalogServices services={catalog.services} professionals={catalog.professionals} selected={serviceIds} onToggle={toggleService} onContinue={()=>{if(!serviceIds.length||!eligible.length)return;setProfessionalId('');setDate('');setScheduleStage('professional');setSlot(null);setError('');setStep(2);}}/>}
  {step===2&&<BookingSchedule mainService={catalog.services.find(s=>s.id===serviceIds[0])} maintenance={maintenance} chooseMaintenance={value=>{setMaintenance(value);setDate('');setSlots([]);setSlot(null);}} optionalServices={optionalServices} hasAddons={addons.length>0} previousCount={items.length} stage={scheduleStage} setStage={setScheduleStage} professionals={eligible} professionalId={professionalId} setProfessionalId={setProfessionalId} date={date} setDate={setDate} slots={freeSlots(slots,items,date)} groupActions={<BookingGroup onRemoveCurrent={removeCurrent} items={items} setItems={setItems} current={current} busy={busy} onAdd={addAppointment} extraServices={extraServices}/>} slot={slot} setSlot={setSlot} busy={busy} onRefresh={()=>setRefresh(v=>v+1)} onBack={()=>location.assign("/#servicos")} onContinue={()=>setStep(3)} services={selected} total={total} deposit={deposit}/>}
  {step===3&&<section className="details-panel"><button className="back-button" onClick={()=>setStep(2)}>← Voltar aos horários</button><form onSubmit={reserve}><h2>Dados da responsável</h2><label>Nome completo<input required autoComplete="name" placeholder="Nome da responsável pela reserva" minLength={2} maxLength={120} value={client.name} onChange={e=>setClient({...client,name:e.target.value})}/></label><label>Data de nascimento<input type="date" required autoComplete="bday" value={client.birthDate||''} onChange={e=>setClient({...client,birthDate:e.target.value})}/></label><label className="check-label"><input type="checkbox" checked={client.birthdayConsent===true} onChange={e=>setClient({...client,birthdayConsent:e.target.checked})}/>Quero receber uma mensagem de aniversário pelo WhatsApp (opcional).</label><label>WhatsApp com DDD<input placeholder="(68) 99999-9999" autoComplete="tel-national" type="tel" inputMode="numeric" pattern="\([0-9]{2}\) [0-9]{4,5}-[0-9]{4}" title="Informe o DDD e o número do WhatsApp" required value={client.whatsapp} onChange={e=>setClient({...client,whatsapp:formatWhatsApp(e.target.value)})}/></label><label>E-mail<input type="email" required autoComplete="email" maxLength={254} placeholder="Para receber a confirmação e o convite do atendimento" value={client.email||''} onChange={e=>setClient({...client,email:e.target.value})}/></label>
    <BookingGroup onRemoveCurrent={removeCurrent} items={items} setItems={setItems} current={current} busy={busy} onAdd={addAppointment} extraServices={extraServices}/>
    <label className="check-label"><input type="checkbox" checked={client.consent} onChange={e=>setClient({...client,consent:e.target.checked})}/>Quero receber confirmação e lembretes pelo WhatsApp (opcional).</label>
    <label className="check-label"><input type="checkbox" checked={client.followUpConsent===true} onChange={e=>setClient({...client,followUpConsent:e.target.checked})}/>Quero receber pedidos de avaliação e lembretes de retoque pelo WhatsApp (opcional).</label>
    <label className="check-label booking-terms"><input type="checkbox" required checked={client.termsAccepted===true} onChange={e=>setClient({...client,termsAccepted:e.target.checked})}/><span>Li e concordo com os <a href="/termos-de-uso" target="_blank" rel="noopener noreferrer">Termos de Uso</a> e estou ciente da <a href="/politica-de-privacidade" target="_blank" rel="noopener noreferrer">Política de Privacidade</a>.</span></label><p>Ao confirmar, os horários ficarão bloqueados por 10 minutos. O checkout abre em outra aba e o contador permanece nesta página.</p><button className="primary-button" disabled={busy||!slot||!client.termsAccepted}>{busy?'Preparando reserva…':paymentConfigured?'Reservar e pagar sinal':'Reservar horário'}</button>
    <button type="button" className="cancel-draft" disabled={busy} onClick={cancelDraft}>Cancelar agendamento</button>
  </form></section>}
  {step===4&&booking&&<ReservationPayment bookingId={booking.bookingId} userId={user?.id} paymentConfigured={paymentConfigured} checkoutUrl={checkoutUrl} onNew={()=>{try{localStorage.removeItem(reservationKey(user?.id));}catch{}window.location.assign('/agendar?nova-reserva='+Date.now()+'#booking');}}/>}
  </section></main><SiteFooter/></div>;
}
if(window.location.pathname.replace(/\/+$/,'')==='/servicos'){const url=new URL(window.location.href);url.pathname='/agendar';window.history.replaceState(window.history.state,'',url);}
const adminUrl=canonicalAdminUrl();
if(adminUrl)window.history.replaceState(null,'',adminUrl);
const legalRoute=window.location.pathname.replace(/\/+$/,'');
setupSectionNavigation();
createRoot(document.getElementById('root')).render(isAdminPath(window.location.pathname)?<Admin/>:legalRoute==='/politica-de-privacidade'?<LegalPage type="privacy"/>:legalRoute==='/termos-de-uso'?<LegalPage type="terms"/>:<App/>);


























