import './service-colors.css';

const palette=new Map(Object.entries({
  preto:'#101010',marrom:'#69381f','marrom claro':'#a66b42','marrom escuro':'#43251b',
  castanho:'#784328',azul:'#2854ab',verde:'#23704b',roxo:'#744097',rosa:'#dc709b',
  vermelho:'#be3030',branco:'#fff',cinza:'#808080'
}));

export const colorOptions=Array.from(palette,([name,color])=>({
  name:name[0].toUpperCase()+name.slice(1),color
}));

export function serviceColors(value){
  return value.split(/[,;/]|\s+e\s+/i).map(name=>name.trim()).filter(Boolean).map(name=>({
    name,color:palette.get(name.toLowerCase()) || (/^#[0-9a-f]{6}$/i.test(name)?name:null)
  }));
}
