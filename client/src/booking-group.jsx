import React from 'react';
import {dateLabel,money,time} from './api';
import {removalInfo,removalDiscounts} from '../../server/src/removal-pricing';

export function pricedAppointments(items){
  const discounts=removalDiscounts(items);
  return items.map((item,index)=>({
    ...item,discount:discounts[index]/100,
    expectedTotalPrice:(Math.round(item.expectedTotalPrice*100)-discounts[index])/100
  }));
}

export function appointment({maintenance,date,professionalId,serviceIds,serviceDurations},slot,services,professionals){
  if(!slot)return null;
  return {maintenance,date,professionalId:Number(professionalId),serviceIds,serviceDurations,
    ...removalInfo(services,maintenance),
    startMinute:slot.start,end:slot.end,expectedTotalPrice:slot.totalPrice,
    label:services.map(s=>s.name).join(', '),professional:professionals.find(p=>p.id===Number(professionalId))?.name};
}


export default function BookingGroup({items,setItems,current,onRemoveCurrent,onAdd,busy,extraServices}){
  function remove(index){
    if(index===items.length)onRemoveCurrent();
    else setItems(items.filter((_,n)=>n!==index));
  }
  const rows=pricedAppointments(current?[...items,current]:items);
  if(!rows.length)return null;
  const cents=rows.reduce((sum,i)=>sum+Math.round(i.expectedTotalPrice*100),0);
  return <section className="booking-group" aria-label="Resumo da reserva">
    <strong>{rows.length} {rows.length===1?'atendimento':'atendimentos'}</strong>
    {rows.map((i,index)=><div className="group-line" key={index}>
      <div><b>{i.label}</b><br/>{dateLabel(i.date)} · {time(i.startMinute)}–{time(i.end)} · {i.professional}</div>
      {i.discount>0&&<small>Remoção com nova aplicação no mesmo dia · desconto de {money(i.discount)}</small>}
      <div>{money(i.expectedTotalPrice)} <button type="button" className="back-button" disabled={busy} aria-label={`Remover ${i.label} às ${time(i.startMinute)}`} onClick={()=>remove(index)}>Remover</button></div>
    </div>)}
    <strong>Total {money(cents/100)} · Sinal de 30% {money(Math.round(cents*.3)/100)}</strong>
    {current&&onAdd&&<small>Você pode adicionar serviços de {current.professional}. Para outra profissional, faça uma reserva separada.</small>}
    {current&&onAdd&&rows.length<30&&<div className="group-actions">
      {!extraServices&&<button type="button" className="outline-button" disabled={busy} onClick={()=>onAdd(false)}>+ Outro horário para o mesmo serviço</button>}
      {extraServices?<select className="extra-service-select" aria-label="Adicionar outro serviço" value="" disabled={busy} onChange={e=>onAdd(Number(e.target.value))}>
        <option value="" disabled>+ Adicionar outro serviço</option>
        {extraServices.map(s=><option key={s.id} value={s.id}>{s.name} · {money(s.price)} · {s.duration} min</option>)}
      </select>:<button type="button" className="outline-button" disabled={busy} onClick={()=>onAdd(true)}>+ Adicionar outro serviço</button>}
    </div>}
  </section>;
}
