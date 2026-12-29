const mapped=(names,category,duration)=>names.map(name=>({name,category,duration:typeof duration==="function"?duration(name):duration}));
const browServices=[
  {name:"Design simples",category:"Sobrancelhas",duration:15},
  {name:"Design com henna",category:"Sobrancelhas",duration:30},
  {name:"Design com tintura",category:"Sobrancelhas",duration:90},
  {name:"Brow Lamination",category:"Sobrancelhas",duration:90}
];
const professionals=[
  {id:"andressa",name:"Andressa",photo:"/images/proprietaria.webp",categories:["Cílios","Sobrancelhas"],
    services:[...mapped(["Fio a fio clássico","Efeito Molhado","Volume Sirena","Volume Kim Kardashian","Volume Wispy","Anime Lashes","Volume Brasileiro","Volume Egípcio","Efeito Gringo","Volume Aura","Volume Shine","Fox Eyes","Volume Luxo","Volume Glamour","Lash Lifting"],"Cílios",name=>["Volume Luxo","Volume Glamour","Efeito Gringo"].includes(name)?120:90),...browServices]},
  {id:"sarah",name:"Sarah Matana",photo:null,categories:["Cílios","Sobrancelhas","Facial"],
    services:[...mapped(["Fio a fio clássico","Efeito Molhado","Volume Brasileiro","Volume Egípcio","Volume Aura","Volume Sirena","Fox Eyes"],"Cílios",120),...browServices,{name:"Depilação do buço",category:"Sobrancelhas",duration:10},{name:"Limpeza de pele",category:"Facial",duration:90}]}
];
for(const person of professionals)person.services.push({name:"Remoção da extensão",category:"Cílios",duration:20});
// One entry per procedure, with its actual eligible professionals and durations.
const catalogMap=new Map();
professionals.forEach(pro=>pro.services.forEach(service=>{
  if(!catalogMap.has(service.name))catalogMap.set(service.name,{name:service.name,category:service.category,providers:[]});
  catalogMap.get(service.name).providers.push({id:pro.id,name:pro.name,photo:pro.photo,duration:service.duration});
}));
// Values and four-point fill scale transcribed from the supplied service catalog.
const catalogDetails={
  "Lash Lifting":{photo:"lash-lifting",price:120,fill:0,style:"Natural",maintenance:false,description:"Curva e projeta os cílios naturais desde a raiz, sem aplicação de extensões."},
  "Fio a fio clássico":{photo:"fio-a-fio",price:110,fill:1,style:"Natural",maintenance:90,description:"Ideal para um olhar discreto, delicado e natural."},
  "Efeito Molhado":{photo:"efeito-molhado",price:110,fill:1,style:"Natural",maintenance:90,description:"Fios definidos e agrupados, proporcionando um acabamento glossy."},
  "Volume Sirena":{photo:"sirena",price:110,fill:2,style:"Natural",maintenance:90,description:"Volume concentrado do centro ao canto externo, com efeito levemente delineado."},
  "Volume Kim Kardashian":{photo:"kim-kardashian",price:120,fill:2,style:"Natural",maintenance:false,freeRemoval:true,description:"Comprimentos contrastantes que criam um olhar impactante e moderno."},
  "Anime Lashes":{photo:"anime",price:130,fill:1,style:"Marcante",maintenance:false,freeRemoval:true,description:"Spikes bem definidos, proporcionando um olhar intenso."},
  "Volume Wispy":{photo:"wispy",price:130,fill:2,style:"Marcante",maintenance:90,description:"Combinação de técnicas para proporcionar preenchimento e naturalidade."},
  "Volume Brasileiro":{photo:"brasileiro",price:130,fill:2,style:"Marcante",maintenance:100,description:"Fios em formato Y, proporcionando um olhar marcante e intenso."},
  "Volume Aura":{photo:"aura",price:130,fill:2,style:"Marcante",maintenance:100,description:"Fios em formato U para um acabamento definido e alinhado."},
  "Volume Shine":{photo:"shine",price:130,fill:2,style:"Marcante",maintenance:100,description:"Efeito boneca, utilizando fios menores na primeira camada dos cílios."},
  "Fox Eyes":{photo:"fox-eyes",price:130,fill:3,style:"Natural",maintenance:100,description:"Comprimento concentrado no canto externo, criando um efeito gatinho."},
  "Volume Egípcio":{photo:"egipcio",price:130,fill:3,style:"Marcante",maintenance:100,description:"Fios em formato W para um olhar intenso e preenchido."},
  "Volume Luxo":{photo:"luxo",price:150,fill:4,style:"Marcante",maintenance:120,description:"Volume com alta densidade e preenchimento."},
  "Volume Glamour":{photo:"glamour",price:150,fill:4,style:"Marcante",maintenance:120,description:"Volume com alta densidade e preenchimento."},
  "Efeito Gringo":{price:140,description:""},
  "Design simples":{photo:"design-simples",price:30,description:"Modelagem e alinhamento dos fios naturais, respeitando o formato do rosto, sem henna."},
  "Design com henna":{photo:"henna",price:50,description:"Modelagem dos fios com aplicação de henna para preencher falhas e realçar o formato."},
  "Design com tintura":{price:50,description:"Design associado à coloração dos fios da sobrancelha."},
  "Brow Lamination":{photo:"brow-lamination",price:120,description:"Alinhamento e reorganização dos fios naturais, proporcionando um efeito lifting."},
  "Depilação do buço":{price:10,description:"Remoção dos pelos da região acima dos lábios."},
  "Limpeza de pele":{price:100,description:"Procedimento de cuidado facial voltado à limpeza da pele. Consulte Sarah Matana para conhecer as etapas."},
  "Remoção da extensão":{photo:"remocao",price:50,description:"A remoção é feita exclusivamente no Studio Amoli, com produto próprio para retirar as extensões de cílios.",removal:true}
};
const catalog=[...catalogMap.values()].map(item=>({...item,...(catalogDetails[item.name]||{})}));
const catalogOrder=Object.keys(catalogDetails);
catalog.sort((a,b)=>{
  const order=item=>catalogOrder.includes(item.name)?catalogOrder.indexOf(item.name):catalogOrder.length;
  return order(a)-order(b);
});
export { catalog, professionals };

