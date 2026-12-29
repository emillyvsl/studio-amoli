// Account credentials stay on the server. A professional's ID is stable across name changes.
export function accountFor(id,env=process.env){
  if(!Number.isSafeInteger(id)||id<1)return null;
  const handle=env['INFINITEPAY_HANDLE_'+id]?.trim().replace(/^\$/,'');
  const key=env['INFINITEPAY_API_KEY_'+id]?.trim();
  if(!handle||!key||/\s/.test(handle))return null;
  // Do not silently route multiple professionals to the same merchant.
  for(const name of Object.keys(env)){
    const other=/^INFINITEPAY_HANDLE_([1-9]\d*)$/.exec(name)?.[1];
    if(other&&Number(other)!==id&&env[name]?.trim().replace(/^\$/,'').toLowerCase()===handle.toLowerCase())return null;
    const otherKey=/^INFINITEPAY_API_KEY_([1-9]\d*)$/.exec(name)?.[1];
    if(otherKey&&Number(otherKey)!==id&&env[name]?.trim()===key)return null;
  }
  return {handle,key};
}

export function configuredIds(env=process.env){
  return Object.keys(env).filter(k=>/^INFINITEPAY_HANDLE_[1-9]\d*$/.test(k))
    .map(k=>Number(k.split('_').at(-1))).filter(id=>accountFor(id,env));
}

export function checkoutAccount(payment,env=process.env){
  const {sellerId,handle}=payment.checkoutRequest||{};
  // Only verify legacy orders against the original Studio credentials.
  if(sellerId===undefined){
    if(handle&&handle===env.INFINITEPAY_HANDLE&&env.INFINITEPAY_API_KEY)
      return {handle,key:env.INFINITEPAY_API_KEY,recipient:'studio'};
    return null;
  }
  const account=accountFor(sellerId,env);
  if(!account||account.handle!==handle||payment.booking.professionalId!==sellerId)return null;
  return {...account,recipient:'professional'};
}

export function paymentMethod(checked){
  if(checked.capture_method==='pix')return 'InfinitePay · Pix';
  if(checked.capture_method==='credit_card'){
    const count=Number(checked.installments);
    return 'InfinitePay · Crédito'+(Number.isInteger(count)&&count>1?' '+count+'x':'');
  }
  return 'InfinitePay';
}
