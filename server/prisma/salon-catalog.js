import {catalog,professionals} from '../src/amoli-catalog.js';

// Facial care stays available for quotes until the studio sets its price.
export const salonCatalog=catalog.filter(item=>(item.price!=null||item.category==='Facial') && item.providers.length).map(item=>({
  category:item.category,name:item.name,description:item.description||item.name,
  price:item.price??null,duration:Math.max(...item.providers.map(p=>p.duration)),
  image:item.photo?'/images/catalog/'+item.photo+'.webp':'',active:true
}));

export async function seedCatalog(tx){
    for (const name of new Set(salonCatalog.map(s=>s.category))) await tx.category.upsert({where:{name},update:{},create:{name}});
    for (const service of salonCatalog) {
      if (!await tx.service.findFirst({ where: { name: {equals:service.name,mode:"insensitive"},category:service.category } })) await tx.service.create({ data: service });
    }
    await seedTeam(tx);
}

export async function seedTeam(tx){
  const services=await tx.service.findMany({where:{active:true}});
  for(const person of professionals){
    const serviceIds=services.filter(s=>salonCatalog.some(item=>item.name.toLowerCase()===s.name.toLowerCase() && item.category===s.category)
      && person.services.some(item=>item.name.toLowerCase()===s.name.toLowerCase())).map(s=>s.id);
    const email=person.id+'@studio-amoli.invalid';
    const existing=await tx.professional.findFirst({where:{name:person.name}});
    if(!existing){
      await tx.professional.create({data:{name:person.name,email,allServices:false,serviceIds}});
    }else if(existing.email===email){
      await tx.professional.update({where:{id:existing.id},data:{serviceIds}});
    }
  }
}

export async function replaceSalonCatalog(tx){
 await tx.$executeRaw`SELECT pg_advisory_xact_lock(5241, 1)`;
 const now=new Date();
 // Changing a service while its payment is pending can invalidate confirmation.
 if(await tx.booking.count({where:{status:'Aguardando pagamento',expiresAt:{gt:now}}}))throw new Error('Há reservas aguardando pagamento. Aguarde o fim dos prazos antes de substituir o catálogo.');
 const existing=await tx.service.findMany({orderBy:{id:'asc'}}),ids=[];
 for(const name of new Set(salonCatalog.map(s=>s.category)))await tx.category.upsert({where:{name},update:{},create:{name}});
 for(const service of salonCatalog){
   let match=existing.find(s=>s.category===service.category&&s.name.toLowerCase()===service.name.toLowerCase());
   // Keep the previous ID when an old uniquely named service moves category.
   if(!match&&salonCatalog.filter(s=>s.name.toLowerCase()===service.name.toLowerCase()).length===1){const candidates=existing.filter(s=>s.name.toLowerCase()===service.name.toLowerCase());if(candidates.length===1)match=candidates[0];}
   const row=match?await tx.service.update({where:{id:match.id},data:service}):await tx.service.create({data:service});ids.push(row.id);
 }
 const old=existing.filter(s=>!ids.includes(s.id));let deleted=0,archived=0;
 for(const service of old){
   const linked=await tx.booking.count({where:{serviceIds:{has:service.id}}});
   if(linked){await tx.service.update({where:{id:service.id},data:{active:false}});archived++;}
   else{await tx.service.delete({where:{id:service.id}});deleted++;}
 }
 // Remove obsolete unreferenced IDs from explicit professional assignments.
 const allIds=(await tx.service.findMany({select:{id:true}})).map(s=>s.id);
 for(const p of await tx.professional.findMany({where:{allServices:false}})){const serviceIds=p.serviceIds.filter(id=>allIds.includes(id));if(serviceIds.length!==p.serviceIds.length)await tx.professional.update({where:{id:p.id},data:{serviceIds}});}
 await seedTeam(tx);
 return {active:ids.length,categories:new Set(salonCatalog.map(s=>s.category)).size,deleted,archived};
}