export function appointmentDuration(service,professional){
  if(service.details)return service.details.durations?.[professional.id] ?? service.duration;
  const item=catalog.find(s=>s.name.toLowerCase()===service.name?.toLowerCase() && s.category===service.category);
  if(!item || service.duration!==Math.max(...item.providers.map(p=>p.duration)))return service.duration;
  return item.providers.find(p=>p.name===professional.name)?.duration ?? service.duration;
}

export function appointmentPrice(service){
  return service.isMaintenance ? service.details.maintenance : Number(service.price);
}

const brown=['Fio a fio clássico','Efeito Molhado','Volume Sirena','Volume Brasileiro','Volume Aura','Volume Shine','Fox Eyes','Volume Egípcio','Design com henna'];
export function serviceDetails(service,team=[]){
  if(service.details)return service.details;
  const item=catalog.find(s=>s.name===service.name && s.category===service.category);
  const maintenance=item?.maintenance||null;
  const durations={};
  for(const p of team){
    const duration=appointmentDuration(service,p);
    if(duration!==service.duration)durations[p.id]=duration;
  }
  return {
    durations,fill:item?.fill??null,style:item?.style||'',
    colors:brown.includes(item?.name)?'Preto, Marrom':item?.fill>0?'Preto':'',
    maintenance,
    conditions:maintenance?'Pelo menos 50% dos fios e no máximo 30 dias após a aplicação.':
      item?.freeRemoval?'Não possui manutenção. Remoção gratuita para nova aplicação da mesma técnica.':''
  };
}

export function validateDetails(d,team){
  if(!d || !['','Natural','Marcante'].includes(d.style) ||
    !(d.fill===null || Number.isInteger(d.fill)&&d.fill>=0&&d.fill<=4) ||
    typeof d.colors!=='string'||d.colors.length>160||typeof d.conditions!=='string'||d.conditions.length>500 ||
    !(d.maintenance===null || Number.isFinite(d.maintenance)&&d.maintenance>0&&d.maintenance<=99999999&&
      Number(d.maintenance.toFixed(2))===d.maintenance) ||
    !d.durations || typeof d.durations!=='object'||Array.isArray(d.durations) ||
    Object.entries(d.durations).some(([id,min])=>!team.some(p=>String(p.id)===id)||!Number.isInteger(min)||min<2||min>600))
    throw new Error('Confira a subcategoria, o preenchimento, a manutenção e as durações de 2 a 600 minutos.');
  return {style:d.style,fill:d.fill,colors:d.colors.trim(),conditions:d.conditions.trim(),maintenance:d.maintenance,durations:d.durations};
}
