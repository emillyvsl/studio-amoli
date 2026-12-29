export const methods=['Pix','Dinheiro','Cartão','Transferência','Outro'];
export function clientLabel(name){
  return String(name??'').replace(/\b(?:undefined|null)\b/gi,'').replace(/\s+/g,' ').trim() || 'Cliente não informada';
}

export function commissionRow(row,percent){
  const entries=row.entries??[];
  const reversed=new Map();
  for(const e of entries)if(e.kind==='reversal')reversed.set(e.reverses,(reversed.get(e.reverses)||0)+e.cents);
  const receipts=entries.filter(e=>e.kind!=='reversal').map(e=>({...e,remaining:Math.max(0,e.cents-(reversed.get(e.id)||0))}));
  const deposits=receipts.filter(e=>e.kind==='deposit');
  const sum=list=>list.reduce((n,e)=>n+e.remaining,0);
  const active=deposits.filter(e=>e.remaining>0);
  const system=active.filter(e=>e.recipient==='professional' && /^InfinitePay(?: · |$)/.test(e.method));
  const systemCents=sum(system);
  const unknown=!!row.paid&&!deposits.length;
  const depositCents=unknown?row.expectedDeposit:sum(active);
  const commission=Math.round(row.cents*Math.round(Number(percent)*100)/10000);
  return {...row,commission,unknown,depositCents,systemCents,
    systemMethods:[...new Set(system.map(e=>e.method))],
    refunded:deposits.length>0&&!active.length,
    outstanding:Math.max(0,commission-systemCents)};
}

export function commissionSummary(bookings,percent){
  const rows=bookings.map(row=>commissionRow(row,percent));
  const sum=key=>rows.reduce((n,row)=>n+row[key],0);
  return {rows,gross:sum('commission'),systemCents:sum('systemCents'),outstanding:sum('outstanding')};
}