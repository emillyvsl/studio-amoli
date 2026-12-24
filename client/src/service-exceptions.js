export const weekdays=['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
import {modernRule,combineRules,overlapsDay} from '../../server/src/service-periods.js';
export {modernRule};

export function periodRules(hours,period){
  return hours?.periods?.find(p=>p.start===period.start&&p.end===period.end)?.rules||{};
}

export function savePeriod(hours,{start,end},rules){
  const result={...hours};
  const periods=(hours?.periods||[]).filter(p=>p.start!==start||p.end!==end);
  if(Object.keys(rules).length)periods.push({start,end,rules});
  if(periods.length)result.periods=periods;
  else delete result.periods;
  return result;
}

export function effectiveHours(hours,period){
  if(!period)return hours;
  const rules=periodRules(hours,period);
  return Object.fromEntries(weekdays.map((_,day)=>[day,combineRules(hours?.[day],rules[day])]));
}

export function conflictingPeriod(hours,period,day){
  return hours?.periods?.some(p=>(p.start!==period.start||p.end!==period.end)&&
    Object.hasOwn(p.rules,day)&&overlapsDay(p,period,day));
}
export function exceptionGroups(hours={}){
  const groups=new Map();
  for(const [day,raw] of Object.entries(hours||{})){
    if(day==='periods')continue;
    const rule=modernRule(raw);
    const parts=rule===null?[{type:'closed'}]:[
      ...(rule.open!==undefined?[{type:'custom',open:rule.open,close:rule.close}]:[]),
      ...(rule.extras||[]).map(extra=>({type:'extra',...extra}))
    ];
    for(const part of parts){const key=JSON.stringify(part);if(!groups.has(key))groups.set(key,{...part,key,days:[]});groups.get(key).days.push(Number(day));}
  }
  const dated=(hours?.periods||[]).flatMap(({start,end,rules})=>
    exceptionGroups(rules).map(group=>({...group,start,end,key:start+end+group.key})));
  return [...groups.values(),...dated];
}
export function removeException(hours,group,salonHours){
  if(group.start){
    const {start,end,...weeklyGroup}=group;
    const rules=removeException(periodRules(hours,group),weeklyGroup,salonHours);
    return savePeriod(hours,{start,end},rules);
  }
  const result={...hours};
  for(const day of group.days){
    const rule=modernRule(result[day]);
    if(group.type==='closed'){delete result[day];continue;}
    if(!rule)continue;
    if(group.type==='custom'){
      delete rule.open;delete rule.close;
      if(salonHours){
        const normal=salonHours[day];
        rule.extras=(rule.extras||[]).flatMap(extra=>normal?[
          ...(extra.open<normal.open?[{...extra,close:Math.min(extra.close,normal.open)}]:[]),
          ...(extra.close>normal.close?[{...extra,open:Math.max(extra.open,normal.close)}]:[])
        ]:[]);
        rule.extras=rule.extras.map(extra=>extra.starts?{...extra,starts:extra.starts.filter(start=>start>=extra.open&&start<extra.close)}:extra).filter(extra=>!extra.starts||extra.starts.length);
      }
    }
    else rule.extras=(rule.extras||[]).filter(extra=>extra.open!==group.open||extra.close!==group.close||(extra.fee||0)!==(group.fee||0));
    if(!rule.extras?.length)delete rule.extras;
    if(Object.keys(rule).length)result[day]=rule;else delete result[day];
  }
  return result;
}
export function nextExtraSlot(hours,salonHours,day,duration,added=[]){
  if(!Number.isInteger(duration)||duration<15||duration>600)return null;
  const rule=modernRule(hours?.[day]),normal=rule?.open!==undefined?rule:salonHours[day];
  if(!normal)return null;
  const open=Math.max(normal.close,...(rule?.extras||[]).map(extra=>extra.close),...added.map(slot=>slot.close));
  return open+duration<=1440?{open,close:open+duration}:null;
}
export function slotsFromException(group,duration){
  if(!Number.isInteger(duration)||duration<15)return [];
  const starts=group.starts||Array.from({length:Math.floor((group.close-group.open)/duration)},(_,index)=>group.open+index*duration);
  return starts.filter(open=>open+duration<=group.close).map(open=>({open,close:open+duration}));
}
