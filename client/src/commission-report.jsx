import React,{useState,useEffect} from 'react';
import {Printer} from 'lucide-react';
import {api,money,today} from './api';
import {commissionSummary} from './commission.mjs';
import './commission-report.css';

const displayDate=value=>value.split('-').reverse().join('/');
const currency=cents=>money(cents/100);
const signalTitle='Valor do sinal (30%)';
const validNumber=value=>/^\d+(\.\d{1,2})?$/.test(value);

export default function CommissionReport({workspace}){
  const now=today();
  const [professionalId,setProfessional]=useState('');
  const [from,setFrom]=useState(now.slice(0,8)+'01');
  const [to,setTo]=useState(now);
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
  useEffect(()=>setAdvances('0'),[query]);
  const {rows,gross,outstanding}=commissionSummary(data?.rows||[],percent);
  const deduction=Math.round(Number(advances)*100);
  const net=outstanding-deduction;
  let message='';
  if(!professional)message='Escolha uma profissional para consultar os atendimentos.';
  else if(!periodValid)message='Confira as datas de início e fim do período.';
  else if(!data)message='Buscando atendimentos…';
  else if(data.error)message=data.error;
  else if(!rows.length)message='Nenhum atendimento concluído para essa profissional no período.';
  else if(!validNumber(percent)||Number(percent)>100)message='Informe uma comissão de 0 a 100%, com até duas casas decimais.';
  else if((advances&&!validNumber(advances))||net<0)message='Informe vales entre R$ 0,00 e '+currency(outstanding)+'.';
  return <section className="commission-report">
    <div className="commission-options">
      <h2>Comissões</h2>
      <p>Só descontamos o sinal confirmado pela InfinitePay na conta da profissional. Sem esse sinal, a comissão é integral.</p>
      <div className="commission-fields">
        <label>Profissional<select value={professionalId} onChange={e=>{setProfessional(e.target.value);setPercent('40');}}>
          <option value="">Selecione</option>
          {workspace.professionals.map(p=><option key={p.id} value={p.id}>{p.name}{p.active?'':' (inativa)'}</option>)}
        </select></label>
        <label>De<input type="date" value={from} onChange={e=>{setFrom(e.target.value);}}/></label>
        <label>Até<input type="date" value={to} onChange={e=>{setTo(e.target.value);}}/></label>
        <label>Comissão (%)<input type="number" min="0" max="100" step="0.01" value={percent} onChange={e=>setPercent(e.target.value)}/></label>
        <label>Vales descontados (R$)<input type="number" min="0" step="0.01" value={advances} onChange={e=>setAdvances(e.target.value)}/></label>
      </div>
      <div className="commission-actions">
        <button type="button" className="outline-button" disabled={!query||!data} onClick={()=>setRefresh(n=>n+1)}>Atualizar</button>
        <button type="button" className="gold-button" disabled={!!message} onClick={()=>window.print()}><Printer size={16}/> Imprimir ou salvar PDF</button>
      </div>
      <p>O desconto de vales se aplica apenas a este recibo. Imprimir não registra pagamento. Peça a assinatura após o repasse.</p>
      {message&&<p role="status">{message}</p>}
    </div>
    {!message&&<article className="commission-receipt">
      <div className="commission-heading">
        <img src="/images/logo-transparente.png" alt="Studio Amoli"/>
        <h2>Recibo de comissões</h2>
      </div>
      <div className="commission-meta">
        <span>Profissional: <strong>{professional.name}</strong></span>
        <span>Período: {displayDate(from)} a {displayDate(to)}</span>
        <span>Comissão: {Number(percent).toLocaleString('pt-BR')}%</span>
      </div>
      <div className="commission-table"><table>
        <thead><tr><th>Data</th><th>Cliente e serviços</th><th>Valor do serviço</th><th>Sinal da profissional</th><th>{signalTitle}</th><th>A pagar</th></tr></thead>
        <tbody>{rows.map(row=><tr key={row.id}>
          <td data-label="Data">{displayDate(row.date)}</td>
          <td className="commission-client">
            <strong>{row.client}</strong>
            <ul>{row.services.map((service,index)=><li key={index}>{service}</li>)}</ul>
          </td>
          <td data-label="Valor do serviço">{currency(row.cents)}</td>
          <td data-label="Sinal da profissional">{row.systemMethods.join(', ')||(row.refunded?'Estornado':row.depositCents?'Sem confirmação na conta':'Não recebido')}</td>
          <td data-label={signalTitle}>{currency(row.systemCents)}</td>
          <td data-label="A pagar"><strong>{currency(row.outstanding)}</strong></td>
        </tr>)}</tbody>
      </table></div>
      <footer>
        <h3>Resumo</h3>
        <dl>
          <div><dt>Comissões</dt><dd>{currency(gross)}</dd></div>
          {gross>outstanding&&<div><dt>Sinais descontados via InfinitePay</dt><dd>{currency(gross-outstanding)}</dd></div>}
          <div><dt>Vales descontados</dt><dd>{currency(deduction)}</dd></div>
          <div><dt>Total pago</dt><dd>{currency(net)}</dd></div>
        </dl>
        <p>Declaro que recebi o valor de <strong>{currency(net)}</strong> referente aos atendimentos aqui listados.</p>
        <div className="commission-signature">{professional.name}</div>
      </footer>
    </article>}
  </section>;
}
