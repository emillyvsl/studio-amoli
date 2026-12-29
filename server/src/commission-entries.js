import {randomUUID} from 'node:crypto';
import {commissionRow,clientLabel,methods} from './commission.mjs';

function check(valid,message,status=400){
  if(!valid)throw Object.assign(new Error(message),{status});
}
const cents=value=>Math.round(Number(value)*100);
const validAmount=value=>Number.isSafeInteger(value)&&value>0&&value<=2147483647;

export function confirmedDeposit(body,expected,actorId,alreadyReceived=0){
  const recipient=body.depositRecipient,method=body.depositMethod;
  check(['professional','studio'].includes(recipient)&&methods.includes(method),'Informe quem recebeu o sinal e a forma de pagamento.');
  const amount=body.depositAmountCents??(expected-alreadyReceived);
  check(validAmount(amount)&&amount+alreadyReceived<=expected,'Confira o valor recebido e o saldo do sinal.');
  return {paid:amount+alreadyReceived===expected,
    commissionEntries:{create:{kind:'deposit',recipient,method,cents:amount,actorId,operation:randomUUID()}}};
}

export function depositState(booking){
  const entries=booking.commissionEntries;
  const row=commissionRow({entries,paid:booking.paid,expectedDeposit:cents(booking.deposit),cents:cents(booking.totalPrice)},0);
  return {deposit_received:row.depositCents/100,deposit_version:entries.length,deposit_refunded:row.refunded};
}

export const reportSelect={
  id:true,bookingDate:true,clientName:true,serviceNames:true,totalPrice:true,paid:true,deposit:true,
  commissionEntries:{orderBy:{id:'asc'},select:{id:true,kind:true,cents:true,recipient:true,method:true,rateBps:true,reverses:true,createdAt:true}}
};

export function reportRow(b,percent){
  return commissionRow({
    id:b.id,date:b.bookingDate.toISOString().slice(0,10),client:clientLabel(b.clientName),
    services:b.serviceNames,cents:cents(b.totalPrice),paid:b.paid,expectedDeposit:cents(b.deposit),
    entries:b.commissionEntries,version:b.commissionEntries.length
  },percent);
}
