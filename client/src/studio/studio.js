import './studio.css'
import {serviceColors} from '../service-colors'
import markup from './pages.html?raw'
import {catalog as defaults,professionals,serviceDetails} from '../../../server/src/amoli-catalog.js'
import {api} from '../api'
import {removalPolicy,removalWithApplication} from '../../../server/src/removal-pricing.js'
let catalog=defaults.map(item=>({...item,...serviceDetails(item)}))
let catalogStatus="loading";

document.getElementById('root').innerHTML=markup
document.getElementById('copyright-year').textContent=new Date().getFullYear()
const formatPrice=value=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(value);
function priceText(item){return item.price==null?"Sob consulta":formatPrice(item.price);}
const levels=["Sem preenchimento","Preenchimento leve","Preenchimento intermediário","Preenchimento intenso","Preenchimento máximo"];
levels.forEach((label,i)=>document.querySelector("#fill-filter").options[i+1].textContent=i+"/4 · "+label.replace("Preenchimento ","").replace("Sem preenchimento","sem volume"));
function createFill(item){
  if(item.fill==null)return textNode("span","A confirmar","spec-unknown");
  const meter=document.createElement("span");meter.className="fill-meter";
  meter.setAttribute("aria-label",levels[item.fill]+", "+item.fill+" de 4");
  meter.title=levels[item.fill];
  meter.setAttribute("role","img");
  for(let i=0;i<4;i++){const dot=document.createElement("i");dot.className="fill-dot"+(i<item.fill?" filled":"");meter.append(dot);}
  return meter;
}
function catalogSpecs(item){
  const specs=document.createElement("div");specs.className="catalog-specs";
  const style=document.createElement("div");style.className="catalog-spec";
  style.append(textNode("span","Categoria","spec-label"),textNode("strong",item.style||(item.category==="Cílios"&&!item.removal?"A confirmar":item.category),"spec-category"+(item.style?" "+normal(item.style):"")));
  specs.append(style);
  if(item.fill!=null){
    const fill=document.createElement("div");fill.className="catalog-spec";
    fill.append(textNode("span","Preenchimento","spec-label"),createFill(item));specs.append(fill);
  }
  if(item.colors){
    const colors=document.createElement("div");colors.className="catalog-spec";
    const swatches=textNode("span","","service-swatches");
    for(const {name,color} of serviceColors(item.colors)){
      const dot=textNode("span",color?"":name,color?"service-swatch":"spec-category");
      if(color){
        dot.style.backgroundColor=color;
        dot.title=name;
        dot.setAttribute("role","img");
        dot.setAttribute("aria-label",name);
      }
      swatches.append(dot);
    }
    colors.append(textNode("span","Cores","spec-label"),swatches);
    specs.append(colors);
  }
  return specs;
}
function catalogPrice(item){
  const prices=document.createElement("div");prices.className="catalog-prices";
  prices.append(textNode("span","Valor","price-label"),textNode("strong",priceText(item),"catalog-price"+(item.price==null?" on-request":"")));

  if(item.removal)prices.append(textNode("small","Com nova aplicação no mesmo dia: "+formatPrice(removalWithApplication)+". Adicione os dois serviços à mesma reserva.","price-condition"));
  return prices;
}

