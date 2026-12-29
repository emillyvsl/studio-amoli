import React,{useState} from 'react';
import {methods} from './commission.mjs';
import {send} from './api';

export function PaymentLink({bookingId}){
  const [url,setUrl]=useState('');
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  async function generate(){
    setBusy(true);
    try{
      const data=await send('/admin/payments/checkout',{bookingId,retry:true});
      setUrl(data.url);setMessage('');
    }catch(error){setMessage(error.message);}
    finally{setBusy(false);}
  }
  return <div>
    {url?<><input readOnly value={url} aria-label="Link do sinal" onFocus={e=>e.target.select()}/>
      <button type="button" onClick={async()=>{
        try{await navigator.clipboard.writeText(url);setMessage('Link copiado.');}
        catch{setMessage('Selecione e copie o link acima.');}
      }}>Copiar link</button></>:<button type="button" disabled={busy} onClick={generate}>
        {busy?'Gerando…':'Gerar link do sinal'}
      </button>}
    {message&&<p role="status">{message}</p>}
  </div>;
}

export function DepositFields({value,onChange,remaining}){
  return <div className="commission-fields deposit-fields">
    <label>Quem recebeu o sinal?
      <select required value={value.depositRecipient||''} onChange={e=>onChange({...value,depositRecipient:e.target.value})}>
        <option value="">Selecione</option><option value="studio">Studio Amoli</option>
        <option value="professional">Profissional do atendimento</option>
      </select>
    </label>
    {remaining>0&&<label>Valor recebido (R$)
      <input type="number" step="0.01" min="0.01" max={remaining} placeholder={remaining.toFixed(2)}
        value={value.receivedAmount??''} onChange={e=>onChange({...value,receivedAmount:e.target.value})}/>
      <small>Em branco, registra o sinal restante integral.</small>
    </label>}
    <label>Forma de pagamento
      <select required value={value.depositMethod||''} onChange={e=>onChange({...value,depositMethod:e.target.value})}>
        <option value="">Selecione</option>{methods.map(method=><option key={method}>{method}</option>)}
      </select>
    </label>
  </div>;
}

export function ConfirmDeposit({booking,save}){
  const [open,setOpen]=useState(false);
  const [fields,setFields]=useState({});
  const [saving,setSaving]=useState(false);
  const pending=booking.status==='Aguardando pagamento';
  const remaining=booking.group_id?null:Math.round((booking.deposit-(booking.deposit_received||0))*100)/100;
  const amount=fields.receivedAmount?Math.round(Number(fields.receivedAmount)*100):undefined;
  if(!open)return <button type="button" onClick={()=>setOpen(true)}>Registrar sinal recebido{booking.group_id?' do grupo':''}</button>;
  return <div>
    <DepositFields value={fields} onChange={setFields} remaining={remaining}/>
    <button type="button" disabled={saving||!fields.depositMethod||!fields.depositRecipient||(amount!=null&&(!amount||amount<0||amount/100>remaining))} onClick={async()=>{
      setSaving(true);
      try{
        const receipt={...fields,depositAmountCents:amount,version:booking.deposit_version};
        const ok=await save('/bookings/'+booking.id+(pending?'/status':'/deposit'),
          pending?{...receipt,status:'Confirmado',depositReceived:true}:receipt,'PATCH');
        if(ok)setOpen(false);
      }finally{setSaving(false);}
    }}>Confirmar recebimento{booking.group_id?' do grupo':''}</button>
    <button type="button" disabled={saving} onClick={()=>setOpen(false)}>Voltar</button>
  </div>;
}
