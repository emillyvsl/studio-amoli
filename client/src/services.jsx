
import ServiceListToolbar from './service-list-toolbar';
import {colorOptions,serviceColors} from './service-colors';
import ServiceHoursEditor from './service-hours-editor';
import React,{useState} from 'react';
import { ImagePlus,Pencil,Power,Trash2,ArrowLeft } from 'lucide-react';
import { money } from './api';
import {showError,confirmAction} from './alerts';
import { EditorHeader,StatusBadge } from './crud';
const durationLabel=value=>value<60?value+" min":`${Math.floor(value/60)}h${value%60?String(value%60).padStart(2,'0'):''}`;
const blank=()=>({details:{style:'',fill:null,colors:'',maintenance:null,conditions:'',durations:{}},name:'',category:'',description:'',image:'',duration:'',price:'',active:true,managerOnly:false,hours:{}});
function ServiceColorPicker({value,onChange}){
  const selected=new Set(serviceColors(value).map(({name})=>name.toLowerCase()));
  const [options]=useState(()=>{
    const choices=new Map(colorOptions.map(option=>[option.name.toLowerCase(),option]));
    for(const option of serviceColors(value)){
      const key=option.name.toLowerCase();
      if(!choices.has(key))choices.set(key,option);
    }
    return [...choices.values()];
  });
  function toggle(name,checked){
    const next=new Set(selected);
    if(checked)next.add(name.toLowerCase());
    else next.delete(name.toLowerCase());
    onChange(options.filter(item=>next.has(item.name.toLowerCase())).map(item=>item.name).join(', '));
  }
  return <fieldset className="service-color-picker">
    <legend>Cores disponíveis</legend>
    <div>{options.map(({name,color})=>
      <label key={name}>
        <input type="checkbox" checked={selected.has(name.toLowerCase())} onChange={e=>toggle(name,e.target.checked)}/>
        {color&&<span className="service-swatch" aria-hidden="true" style={{backgroundColor:color}}/>}
        {name}
      </label>
    )}</div>
  </fieldset>;
}