const categories=["Cílios","Sobrancelhas","Facial"];
// One illustrative photo per service. Existing portfolio references are reused where possible.
const newServicePhotos=[
  "Volume Sirena","Volume Kim Kardashian","Volume Wispy","Anime Lashes",
  "Volume Egípcio","Efeito Gringo","Volume Aura","Volume Shine",
  "Fox Eyes","Volume Luxo","Volume Glamour","Lash Lifting",
  "Design com henna","Design com tintura","Depilação do buço"
];
const servicePhotos=new Map([
  "Fio a fio clássico","Efeito Molhado","Volume Brasileiro",
  "Design simples","Brow Lamination","Limpeza de pele"
].map((name,index)=>[name,{
  src:"/images/result-references.webp",size:"300% 200%",
  pos:(index%3)*50+"% "+Math.floor(index/3)*100+"%",ratio:"1"
}]));
newServicePhotos.forEach((name,index)=>servicePhotos.set(name,{
  src:"/images/service-references.webp",size:"400% 400%",
  pos:(index%4)*100/3+"% "+Math.floor(index/4)*100/3+"%",ratio:"3 / 2"
}));
function loadCatalogImage(img,src,onFailure){
  let retried=false;
  img.onerror=()=>{
    if(!retried&&src.startsWith("/images/")){
      retried=true;
      setTimeout(()=>{img.src=src;},800);
      return;
    }
    img.onerror=null;
    onFailure();
  };
  img.src=src;
}
function servicePhoto(item){
  const photo=servicePhotos.get(item.name);
  const frame=document.createElement("div");frame.className="catalog-photo";
  const src=serviceImage(item);
  if(src){
    const img=document.createElement("img");img.className="catalog-real-photo";img.alt="Foto de "+item.name+" do catálogo";img.loading="lazy";img.decoding="async";
    frame.append(img);
    img.style.visibility='hidden';
    img.onload=()=>{img.style.visibility='';};
    loadCatalogImage(img,src,()=>{img.remove();showIllustration();});
  }else showIllustration();
  return frame;

  function showIllustration(){
    if(!photo){frame.hidden=true;return;}
    frame.setAttribute("role","img");frame.setAttribute("aria-label","Imagem ilustrativa de "+item.name);
    const tile=document.createElement("span");tile.className="catalog-photo-image";
    tile.style.backgroundSize=photo.size;
    tile.style.backgroundPosition=photo.pos;tile.style.aspectRatio=photo.ratio;
    const preview=new Image();
    preview.onload=()=>{
      tile.style.backgroundImage='url("'+photo.src+'")';
      frame.append(tile,textNode("span","Imagem ilustrativa","image-source"));
    };
    loadCatalogImage(preview,photo.src,()=>{frame.hidden=true;});
  }
}
const $=(selector)=>document.querySelector(selector);
const $$=(selector)=>[...document.querySelectorAll(selector)];
const normal=(value)=>value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const durationText=(duration)=>duration<60?duration+" min":Math.floor(duration/60)+"h"+(duration%60?String(duration%60).padStart(2,"0"):"");
const pages=["inicio","servicos","sobre"];
let page="inicio",category="Todos",search="",professionalFilter=null,styleFilter="Todos",fillFilter="Todos";
function durationRange(item){
  const values=[...new Set(item.providers.map(p=>p.duration))].sort((a,b)=>a-b);
  if(!values.length)return "A confirmar";
  return values.length===1?durationText(values[0]):durationText(values[0])+" – "+durationText(values[values.length-1]);
}
function resetCatalog(){
  category="Todos";search="";professionalFilter=null;styleFilter="Todos";fillFilter="Todos";$("#service-search").value="";$("#style-filter").value="Todos";$("#fill-filter").value="Todos";
}
function navigate(){
  const legacy=location.hash.slice(1);
  if(pages.includes(legacy)){
    history.replaceState(null,"",(legacy==="inicio"?"/":"/"+legacy)+location.search);
  }
  const name=legacy==="portfolio"?legacy:location.pathname.slice(1);
  page=name==="portfolio"?"inicio":pages.includes(name)?name:"inicio";
  $$(".page").forEach(el=>{el.hidden=el.id!==page;});
  $$("nav [data-page]").forEach(el=>{
    const active=el.dataset.page===page;
    el.classList.toggle("active",active);
    if(active)el.setAttribute("aria-current","page");else el.removeAttribute("aria-current");
  });
  const names={inicio:"Beleza no seu olhar",servicos:"Serviços e agendamento",sobre:"Sobre nós"};
  document.title="Studio Amoli — "+names[page];
  $("#main-nav").classList.remove("open");$("#menu-button").setAttribute("aria-expanded","false");
  $("#menu-button").setAttribute("aria-label","Abrir menu");
  if(page==="servicos")renderServices();
  if(page==="inicio")renderGallery();
  if(name==="portfolio")requestAnimationFrame(()=>$("#portfolio").scrollIntoView({behavior:"smooth",block:"start"}));
  else window.scrollTo({top:0,behavior:"instant"});
}
function goToPage(path){
  if(location.pathname+location.search+location.hash!==path)history.pushState(null,"",path);
  navigate();
}
window.addEventListener("popstate",()=>{if(location.hash!=="#conteudo")navigate();});
$$('a[href="/"],a[href="/servicos"],a[href="/sobre"]').forEach(link=>link.addEventListener("click",event=>{
  if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||link.target)return;
  event.preventDefault();
  if(link.pathname==="/servicos")resetCatalog();
  goToPage(link.pathname);
}));
$("#menu-button").addEventListener("click",()=>{
  const open=$("#main-nav").classList.toggle("open");
  $("#menu-button").setAttribute("aria-expanded",String(open));
  $("#menu-button").setAttribute("aria-label",open?"Fechar menu":"Abrir menu");
});
$$("[data-professional-link]").forEach(button=>button.addEventListener("click",()=>{
  resetCatalog();professionalFilter=button.dataset.professionalLink;
  if(page==="servicos")renderServices();else goToPage("/servicos");
}));
$("#clear-professional-filter").addEventListener("click",()=>{resetCatalog();renderServices();});
function renderPills(container,options,selected,handler){
  container.replaceChildren();
  options.forEach(value=>{
    const button=document.createElement("button");
    button.type="button";button.className="filter-pill"+(value===selected?" active":"");
    button.textContent=value;button.setAttribute("aria-pressed",String(value===selected));
    button.addEventListener("click",()=>handler(value));container.append(button);
  });
}
$("#reset-services").addEventListener("click",()=>{
  resetCatalog();
  renderServices();
  $("#service-search").focus({preventScroll:true});
});
function renderServices(){
  if(catalogStatus==="loading"||catalogStatus==="unavailable"){
    $("#service-grid").replaceChildren();
    $("#catalog-count").textContent=catalogStatus==="loading"?"Carregando serviços…":"Agendamento online indisponível. Consulte o Studio pelo WhatsApp.";
    return;
  }
  $("#reset-services").hidden=!(search||professionalFilter||category!=="Todos"||styleFilter!=="Todos"||fillFilter!=="Todos");
  renderPills($("#service-filters"),["Todos",...categories],category,value=>{category=value;styleFilter="Todos";fillFilter="Todos";$("#style-filter").value="Todos";$("#fill-filter").value="Todos";renderServices();});
  $("#catalog-style-filters").hidden=category!=="Todos"&&category!=="Cílios";
  const selected=professionals.find(pro=>pro.id===professionalFilter);
  $("#professional-filter-note").hidden=!selected;
  if(selected)$("#professional-filter-label").textContent="Serviços realizados por "+selected.name;
  const list=catalog.filter(item=>(category==="Todos"||category===item.category)&&normal(item.name).includes(normal(search))&&(!professionalFilter||item.providers.some(p=>p.id===professionalFilter))&&(styleFilter==="Todos"||item.style===styleFilter)&&(fillFilter==="Todos"||(item.fill!=null&&String(item.fill)===fillFilter)));
  $("#catalog-count").textContent=list.length+" "+(list.length===1?"serviço encontrado":"serviços encontrados");
  if(catalogStatus==="preview"){
    $("#catalog-count").textContent="Agendamento temporariamente indisponível. Mostrando o catálogo de referência. ";
    $("#catalog-count").append(action("Tentar novamente",()=>location.reload(),true));
  }
  const grid=$("#service-grid");grid.replaceChildren();
  if(!list.length){grid.append(textNode("p","Nenhum serviço encontrado. Tente outra busca ou categoria.","no-results"));return;}
  categories.forEach(cat=>{
    const items=list.filter(item=>item.category===cat);
    if(!items.length)return;
    const section=document.createElement("section");section.className="catalog-group";
    const heading=document.createElement("div");heading.className="catalog-group-heading";
    const symbol=textNode("span",cat==="Facial"?"✷":cat==="Cílios"?"✦":"✧","catalog-group-symbol");symbol.setAttribute("aria-hidden","true");
    heading.append(symbol,textNode("h3",cat),textNode("span",items.length+" "+(items.length===1?"serviço":"serviços"),"catalog-group-count"));
    const cards=document.createElement("div");cards.className="catalog-card-grid";
    items.forEach(item=>{
      const card=document.createElement("article");card.className="catalog-card";
      const title=textNode("h4",item.name,"catalog-name");
      const duration=document.createElement("div");duration.className="catalog-duration";
      const clock=textNode("span","","duration-clock");clock.setAttribute("aria-hidden","true");
      const time=document.createElement("span");time.append(textNode("span","Duração: ","duration-label"),textNode("strong",durationRange(item)));
      duration.append(clock,time);
      if(new Set(item.providers.map(p=>p.duration)).size>1)duration.append(textNode("small","Conforme profissional"));
      const providers=document.createElement("div");providers.className="catalog-providers";
      providers.append(textNode("span",item.providers.length===1?"Profissional":"Profissionais","provider-label"));
      const names=document.createElement("div");names.className="provider-names";
      item.providers.forEach(pro=>names.append(textNode("span",pro.name+" · "+durationText(pro.duration),"provider-name")));
      if(!item.providers.length)names.append(textNode("span","A confirmar","provider-name"));
      providers.append(names);
      let button;
      if(catalogStatus==="preview"&&item.price!=null){
        button=action("Agendamento indisponível",null,true,true);
      }else if(item.providers.length){
        button=action(item.price==null?"Consultar pelo WhatsApp":"Selecionar serviço",()=>openBooking(item),true);
        button.setAttribute("aria-label",(item.price==null?"Consultar pelo WhatsApp · ":"Selecionar ")+item.name);
      }else{
        button=textNode("a","Consultar pelo WhatsApp","button light");
        button.href="https://wa.me/5568984066053?text="+encodeURIComponent("Olá, Studio Amoli! Gostaria de consultar profissionais e horários para "+item.name+".");
        button.target="_blank";button.rel="noopener noreferrer";
      }
      const content=document.createElement("div");content.className="catalog-card-content";
      content.append(title,catalogPrice(item),catalogSpecs(item));
      if(item.description)content.append(textNode("p",item.description,"catalog-description"));
      if(typeof item.maintenance==="number"){
        const maintenance=document.createElement("div");maintenance.className="catalog-maintenance";
        maintenance.append(textNode("strong","Manutenção: "+formatPrice(item.maintenance)),textNode("small",item.conditions));
        content.append(maintenance);
      }else if(item.conditions){
        const maintenance=document.createElement("div");maintenance.className="catalog-maintenance";
        maintenance.append(textNode("strong","Não possui manutenção"),textNode("small",item.conditions));
        content.append(maintenance);
      }
      if(item.name==="Efeito Gringo")content.append(textNode("small","Manutenção a confirmar.","catalog-description"));
      if(item.removal){
        content.append(textNode("p",removalPolicy,"catalog-description"));
        const contact=textNode("a","Consultar remoção gratuita","text-link");
        contact.href="https://wa.me/5568984066053?text="+encodeURIComponent("Olá! Gostaria de consultar a remoção gratuita em até 3 dias após a aplicação.");
        contact.target="_blank";contact.rel="noopener noreferrer";
        content.append(contact);
      }
      if(catalogStatus==="ready")content.append(duration,providers);
      content.append(button);
      card.append(servicePhoto(item),content);cards.append(card);
    });
    section.append(heading,cards);grid.append(section);
  });
}
$("#service-search").addEventListener("input",event=>{search=event.target.value;renderServices();});
$("#style-filter").addEventListener("change",event=>{styleFilter=event.target.value;renderServices();});
$("#fill-filter").addEventListener("change",event=>{fillFilter=event.target.value;renderServices();});
function serviceImage(item){
  return item?.image || (item?.photo ? "/images/catalog/"+item.photo+".webp" : "");
}
const homeCategories=[
  {
    name:"Cílios",
    description:"A curvatura, o comprimento e a distribuição dos fios dão forma ao olhar. Podemos realçar seus cílios naturais, alongar os cantos externos ou criar um volume mais marcante.",
    photos:["Volume Sirena","Volume Kim Kardashian","Volume Brasileiro"]
  },
  {
    name:"Sobrancelhas",
    description:"O desenho parte do arco natural das suas sobrancelhas. O design define o contorno, a henna preenche pequenas falhas e a Brow Lamination alinha os fios para um acabamento mais cheio.",
    photos:["Brow Lamination","Design simples","Design com henna"]
  },
  {
    name:"Facial",
    description:"A limpeza de pele ajuda a remover impurezas e o excesso de oleosidade. Antes de começar, conversamos sobre a sensibilidade da sua pele e os cuidados que já fazem parte da sua rotina.",
    photos:["Limpeza de pele",
      {alt:"Rosto após cuidados faciais",position:"100% 0%"},
      {alt:"Detalhe da textura da pele",position:"100% 100%"}]
  }
];
function renderGallery(){
  const grid=$("#gallery-grid");
  grid.replaceChildren();
  for(const {name,description,photos} of homeCategories){
    const section=document.createElement("section");
    section.className="home-category";
    const intro=document.createElement("div");
    intro.className="portfolio-intro";
    const book=action("Agendar",()=>{
      resetCatalog();
      category=name;
      goToPage("/servicos");
    });
    book.setAttribute("aria-label","Agendar · "+name);
    intro.append(textNode("h3",name),textNode("p",description),book);
    const images=document.createElement("div");
    images.className="category-images";
    for(const title of photos){
      if(typeof title==="object"){
        const detail=document.createElement("span");
        detail.className="care-detail";
        detail.setAttribute("role","img");
        detail.setAttribute("aria-label","Imagem ilustrativa: "+title.alt);
        detail.style.backgroundPosition=title.position;
        images.append(detail);
        continue;
      }
      const src=serviceImage(catalog.find(s=>s.name===title))||serviceImage(defaults.find(s=>s.name===title));
      if(src){
        const img=document.createElement("img");
        img.src=src;img.alt=title;img.loading="lazy";
        images.append(img);
      }else{
        images.append(servicePhoto({name:title}));
      }
    }
    section.append(intro,images);
    grid.append(section);
  }
}
function textNode(tag,content,className){
  const element=document.createElement(tag);element.textContent=content;
  if(className)element.className=className;return element;
}
function action(text,handler,isLight=false,disabled=false){
  const button=textNode("button",text,"button"+(isLight?" light":""));button.type="button";button.disabled=disabled;button.addEventListener("click",handler);return button;
}

