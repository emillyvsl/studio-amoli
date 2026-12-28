import './studio.css'
import {serviceColors} from '../service-colors'
import markup from './pages.html?raw'
import {catalog as defaults,professionals,serviceDetails} from '../../../server/src/amoli-catalog.js'
import {api} from '../api'
import {removalPolicy,removalWithApplication} from '../../../server/src/removal-pricing.js'
let catalog=defaults.map(item=>({...item,...serviceDetails(item)}))
let catalogStatus="loading";

document.getElementById('root').innerHTML=markup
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
const gallery=[
  {title:"Volume Sirena",service:"Volume Sirena",category:"Cílios",subtitle:"Efeito delineado",description:"O volume aumenta do centro ao canto externo dos olhos, criando um delineado suave."},
  {title:"Volume Kim Kardashian",service:"Volume Kim Kardashian",category:"Cílios",subtitle:"Textura e contraste",description:"Fios mais longos intercalados com os curtos criam pontas definidas e um olhar marcante."},
  {title:"Fio a fio clássico",service:"Fio a fio clássico",category:"Cílios",subtitle:"Leveza e comprimento",description:"Extensões individuais realçam os cílios naturais, criando um acabamento delicado, definido e discreto.",pos:"0% 0%",column:"0%",sheet:"lashes",alt:"Referência ilustrativa de extensão clássica de cílios"},
  {title:"Volume Brasileiro",service:"Volume Brasileiro",category:"Cílios",subtitle:"Volume com leveza",description:"Uma proposta de cílios mais preenchidos, com volume suave e um olhar expressivo sem perder a leveza.",pos:"100% 0%",column:"100%",sheet:"lashes",alt:"Referência ilustrativa de cílios volumosos"},
  {title:"Efeito Molhado",service:"Efeito Molhado",category:"Cílios",subtitle:"Definição e textura",description:"Fios definidos em pequenos agrupamentos criam um efeito marcante, com textura e destaque para o olhar.",pos:"50% 0%",column:"50%",sheet:"lashes",alt:"Referência ilustrativa de cílios com efeito molhado"},
  {title:"Design de sobrancelhas",service:"Design simples",category:"Sobrancelhas",subtitle:"Forma e harmonia",description:"Um design pensado para valorizar o formato natural das sobrancelhas e harmonizar seus traços.",pos:"0% 100%",column:"0%",sheet:"care",alt:"Referência ilustrativa de sobrancelha modelada"},
  {title:"Brow Lamination",service:"Brow Lamination",category:"Sobrancelhas",subtitle:"Alinhamento e movimento",description:"Fios direcionados e alinhados para um aspecto mais uniforme, cheio e bem cuidado das sobrancelhas.",pos:"50% 100%",column:"50%",sheet:"care",alt:"Referência ilustrativa de sobrancelhas alinhadas e escovadas"},
  {title:"Limpeza de pele",service:"Limpeza de pele",category:"Facial",subtitle:"Um momento de autocuidado",description:"Um cuidado facial para renovar a sensação de limpeza e frescor, disponível com Sarah Matana.",pos:"100% 100%",column:"100%",sheet:"care",alt:"Referência ilustrativa de rosto após cuidados faciais"}
];
// One illustrative photo per service. Existing portfolio references are reused where possible.
const newServicePhotos=[
  "Volume Sirena","Volume Kim Kardashian","Volume Wispy","Anime Lashes",
  "Volume Egípcio","Efeito Gringo","Volume Aura","Volume Shine",
  "Fox Eyes","Volume Luxo","Volume Glamour","Lash Lifting",
  "Design com henna","Design com tintura","Depilação do buço"
];
const servicePhotos=new Map(gallery.filter(item=>item.pos).map(item=>[item.service,{
  src:"/images/result-references.webp",size:"300% 200%",pos:item.pos,ratio:"1"
}]));
newServicePhotos.forEach((name,index)=>servicePhotos.set(name,{
  src:"/images/service-references.webp",size:"400% 400%",
  pos:(index%4)*100/3+"% "+Math.floor(index/4)*100/3+"%",ratio:"3 / 2"
}));
function servicePhoto(item){
  const photo=servicePhotos.get(item.name);
  if(!photo&&!item.photo&&!item.image)return textNode("div","","catalog-photo");
  if(serviceImage(item)){
    const frame=document.createElement("div");frame.className="catalog-photo";
    const img=document.createElement("img");img.className="catalog-real-photo";img.src=serviceImage(item);img.alt="Foto de "+item.name+" do catálogo";img.loading="lazy";img.decoding="async";
    frame.append(img);
    if(img.getAttribute("src")==="/images/catalog/lash-lifting.webp"){
      const after=img.cloneNode();
      after.alt="";
      after.classList.add("lifting-after");
      frame.classList.add("lifting-comparison");
      frame.append(after);
    }
    return frame;
  }
  const frame=document.createElement("div");frame.className="catalog-photo";
  frame.setAttribute("role","img");frame.setAttribute("aria-label","Imagem ilustrativa de "+item.name);
  const tile=document.createElement("span");tile.className="catalog-photo-image";
  tile.style.backgroundImage='url("'+photo.src+'")';tile.style.backgroundSize=photo.size;
  tile.style.backgroundPosition=photo.pos;tile.style.aspectRatio=photo.ratio;
  frame.append(tile,textNode("span","Imagem ilustrativa","image-source"));return frame;
}
const $=(selector)=>document.querySelector(selector);
const $$=(selector)=>[...document.querySelectorAll(selector)];
const normal=(value)=>value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const durationText=(duration)=>duration<60?duration+" min":Math.floor(duration/60)+"h"+(duration%60?String(duration%60).padStart(2,"0"):"");
const pages=["inicio","servicos","sobre"];
let page="inicio",category="Todos",galleryCategory="Todos",search="",professionalFilter=null,styleFilter="Todos",fillFilter="Todos";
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
  if(catalogStatus!=="ready"){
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
      if(item.providers.length){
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
      content.append(duration,providers,button);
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
function beginPortfolioBooking(item){
  const service=catalog.find(service=>service.name===item.service);
 if(service)openBooking(service);else goToPage("/servicos");
}
const portfolioDescriptions={
  "Cílios":"O comprimento, a curvatura e a distribuição dos fios mudam o efeito da extensão. Você pode escolher um acabamento discreto, alongar o canto externo ou dar mais volume ao olhar.",
  "Sobrancelhas":"O desenho acompanha o arco natural das suas sobrancelhas. O design define o contorno, enquanto a Brow Lamination direciona os fios para dar um aspecto mais cheio.",
  "Facial":"A limpeza de pele ajuda a remover impurezas e o excesso de oleosidade do rosto. Converse com a profissional sobre a sensibilidade da sua pele e os cuidados que já fazem parte da sua rotina."
};
function renderGallery(){
  const groups=Object.keys(portfolioDescriptions);
  renderPills($("#gallery-filters"),["Todos",...groups],galleryCategory,value=>{galleryCategory=value;renderGallery();});
  const grid=$("#gallery-grid");grid.replaceChildren();
  for(const name of groups){
    if(galleryCategory!=="Todos"&&galleryCategory!==name)continue;
    const section=document.createElement("section");
    const intro=document.createElement("header");intro.className="portfolio-intro";
    intro.append(textNode("h3",name),textNode("p",portfolioDescriptions[name]));
    const services=document.createElement("div");
    for(const item of gallery.filter(entry=>entry.category===name))services.append(portfolioService(item));
    section.append(intro,services);
    grid.append(section);
  }
}
function portfolioService(item){
    const feature=document.createElement("article");feature.className="portfolio-feature";
    const copy=document.createElement("div");copy.className="feature-copy";
    const cta=action("Agendar",()=>beginPortfolioBooking(item),true);
    cta.classList.add("feature-book");
    cta.setAttribute("aria-label","Agendar "+item.title);
    copy.append(textNode("span",item.subtitle,"eyebrow"),textNode("h4",item.title),textNode("p",item.description),cta);
    const mosaic=document.createElement("div");mosaic.className="photo-mosaic";
    const src=serviceImage(catalog.find(service=>service.name===item.service))||serviceImage(defaults.find(s=>s.name===item.service));
    const photos=src?[{src,original:true,alt:item.title}]:[
      {src:"/images/result-references.webp",pos:item.pos,alt:item.alt},
      {src:"/images/portfolio-"+item.sheet+".webp",pos:item.column+" 0%",alt:item.alt+" — vista em ângulo"},
      {src:"/images/portfolio-"+item.sheet+".webp",pos:item.column+" 100%",alt:item.alt+" — detalhe"}
    ];
    photos.forEach((photo,index)=>{
      const frame=document.createElement("div");
      frame.className="portfolio-photo"+(index===0?" photo-main":"");
      const tile=document.createElement(photo.original?"img":"span");
      if(photo.original){
        tile.className="catalog-real-photo";tile.src=photo.src;tile.alt=photo.alt;tile.loading="lazy";
      }else{
        tile.className="result-image photo-tile";tile.style.backgroundImage='url("'+photo.src+'")';tile.style.backgroundPosition=photo.pos;
        tile.setAttribute("role","img");tile.setAttribute("aria-label",photo.alt);
        if(index===0)frame.append(textNode("span","Imagem ilustrativa","image-source"));
      }
      frame.append(tile);mosaic.append(frame);
    });
    feature.append(copy,mosaic);
    return feature;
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
api('/catalog').then(({services:bookable,quotes:consultations=[],professionals:team})=>{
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
}).catch(()=>{catalogStatus="unavailable";if(page==='servicos')renderServices();});
