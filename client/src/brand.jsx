import React from 'react';
export default function Brand({subtitle='Studio Amoli'}){
  return <a className="glam-brand image-brand" href="/" aria-label={`Studio Amoli, início · ${subtitle}`}><img className="brand-logo-image" src="/images/logo-transparente.png" alt="Studio Amoli — Studio de Cílios"/></a>;
}

