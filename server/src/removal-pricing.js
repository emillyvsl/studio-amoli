export const removalName='Remoção da extensão';
export const removalWithApplication=25;
export const removalPolicy='Se você não se adaptar à extensão, não gostar do resultado ou tiver alergia, a remoção é gratuita em até 3 dias após a aplicação.';

// Use saved service data on the server, never prices or flags sent by the customer.
export function removalInfo(services,maintenance){
  const lashes=services.filter(s=>s.category==='Cílios');
  const removal=lashes.find(s=>s.name===removalName);
  return {
    removalPrice:removal?Number(removal.price):null,
    application:!maintenance&&lashes.some(s=>s.name!==removalName&&s.name!=='Lash Lifting')
  };
}

export function removalDiscounts(items){
  const dates=new Map();
  for(const item of items){
    if(item.application)dates.set(item.date,(dates.get(item.date)||0)+1);
  }
  return items.map(item=>{
    if(item.removalPrice==null||!dates.get(item.date))return 0;
    dates.set(item.date,dates.get(item.date)-1);
    return Math.max(0,Math.round((item.removalPrice-removalWithApplication)*100));
  });
}
