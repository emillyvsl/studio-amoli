import {hashPassword} from '../src/password.js';

export async function seedManager(tx) {
  const password=process.env.ANDRESSA_PASSWORD;
  if(!password)return;
  const email='andressa@studio-amoli.invalid';
  const person=await tx.professional.findUnique({where:{email}});
  if(!person || person.userId || person.name!=='Andressa')return;
  if(password.length<12 || password.length>256)throw new Error('Confira a senha inicial da gestora.');
  await tx.professional.update({
    where:{id:person.id,user:{is:null}},
    data:{user:{create:{email,name:person.name,role:'MANAGER',passwordHash:await hashPassword(password)}}}
  });
}
