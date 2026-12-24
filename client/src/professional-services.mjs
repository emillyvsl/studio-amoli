export function servicesFor(services,professional){
  if(!professional||professional.active===false)return [];
  return services.filter(service=>service.active!==false&&
    (professional.allServices||professional.serviceIds.includes(service.id)));
}