function openBooking(item){
  if(catalogStatus!=="ready"||!item.providers.length||item.price==null){
    location.href="https://wa.me/5568984066053?text="+encodeURIComponent("Olá! Gostaria de consultar o valor e os horários para "+item.name+".")
    return
  }
  location.href='/agendar?'+new URLSearchParams({servico:item.name})
}
navigate()
function loadCatalog(attempt=0){
  const catalogRequest=new AbortController();
  const catalogTimeout=setTimeout(()=>catalogRequest.abort(),20000);
  return api('/catalog',{signal:catalogRequest.signal}).catch(()=>{
    if(catalogStatus!=="preview"){
      catalogStatus="preview";
      if(page==='servicos')renderServices();
    }
    if(attempt<3)setTimeout(()=>loadCatalog(attempt+1),3000*2**attempt);
  }).finally(()=>clearTimeout(catalogTimeout)).then(data=>{
    if(data)applyCatalog(data);
  });
}
function applyCatalog({services:bookable,quotes:consultations=[],professionals:team}){
  const services=[...bookable,...consultations];
  const live=services.map(service=>{
    const item=defaults.find(s=>s.name===service.name && s.category===service.category);
    const providers=team.filter(p=>p.allServices||p.serviceIds.includes(service.id)).map(p=>({
      id:professionals.find(pro=>pro.name===p.name)?.id??p.id,name:p.name,
      duration:service.details?.durations?.[p.id]??service.duration
    }));
    return {...item,...service,...service.details,providers};
  });
  if(!live.length){
    catalogStatus="unavailable";
    if(page==="servicos")renderServices();
    return;
  }
  const quotes=catalog.filter(s=>s.category!=='Facial'&&s.price==null&&!services.some(row=>row.name===s.name));
  const order=new Map(defaults.map((s,i)=>[s.name,i]));
  catalog=[...live,...quotes].sort((a,b)=>(order.get(a.name)??Infinity)-(order.get(b.name)??Infinity));
  catalogStatus="ready";
  for(const s of catalog)if(!categories.includes(s.category))categories.push(s.category);
  if(page==='servicos')renderServices();
  if(page==='inicio')renderGallery();
}
loadCatalog();
