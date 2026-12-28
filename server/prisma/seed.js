import {seedManager} from './manager.js';
﻿import {seedCatalog} from './salon-catalog.js';
import 'dotenv/config';
import { prisma } from '../src/db.js';
import { hashPassword } from '../src/password.js';
import { salonHours } from '../src/scheduling.js';
async function seed() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password || password.length < 12 || password.length > 256) {
    throw new Error('Configure ADMIN_EMAIL e ADMIN_PASSWORD (12 a 256 caracteres) no server/.env.');
  }
  await prisma.$transaction(async tx => {
    await tx.salon.upsert({ where: { id: 1 }, update: {}, create: { id: 1, address:"R. Belém, 971 – Nova Estação, Rio Branco – AC", whatsapp:"68984066053", hours: Object.fromEntries(Object.entries(salonHours).map(([day,h])=>[day,h && {...h,close:day==="6"?1080:1050}])) } });
    await seedCatalog(tx);
    await seedManager(tx);
    await tx.user.upsert({ where: { email }, update: {}, create: { email, name: 'adminsmoli', passwordHash: await hashPassword(password), role: 'ROOT' } });
  });
  console.log('Seed concluído. Dados existentes e senhas anteriores preservados.');
}
seed().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => prisma.$disconnect());




