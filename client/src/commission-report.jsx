import React,{useState,useEffect} from 'react';
import {Printer} from 'lucide-react';
import {api,money,today} from './api';
import {commissionSummary} from './commission.mjs';
import './commission-report.css';

const displayDate=value=>value.split('-').reverse().join('/');
const currency=cents=>money(cents/100);
const depositLabels={system:'Sistema',manual:'Manual',unconfirmed:'Sem confirmação'};
const validNumber=value=>/^\d+(\.\d{1,2})?$/.test(value);

export default function CommissionReport({workspace}){
  const now=today();
  const [professionalId,setProfessional]=useState('');
  const [from,setFrom]=useState(now.slice(0,8)+'01');
  const [to,setTo]=useState(now);
  const [paymentDate,setPaymentDate]=useState(now);
  const [payer,setPayer]=useState(workspace.salon.name||'Studio Amoli');
  const [percent,setPercent]=useState('40');
  const [advances,setAdvances]=useState('0');
  const [result,setResult]=useState(null);
  const [refresh,setRefresh]=useState(0);
  const professional=workspace.professionals.find(p=>String(p.id)===professionalId);
  const periodValid=from&&to&&from<=to;
  const query=professional&&periodValid?new URLSearchParams({professionalId,from,to}).toString():'';
  useEffect(()=>{
    setResult(null);
    if(!query)return;
    const controller=new AbortController();
    api('/admin/reports/commissions?'+query,{signal:controller.signal})
      .then(rows=>{if(!controller.signal.aborted)setResult({query,rows});})
      .catch(error=>{if(!controller.signal.aborted)setResult({query,error:error.message});});
    return ()=>controller.abort();
  },[query,refresh]);
  const data=result?.query===query?result:null;
  const {rows,gross,deduction,net}=commissionSummary(data?.rows||[],percent,advances);
  const rate=Number(percent).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:2})+'%';
  let message='';
  if(!professional)message='Escolha uma profissional para consultar os atendimentos.';
  else if(!periodValid)message='Confira as datas de início e fim do período.';
  else if(!data)message='Buscando atendimentos…';
  else if(data.error)message=data.error;
  else if(!rows.length)message='Nenhum atendimento concluído para essa profissional no período.';
  else if(!validNumber(percent)||Number(percent)>100)message='Informe uma comissão de 0 a 100%, com até duas casas decimais.';
  else if(!validNumber(advances)||net<0)message='Informe o valor dos vales entre zero e '+currency(gross)+'.';
  else if(!payer.trim()||!paymentDate)message='Preencha o pagador e a data do pagamento.';
  function resetPeriod(){setAdvances('0');}
  return <section className="commission-report">
    <div className="commission-options">
      <h2>Comissões</h2>
      <p>O cálculo usa o valor total de cada atendimento concluído, incluindo taxas de horário. Testes ficam de fora.</p>
      <div className="commission-fields">
        <label>Profissional<select value={professionalId} onChange={e=>{setProfessional(e.target.value);resetPeriod();setPercent('40');}}>
          <option value="">Selecione</option>
          {workspace.professionals.map(p=><option key={p.id} value={p.id}>{p.name}{p.active?'':' (inativa)'}</option>)}
        </select></label>
        <label>De<input type="date" value={from} onChange={e=>{setFrom(e.target.value);resetPeriod();}}/></label>
        <label>Até<input type="date" value={to} onChange={e=>{setTo(e.target.value);resetPeriod();}}/></label>
        <label>Comissão (%)<input type="number" min="0" max="100" step="0.01" value={percent} onChange={e=>setPercent(e.target.value)}/></label>
        <label>Pagador<input maxLength={100} value={payer} onChange={e=>setPayer(e.target.value)}/></label>
        <label>Data do pagamento<input type="date" value={paymentDate} onChange={e=>setPaymentDate(e.target.value)}/></label>
        <label>Vales descontados (R$)<input type="number" step="0.01" min="0" value={advances} onChange={e=>setAdvances(e.target.value)}/></label>
      </div>
      <div className="commission-actions">
        <button type="button" className="outline-button" disabled={!query||!data} onClick={()=>setRefresh(n=>n+1)}>Atualizar</button>
        <button type="button" className="gold-button" disabled={!!message} onClick={()=>window.print()}><Printer size={16}/> Imprimir ou salvar PDF</button>
      </div>
      <p>Os ajustes valem apenas para este recibo. A emissão não registra nem realiza o pagamento.</p>
      {message&&<p role="status">{message}</p>}
    </div>
    {!message&&<article className="commission-receipt">
      <h2>Pagamento de comissões</h2>
      <div className="commission-meta">
        <span>Profissional: <strong>{professional.name}</strong></span>
        <span>Data do pagamento: {displayDate(paymentDate)}</span>
        <span>Pagador: {payer.trim()}</span>
        <span>Período: {displayDate(from)} a {displayDate(to)}</span>
      </div>
      <h3>Comissões</h3>
      <table>
        <thead><tr><th>Data</th><th>Cliente e serviços</th><th>Sinal</th><th>Valor</th><th>Comissão</th><th>Total pago</th></tr></thead>
        <tbody>{rows.map(row=><tr key={row.id}>
          <td data-label="Data">{displayDate(row.date)}</td>
          <td><strong>{row.client}</strong><br/>{row.services.join(', ')}</td>
          <td data-label="Sinal">{depositLabels[row.depositSource]||depositLabels.unconfirmed}</td>
          <td data-label="Valor">{currency(row.cents)}</td>
          <td data-label="Comissão">{rate}</td>
          <td data-label="Total pago">{currency(row.commission)}</td>
        </tr>)}</tbody>
      </table>
      <footer>
        <h3>Resumo</h3>
        <dl>
          <div><dt>Comissões</dt><dd>{currency(gross)}</dd></div>
          <div><dt>Vales descontados</dt><dd>{currency(deduction)}</dd></div>
          <div><dt>Total pago</dt><dd>{currency(net)}</dd></div>
        </dl>
        <p>Declaro que recebi o valor de <strong>{currency(net)}</strong> referente aos atendimentos aqui listados.</p>
        <div className="commission-signature">{professional.name}</div>
      </footer>
    </article>}
  </section>;
}
