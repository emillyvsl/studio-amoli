const path=location.pathname.replace(/\/+$/, '')
const params=new URLSearchParams(location.search)
const studioRoutes={'':'inicio','/inicio':'inicio','/sobre':'sobre','/sobre-nos':'sobre','/servicos':'servicos','/agendar':'servicos'}
if(Object.hasOwn(studioRoutes,path) && !params.has('painel') && !(path==='/agendar' && params.get('servico'))){
  const route=studioRoutes[path]==='inicio'?'/':'/'+studioRoutes[path]
  if(location.pathname!==route) history.replaceState(null,'',route+location.search+location.hash)
  import('./studio/studio.js')
}else{
  import('./main.jsx')
}
