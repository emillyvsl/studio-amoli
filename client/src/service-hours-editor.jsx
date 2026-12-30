import React,{useEffect,useState} from 'react';
import {Plus,Pencil,Trash2} from 'lucide-react';
import {time,minute,money} from './api';
import {weekdays,modernRule,exceptionGroups,removeException,nextExtraSlot,slotsFromException,periodRules,savePeriod,effectiveHours,conflictingPeriod} from './service-exceptions';
import {includesWeekday,combineRules} from '../../server/src/service-periods';

const formatDate=date=>date.split('-').reverse().join('/');
function exceptionLabel(group){
  const days=group.days.map(day=>weekdays[day]).join(' e ');
  if(!group.start)return days+' · Toda semana';
  if(group.start===group.end)return formatDate(group.start)+' · '+days;
  return formatDate(group.start)+' a '+formatDate(group.end)+' · '+days;
}

export default function ServiceHoursEditor({value,onChange,salonHours={},duration=0,disabled=false,onEditingChange}){
  const [draft,setDraft]=useState(null),[error,setError]=useState('');
  const groups=exceptionGroups(value),editing=!!draft;
  useEffect(()=>{onEditingChange?.(editing);return()=>onEditingChange?.(false);},[editing,onEditingChange]);
  function start(group){
    setError('');
    const days=group?.days||[];
    setDraft({
      scope:!group?.start?'weekly':group.start===group.end?'single':'period',
      start:group?.start||'',end:group?.end||'',type:group?.type||'',days,
      from:time(group?.open??600),to:time(group?.close??960),fee:group?.fee?String(group.fee):'',
      slots:group?.type==='extra'?Object.fromEntries(days.map(day=>[day,slotsFromException(group,duration)])):{},
      original:group
    });
  }
  const period=draft&&draft.scope!=='weekly'?{start:draft.start,end:draft.scope==='single'?draft.start:draft.end}:null;
  const validPeriod=!period||!!(period.start&&period.end&&period.start<=period.end);
  function changeDates(patch){
    const next={...draft,...patch,slots:{}};
    if(next.scope==='single')next.days=next.start?[new Date(next.start+'T00:00:00Z').getUTCDay()]:[];
    else if(patch.scope)next.days=[];
    else next.days=next.days.filter(day=>includesWeekday(next.start,next.end,day));
    setDraft(next);setError('');
  }
  function baseHours(){
    if(!validPeriod){setError('Informe uma data ou período válido.');return;}
    if(!draft.days.length){setError('Selecione pelo menos um dia.');return;}
    const hours=draft.original?removeException(value||{},draft.original):{...value};
    if(period&&draft.days.some(day=>conflictingPeriod(hours,period,day))){
      setError('Já existe uma exceção em parte desse período. Edite a existente ou escolha outras datas.');return;
    }
    return hours;
  }
  function changeType(type){
    setError('');setDraft({...draft,type});
  }
  function addSlot(){
    const base=baseHours();
    if(!base)return;
    if(!duration){setError('Escolha a duração do serviço antes de adicionar horários.');return;}
    const hours=effectiveHours(base,period);
    const slots={...draft.slots};
    for(const day of draft.days){
      if(hours[day]===null){setError(`O serviço está fechado em ${weekdays[day]}. Defina um horário próprio primeiro.`);return;}
      const next=nextExtraSlot(hours,salonHours,day,duration,slots[day]||[]);
      if(!next){setError(`Não é possível adicionar outro horário em ${weekdays[day]}. Confira o expediente e o limite de meia-noite.`);return;}
      slots[day]=[...(slots[day]||[]),next];
    }
    setDraft({...draft,slots});setError('');
  }
  function apply(){
    if(!draft.type){setError('Selecione o que deseja mudar.');return;}
    const base=baseHours();
    if(!base)return;
    const open=minute(draft.from),close=minute(draft.to),charge=draft.fee===''?0:Number(draft.fee);
    if(draft.type==='custom'&&(!draft.from||!draft.to||open>=close)){setError('Informe uma faixa de horário válida.');return;}
    if(draft.type==='extra'&&(!Number.isFinite(charge)||charge<0||charge>99999||Math.abs(charge*100-Math.round(charge*100))>0.000001)){setError('Informe uma taxa válida ou deixe o campo vazio.');return;}
    const next=period?{...periodRules(base,period)}:base;
    for(const day of draft.days){
      if(draft.type==='closed'){next[day]=null;continue;}
      const rule=modernRule(next[day])||{};
      if(draft.type==='custom'){rule.open=open;rule.close=close;}
      else {
        if(!draft.slots[day]?.length){setError(`Adicione pelo menos um horário em ${weekdays[day]}.`);return;}
        for(const slot of draft.slots[day]){
          if(slot.close-slot.open!==duration){setError('A duração do serviço mudou. Remova os horários e adicione novamente.');return;}
          if((rule.extras||[]).some(extra=>extra.open<slot.close&&extra.close>slot.open)){setError(`Já existe um horário extra nesse intervalo em ${weekdays[day]}.`);return;}
          rule.extras=[...(rule.extras||[]),{...slot,fee:charge,starts:[slot.open]}];
        }
      }
      const combined=period?combineRules(base[day],rule):rule;
      const normal=combined?.open!==undefined?combined:salonHours[day];
      if(rule.extras?.length&&(!normal||rule.extras.some(extra=>extra.open<normal.close&&extra.close>normal.open))){setError(`Em ${weekdays[day]}, a faixa extra precisa ficar fora do horário normal${normal?` (${time(normal.open)} às ${time(normal.close)})`:'. Defina primeiro um horário próprio'}.`);return;}
      if((rule.extras?.length||0)>96){setError('Use até 96 horários extras por dia.');return;}
      next[day]=rule;
    }
    onChange(period?savePeriod(base,period,next):next);setDraft(null);setError('');
  }
  return <fieldset className="service-hours-editor" disabled={disabled}><legend>Disponibilidade do serviço</legend>
    <p>Segue os dias e horários do studio. Adicione uma exceção para personalizar a agenda deste serviço.</p>
    {!groups.length&&<p className="service-exceptions-empty">Nenhuma exceção cadastrada.</p>}
    <div className="service-exceptions-list">{groups.map(group=><article className="service-exception" key={group.key}><div><strong>{exceptionLabel(group)}</strong><p>{group.type==='closed'?'Serviço indisponível':`${group.type==='extra'?'Horário extra':'Horário próprio'} das ${time(group.open)} às ${time(group.close)}`}{group.type==='extra'?group.fee>0?` · + ${money(group.fee)}`:' · Sem taxa adicional':''}</p></div><div className="crud-row-actions"><button type="button" aria-label={group.type==='extra'?`Editar horário extra ${time(group.open)} de ${exceptionLabel(group)}`:`Editar exceção ${exceptionLabel(group)}`} onClick={()=>start(group)}><Pencil size={15}/>Editar</button><button type="button" aria-label={group.type==='extra'?`Remover horário extra ${time(group.open)} de ${exceptionLabel(group)}`:`Remover exceção ${exceptionLabel(group)}`} onClick={()=>onChange(removeException(value,group,salonHours))}><Trash2 size={15}/>Remover</button></div></article>)}</div>
    {!draft?<button type="button" className="outline-button" onClick={()=>start(null)}><Plus size={17}/>Adicionar exceção</button>:<div className="service-exception-form">
      <h3>{draft.original?'Editar exceção':'Nova exceção'}</h3>
      <label>Quando aplicar?
        <select value={draft.scope} onChange={e=>changeDates({scope:e.target.value,start:'',end:''})}>
          <option value="weekly">Toda semana</option>
          <option value="single">Somente um dia</option>
          <option value="period">Período específico</option>
        </select>
      </label>
      {period&&<div className="form-grid">
        <label>{draft.scope==='single'?'Data':'Data inicial'}<input type="date" value={draft.start} onChange={e=>changeDates({start:e.target.value})}/></label>
        {draft.scope==='period'&&<label>Data final<input type="date" min={draft.start} value={draft.end} onChange={e=>changeDates({end:e.target.value})}/></label>}
      </div>}
      {draft.scope==='period'&&<small>Escolha os dias da semana entre as duas datas, incluindo a data final. Para um mês inteiro, informe o primeiro e o último dia do mês.</small>}
      {draft.scope==='single'&&draft.start&&<small>Somente em {formatDate(draft.start)} · {weekdays[draft.days[0]]}</small>}
      {draft.scope!=='single'&&<fieldset className="exception-weekdays"><legend>Dias da semana</legend>{weekdays.map((day,index)=><label className="check-label" key={day}><input type="checkbox" disabled={!!period&&(!validPeriod||!includesWeekday(period.start,period.end,index))} checked={draft.days.includes(index)} onChange={e=>setDraft({...draft,days:e.target.checked?[...draft.days,index].sort():draft.days.filter(value=>value!==index)})}/>{day}</label>)}</fieldset>}
      <label>O que deseja mudar?<select aria-label="Tipo de exceção" value={draft.type} onChange={e=>changeType(e.target.value)}><option value="" disabled>Selecione uma opção</option><option value="closed">Não oferecer neste dia</option><option value="custom">Definir horário próprio</option><option value="extra">Liberar horário extra</option></select></label>
      {draft.type==='custom'&&<div className="form-grid"><label>Das<input aria-label="Início da exceção" type="time" value={draft.from} onChange={e=>setDraft({...draft,from:e.target.value})}/></label><label>Até<input aria-label="Fim da exceção" type="time" value={draft.to} onChange={e=>setDraft({...draft,to:e.target.value})}/></label></div>}
      {draft.type==='extra'&&<><p className="extra-duration">Duração do serviço: <strong>{duration?`${Math.floor(duration/60)}h${duration%60?String(duration%60).padStart(2,'0'):''}`:'selecione a duração acima'}</strong></p>
        <button type="button" className="outline-button" onClick={addSlot}><Plus size={17}/>Adicionar horário</button>
        <div className="extra-added-slots">{draft.days.map(day=><div key={day}><strong>{weekdays[day]}</strong>{!(draft.slots[day]?.length)&&<small>Nenhum horário adicionado.</small>}{(draft.slots[day]||[]).map((slot,index)=><div className="extra-added-slot" key={slot.open}><span>{time(slot.open)} às {time(slot.close)}</span><button type="button" className="icon-button" aria-label={`Remover horário ${time(slot.open)} de ${weekdays[day]}`} onClick={()=>setDraft({...draft,slots:{...draft.slots,[day]:draft.slots[day].filter((_,i)=>i!==index)}})}><Trash2 size={16}/></button></div>)}</div>)}</div>
        <label>Taxa do horário extra (opcional)<input aria-label="Taxa do horário extra" type="number" min="0" max="99999" step="0.01" value={draft.fee} placeholder="Sem taxa adicional" onChange={e=>setDraft({...draft,fee:e.target.value})}/></label><small>Somente os horários de início adicionados serão liberados. A taxa é opcional. Folgas, almoço e bloqueios continuam valendo.</small></>}
      {error&&<p className="notice" role="alert">{error}</p>}
      <div className="crud-row-actions"><button type="button" onClick={()=>{setDraft(null);setError('');}}>Voltar</button><button type="button" className="gold-button" onClick={apply}>Aplicar exceção</button></div><small>Depois, salve o serviço para concluir.</small>
    </div>}
  </fieldset>;
}
