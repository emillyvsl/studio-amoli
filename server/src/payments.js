import {paymentUrls} from './config.js';
import { prisma } from './db.js';
import { bookingGroup, groupTotals, locked, fail, bookingContext, availablePlan, dateString } from './salon.js';
import {queueGoogleCalendar} from './google-calendar.js';
import { queueConfirmation,scheduleNotificationDispatch } from './notifications.js';
import {accountFor,checkoutAccount,configuredIds,paymentMethod} from './infinitepay-accounts.js';
export const paymentsConfigured = () => configuredIds().length>0;
export const webhookEnabled = () => (process.env.INFINITEPAY_WEBHOOK_PUBLIC ?? process.env.INFINITEPAY_WEBHOOK_ENABLED) === 'true';
export async function reconcileInterruptedCheckouts() {
  return prisma.payment.updateMany({
    where:{status:'Criando',createdAt:{lt:new Date(Date.now()-60000)}},
    data:{status:'Inconclusiva',reason:'A criação foi interrompida sem confirmação do provedor. Conferir a cobrança na InfinitePay antes de repetir.'}
  });
}
function providerFailure(message,uncertain=false) { const error=new Error(message);error.status=502;error.uncertain=uncertain;throw error; }
async function provider(path, body,account) {
  if (!account) fail('Confira a conta InfinitePay original desta cobrança.',409);
  let response;
  try { response = await fetch(`https://api.checkout.infinitepay.io/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Api-Key': account.key }, body: JSON.stringify({ ...body,handle:account.handle }), signal: AbortSignal.timeout(15000) }); }
  catch { providerFailure('Não foi possível obter uma resposta da InfinitePay. Confira o estado da cobrança antes de tentar novamente.',path==='links'); }
  if (!response.ok) providerFailure('A InfinitePay não aceitou a operação. Confira a configuração do checkout.',path==='links'&&response.status>=500);
  try { return await response.json(); } catch { providerFailure('A InfinitePay retornou uma resposta inconclusiva.',path==='links'); }
}
export async function checkout(bookingId, user, retry = false) {
  if (!Number.isInteger(bookingId)) fail('Reserva inválida.');
  if (!paymentsConfigured()) fail('Pagamento online ainda não configurado.',503);
  await reconcileInterruptedCheckouts();
  // Claim creation under the same lock as reservations: only one request can contact the provider.
  const payment = await locked(async tx => {
    const booking = await tx.booking.findUnique({ where: { id: bookingId } });
    const staff=['ROOT','ADMIN','MANAGER'].includes(user.role);
    if (!booking || (staff?booking.customerId!==null:booking.customerId!==user.id)) fail('Reserva não encontrada.',404);
    const account=accountFor(booking.professionalId);
    if(!account)fail('InfinitePay não configurada para esta profissional.',409);
    if(booking.isTest)fail('Agendamentos de teste não permitem cobranças.',409);
    if (booking.status !== 'Aguardando pagamento' || !booking.expiresAt || booking.expiresAt <= new Date()) fail('A reserva não está mais aguardando pagamento.',409);
    const rows=await bookingGroup(tx,booking);
    if(rows.some(b=>b.professionalId!==booking.professionalId||b.isTest))fail('Separe os pagamentos por profissional.',409);
    bookingId=rows[0].id;
    if(rows.some(b=>b.status!=='Aguardando pagamento'||b.paid))fail('Consulte a reserva principal para pagar.',409);
    const amount = Math.round(groupTotals(rows).deposit * 100);
    if (amount < 100) fail('O sinal mínimo para pagamento online é R$ 1,00.');
    const existing = await tx.payment.findFirst({ where: { bookingId }, orderBy: { createdAt:'desc' } });
    if(existing&&(existing.checkoutRequest?.sellerId!==booking.professionalId||existing.checkoutRequest?.handle!==account.handle||existing.amount!==amount))
      fail('A conta ou o valor da cobrança mudou. Confira o pedido original antes de prosseguir.',409);
    if(existing?.checkoutUrl && existing.status==='Pendente')return existing;
    if(existing?.status==='Criando')fail('A cobrança ainda está sendo processada. Aguarde alguns instantes antes de tentar recuperar o link.',409);
    if(existing && ['Inconclusiva','Pendente'].includes(existing.status)&&!retry)fail('A cobrança teve resposta inconclusiva. Use Tentar abrir pagamento novamente para recuperar o mesmo pedido.',409);
    if(existing && ['Aprovado','Em análise'].includes(existing.status))fail('Essa cobrança já foi processada. Consulte a situação da reserva.',409);
    const record=existing||await tx.payment.create({data:{bookingId,amount,status:'Criando'}});
    const urls=paymentUrls();
    if(webhookEnabled()&&!urls.webhook)fail('Configure a URL pública do webhook.');
    if(booking.customerId===null){
      if(!webhookEnabled())fail('Ative o webhook da InfinitePay para cobranças do gerenciador.');
      const redirect=new URL(urls.redirect);
      redirect.searchParams.set('reservaManual',record.id);
      urls.redirect=redirect.toString();
    }
    const payload=record.checkoutRequest||{sellerId:booking.professionalId,handle:account.handle,order_nsu:record.id,items:[{quantity:1,price:record.amount,description:'Sinal de 30% — Agendamento Studio Amoli'}],redirect_url:urls.redirect,options:{single_payment:true,valid_until:booking.expiresAt.toISOString(),payment_methods_enabled:['credit_card','pix']},...(webhookEnabled()?{webhook:{url:urls.webhook,events:['paid','refunded','canceled']}}:{})};
    return tx.payment.update({where:{id:record.id},data:{status:'Criando',reason:null,createdAt:new Date(),checkoutRequest:payload}});
  });
  if (payment.checkoutUrl) return { url: payment.checkoutUrl };
  const {sellerId,...payload}=payment.checkoutRequest;
  try {
  const data = await provider('links',payload,accountFor(sellerId));
  const url = data.url || data.link;
  let parsed; try { parsed = new URL(url); } catch { providerFailure('O provedor não retornou um link válido. Solicite análise da cobrança.',true); }
  if (parsed.protocol !== 'https:' || !['infinitepay.io','infinitepay.com.br'].some(domain=>parsed.hostname===domain||parsed.hostname.endsWith(`.${domain}`))) providerFailure('Link de pagamento inválido. Solicite análise da cobrança.',true);
  await prisma.payment.updateMany({ where: { id: payment.id,status:'Criando' }, data: { checkoutUrl: url,status:'Pendente' } });
  return { url };
  } catch(error) {
    await prisma.payment.updateMany({where:{id:payment.id,status:'Criando'},data:{status:error.uncertain===false?'Falhou':'Inconclusiva',reason:error.uncertain===false?'Criação recusada pelo provedor.':'O provedor pode ter aceitado a solicitação. Conferir antes de repetir.'}});
    throw error;
  }
}
export async function verifyPayment(input, user = null) {
  const order = input.order_nsu, transaction = input.transaction_nsu, slug = input.slug || input.invoice_slug;
  if ([order,transaction,slug].some(v => typeof v !== 'string' || v.length < 1 || v.length > 200)) fail('Identificadores do pagamento inválidos.');
  const payment = await prisma.payment.findUnique({ where: { id: order }, include: { booking: true } });
  if (!payment || (user && !['ROOT','ADMIN'].includes(user.role) && payment.booking.customerId !== user.id)) fail('Cobrança não encontrada.',404);
  const account=checkoutAccount(payment);
  const checked = await provider('payment_check', { order_nsu: order, transaction_nsu: transaction, slug },account);
  if (checked.success !== true || checked.paid !== true) return { confirmed: false, status: 'Pagamento ainda não aprovado.' };
  const result=await locked(async tx => {
    const current = await tx.payment.findUnique({ where: { id: order }, include: { booking: true } });
    if (current.transactionId === transaction && current.status !== 'Pendente') return { confirmed: current.status === 'Aprovado', status: current.status, reason: current.reason,protocol:current.booking.protocol };
    const duplicate = await tx.payment.findUnique({ where: { transactionId: transaction } });
    if (duplicate) fail('Essa transação já foi utilizada.',409);
    const rows=await bookingGroup(tx,current.booking);
    if(account.recipient==='professional'&&rows.some(b=>b.professionalId!==payment.checkoutRequest.sellerId))fail('A profissional desta cobrança mudou.',409);
    let reason = rows.reduce((sum,b)=>sum+Math.round(Number(b.deposit)*100),0)===current.amount?'':'Sinais divergentes do valor cobrado.';
    for(const booking of rows) {
      if (current.transactionId && current.transactionId !== transaction) fail('A cobrança já possui outra transação. Solicite análise ao studio.',409);
      if (checked.amount !== current.amount || !Number.isFinite(checked.paid_amount) || checked.paid_amount < current.amount) reason = 'Valor divergente.';
      else if (booking.status !== 'Aguardando pagamento' || !booking.expiresAt || booking.expiresAt <= new Date()) reason = 'Reserva vencida, cancelada ou alterada.';
      else {
        try {
          const ctx = await bookingContext(tx,dateString(booking.bookingDate),booking.professionalId,booking.serviceIds,null,booking.customerId==null,booking.serviceDurations||{});
          const plan = availablePlan(ctx,dateString(booking.bookingDate),booking.startMinute,booking.id);
          if (!plan || plan.end !== booking.endMinute || plan.segments.length !== booking.segments.length || plan.segments.some((s,i) => s.start !== booking.segments[i].start || s.end !== booking.segments[i].end)) reason = 'Expediente ou disponibilidade alterados.';
        } catch { reason = 'Profissional ou serviços indisponíveis.'; }
      }
      if(reason)break;
    }
    await tx.payment.update({ where: { id: order }, data: { transactionId: transaction, status: reason ? 'Em análise' : 'Aprovado', reason: reason || null } });
    if (!reason) for(const booking of rows) {
      const confirmed = await tx.booking.update({ where: { id: booking.id }, data: { status: 'Confirmado', paid: true, expiresAt: null,
        commissionEntries:{create:{kind:'deposit',recipient:account.recipient,method:paymentMethod(checked),cents:Math.round(Number(booking.deposit)*100),operation:'checkout:'+current.id+':'+booking.id}}
      } });
      await queueConfirmation(tx,confirmed);
      await queueGoogleCalendar(tx,confirmed);
    }
    return { confirmed: !reason, status: reason ? 'Em análise' : 'Confirmado', reason,protocol:reason?null:(await tx.booking.findUnique({where:{id:rows[0].id},select:{protocol:true}})).protocol };
  });
  if(result.confirmed)scheduleNotificationDispatch();
  return result;
}