export default function Services({user,professionals=[],services,categories=[],salonHours={},save}) {
  const [form,setForm]=useState(null),[search,setSearch]=useState(''),[filter,setFilter]=useState(''),[category,setCategory]=useState(''),[sort,setSort]=useState('name'),[error,setError]=useState(''),[working,setWorking]=useState(false);
  const [hoursEditing,setHoursEditing]=useState(false);
  const [changes,setChanges]=useState({});
  const assigned=p=>changes[p.id]??(p.allServices||p.serviceIds.includes(form?.id));
  const edit=service=>{setChanges({});setForm(service?{...service,quoteOnly:service.price===null,price:String(service.price??''),duration:String(service.duration)}:blank());setError('');};
  const back=()=>{setForm(null);setError('');};
  const submit=async event=>{
    event.preventDefault();if(hoursEditing){showError('Aplique ou feche a exceção antes de salvar o serviço.');return;}setWorking(true);setError('');
    try{
      if(await save('/admin/services',{...form,professionalChanges:Object.entries(changes).map(([id,enabled])=>({id:Number(id),enabled})),duration:Number(form.duration),price:form.quoteOnly?null:Number(form.price)}))back();
    }catch(err){setError(err.message);showError(err.message);}finally{setWorking(false);}
  };
  const details=form?.details||blank().details;
  const changeDetails=patch=>setForm({...form,details:{...details,...patch}});
  function changeDuration(id,value){
    const durations={...details.durations};
    if(value==='')delete durations[id];
    else durations[id]=Number(value);
    changeDetails({durations});
  }
  const durationOptions=[...new Set([2,10,20,...Array.from({length:40},(_,i)=>(i+1)*15),...(form?.duration?[Number(form.duration)]:[])])].sort((a,b)=>a-b);
  if(form)return <section className="crud-editor"><button type="button" className="outline-button service-editor-back" disabled={working} onClick={back}><ArrowLeft size={16}/>Voltar à lista</button><form className="editor service-editor" onSubmit={submit}><EditorHeader showBack={false} title={form.id?'Editar serviço':'Novo serviço'} onBack={back} disabled={working}/><fieldset className="service-edit-fields service-fields-only" disabled={working}><div className="service-details-fields"><label>Nome do serviço<input required maxLength={120} value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label><label>Categoria<select aria-label="Categoria" required value={form.category} onChange={e=>setForm({...form,category:e.target.value})}><option value="">Selecione uma categoria</option>{categories.map(c=><option key={c.id} value={c.name}>{c.name}</option>)}</select><small>Cadastre as opções no menu Categorias.</small></label><label>Descrição<textarea rows={5} maxLength={1500} value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label><div className="form-grid"><label>Duração padrão<select required value={form.duration} onChange={e=>setForm({...form,duration:e.target.value})}><option value="">Selecione a duração</option>{durationOptions.map(value=><option key={value} value={value}>{durationLabel(value)}</option>)}</select></label><label>Preço (R$)<input type="number" disabled={form.quoteOnly} required={!form.quoteOnly} min="0" step="0.01" value={form.price} onChange={e=>setForm({...form,price:e.target.value})}/></label></div>
      <label className="check-label"><input type="checkbox" checked={!!form.quoteOnly} onChange={e=>setForm({...form,quoteOnly:e.target.checked})}/>Sob consulta pelo WhatsApp (sem agendamento online)</label><label className="check-label"><input type="checkbox" checked={form.active} onChange={e=>setForm({...form,active:e.target.checked})}/>Serviço ativo</label><label className="check-label"><input type="checkbox" checked={form.managerOnly===true} onChange={e=>setForm({...form,managerOnly:e.target.checked})}/>Disponível somente no gerenciador</label></div></fieldset>
    <fieldset className="service-team" disabled={working}>
      <legend>Detalhes do catálogo</legend>
      <div className="form-grid catalog-detail-fields">
        <label>Subcategoria<select value={details.style} onChange={e=>changeDetails({style:e.target.value})}>
          <option value="">Sem subcategoria</option><option>Natural</option><option>Marcante</option>
        </select></label>
        <label>Preenchimento<select value={details.fill??''} onChange={e=>changeDetails({fill:e.target.value===''?null:Number(e.target.value)})}>
          <option value="">Não se aplica</option>{[0,1,2,3,4].map(n=><option key={n} value={n}>{n}/4</option>)}
        </select></label>
        <label>Manutenção (R$)<input type="number" min="0.01" max="99999999" step="0.01" placeholder="Sem manutenção" value={details.maintenance??''} onChange={e=>changeDetails({maintenance:e.target.value===''?null:Number(e.target.value)})}/><small>Deixe em branco para desativar.</small></label>
      </div>
      <ServiceColorPicker value={details.colors} onChange={colors=>changeDetails({colors})}/>
      <label>Condições de manutenção ou remoção<textarea rows={2} maxLength={500} value={details.conditions} onChange={e=>changeDetails({conditions:e.target.value})}/></label>
    </fieldset>
    <fieldset className="service-team" disabled={working}>
      <legend>Quem realiza este serviço?</legend>
      <p>Marque uma ou mais profissionais. Apenas as ativas aparecem no agendamento.</p>
      {!professionals.length&&<p>Cadastre uma profissional na aba Equipe para vinculá-la ao serviço.</p>}
      {professionals.map(p=>{
        const restricted=p.user?.role==='ROOT'&&!['ROOT','ADMIN'].includes(user?.role);
        return <label className="check-label" key={p.id}>
          <input type="checkbox" checked={assigned(p)} disabled={restricted} onChange={e=>{
            const next={...changes};
            if(e.target.checked===(p.allServices||p.serviceIds.includes(form.id)))delete next[p.id];
            else next[p.id]=e.target.checked;
            setChanges(next);
          }}/>
          <span>{p.name}{!p.active?' (inativa)':''}{p.allServices&&assigned(p)?' · Todos os serviços':''}{restricted?' · Somente a conta root pode alterar':''}</span>
        </label>;
      })}
      <p>Duração por profissional em minutos. Em branco, vale a duração padrão.</p>
      <div className="form-grid">{professionals.filter(assigned).map(p=><label key={p.id}>{p.name}
        <input type="number" min="2" max="600" placeholder={String(form.duration)} value={details.durations[p.id]??''} onChange={e=>changeDuration(p.id,e.target.value)}/>
      </label>)}</div>
      {professionals.some(p=>p.allServices&&!assigned(p))&&<p role="status">
        {professionals.filter(p=>p.allServices&&!assigned(p)).map(p=>p.name).join(', ')} — ao salvar, a opção “Todos os serviços atuais e futuros” será desativada. Os demais serviços atuais serão mantidos. Novos serviços precisarão ser marcados manualmente.
      </p>}
      {form.active&&!professionals.some(p=>p.active&&assigned(p))&&<p role="status">Sem profissional ativa selecionada, este serviço ficará sem horários disponíveis.</p>}
    </fieldset>{error&&<p className="notice" role="alert">{error}</p>}<ServiceHoursEditor duration={Number(form.duration)} onEditingChange={setHoursEditing} disabled={working} value={form.hours} onChange={hours=>setForm({...form,hours})} salonHours={salonHours}/><div className="crud-form-actions"><button className="outline-button" type="button" disabled={working} onClick={back}>Cancelar</button><button className="gold-button" disabled={working||hoursEditing}>{working?'Salvando…':'Salvar serviço'}</button></div></form></section>;
  const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const categoryOptions=[...new Set([...categories.map(c=>c.name),...services.map(service=>service.category)].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
  const rows=services.filter(service=>normalize(service.name+' '+service.category).includes(normalize(search.trim()))&&(filter===''||service.active===(filter==='active'))&&(!category||service.category===category)).sort((a,b)=>sort==='price-asc'?Number(a.price)-Number(b.price):sort==='price-desc'?Number(b.price)-Number(a.price):sort==='duration'?a.duration-b.duration:a.name.localeCompare(b.name,'pt-BR'));
  return <section className="crud-list"><ServiceListToolbar count={services.length} resultCount={rows.length} onNew={()=>edit(null)} search={search} onSearch={setSearch} category={category} onCategory={setCategory} categories={categoryOptions} filter={filter} onFilter={setFilter} sort={sort} onSort={setSort} onClear={()=>{setSearch('');setCategory('');setFilter('');setSort('name');}}/><div className="crud-table-scroll"><table className="crud-table"><thead><tr><th>Serviço</th><th>Duração</th><th>Preço</th><th>Situação</th><th>Ações</th></tr></thead><tbody>{rows.map(s=><tr key={s.id}><td data-label="Serviço"><div className="crud-service-name">{s.image?<img src={s.image} alt=""/>:<span className="crud-image-placeholder"><ImagePlus size={22}/></span>}<div><strong>{s.name}</strong><small>{s.category||'Sem categoria'}</small>
      {s.details?.colors&&<small>Cores: <span className="service-swatches">
        {serviceColors(s.details.colors).map(({name,color},index)=>color
          ? <span key={index} className="service-swatch" style={{backgroundColor:color}} role="img" aria-label={name} title={name}/>
          : <span key={index}>{name}</span>)}
      </span></small>}
      {s.details?.style&&<small>{s.details.style}</small>}
      {s.details?.fill!=null&&<small>Preenchimento: {s.details.fill}/4</small>}
      </div></div></td><td data-label="Duração">{durationLabel(s.duration)}
      {professionals.filter(p=>p.allServices||p.serviceIds.includes(s.id)).map(p=><small key={p.id}>{p.name} · {durationLabel(s.details?.durations[p.id]??s.duration)}</small>)}</td><td data-label="Preço">{s.price===null?'Sob consulta':money(s.price)}{s.details?.maintenance&&<small>Manutenção: {money(s.details.maintenance)}</small>}</td><td data-label="Situação"><StatusBadge active={s.active}/></td><td data-label="Ações"><div className="crud-row-actions"><button aria-label={`Editar ${s.name}`} onClick={()=>edit(s)}><Pencil size={15}/>Editar</button><button aria-label={`${s.active?'Desativar':'Ativar'} ${s.name}`} onClick={()=>save(`/admin/services/${s.id}/active`,{active:!s.active},'PATCH')}><Power size={15}/>{s.active?'Desativar':'Ativar'}</button><button type="button" aria-label={`Excluir ${s.name}`} onClick={async()=>{if(await confirmAction('Excluir serviço?',`Excluir “${s.name}”? Serviços com agendamentos no histórico devem ser desativados.`,'Excluir'))await save(`/admin/services/${s.id}`,{},'DELETE');}}><Trash2 size={15}/>Excluir</button></div></td></tr>)}</tbody></table></div>{!rows.length&&<p className="crud-empty">Nenhum serviço encontrado.</p>}</section>;
}



