export function commissionSummary(bookings,percent,advances){
  const rate=Math.round(Number(percent)*100);
  const deduction=Math.round(Number(advances)*100);
  const rows=bookings.map(row=>({...row,commission:Math.round(row.cents*rate/10000)}));
  const gross=rows.reduce((sum,row)=>sum+row.commission,0);
  return {rows,gross,deduction,net:gross-deduction};
}
