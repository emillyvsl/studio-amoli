export function includesWeekday(start,end,day){
  const first=new Date(start+'T00:00:00Z');
  const offset=(Number(day)-first.getUTCDay()+7)%7;
  return first.getTime()+offset*86400000<=Date.parse(end+'T00:00:00Z');
}

export function overlapsDay(a,b,day){
  return includesWeekday(a.start>b.start?a.start:b.start,a.end<b.end?a.end:b.end,day);
}

export function modernRule(rule){
  if(rule==null)return rule;
  const result={};
  if(rule.open!==undefined){result.open=rule.open;result.close=rule.close;}
  const extras=[...(rule.extras||[]),...(rule.extra?[rule.extra]:[])];
  if(rule.extraOpen<rule.open)extras.push({open:rule.extraOpen,close:rule.open,fee:rule.extraFee||0});
  if(rule.extraClose>rule.close)extras.push({open:rule.close,close:rule.extraClose,fee:rule.extraFee||0});
  if(extras.length)result.extras=extras.map(extra=>({...extra,fee:extra.fee||0}));
  return result;
}

// Dated closures and custom hours replace the weekly rule. Extra slots extend it.
export function combineRules(weekly,dated){
  if(dated===undefined)return modernRule(weekly);
  if(dated===null||dated.open!==undefined)return modernRule(dated);
  if(weekly===null)return null;
  const base=modernRule(weekly);
  return {...base,extras:[...(base?.extras||[]),...(dated.extras||[])]};
}
