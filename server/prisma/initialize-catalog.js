import { prisma } from '../src/db.js';
import { seedCatalog } from './salon-catalog.js';

try {
  await prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(5241, 1)`;
    if (await tx.professional.count() || await tx.booking.count()) return;
    // Only bootstrap the public rows inserted by the catalog migrations.
    const rows = await tx.service.findMany({select:{name:true,category:true,active:true,managerOnly:true}});
    const initialNames = ['Limpeza de pele','Remoção da extensão','Efeito Gringo','Design com tintura','Depilação do buço'];
    if (rows.some(s => !s.active || s.managerOnly || !initialNames.includes(s.name))) return;
    if (!rows.some(s => s.name === 'Limpeza de pele' && s.category === 'Facial') ||
        !rows.some(s => s.name === 'Remoção da extensão' && s.category === 'Cílios')) return;
    await seedCatalog(tx);
    console.log('Catálogo inicial e profissionais cadastrados.');
  }, {timeout:60000});
} finally {
  await prisma.$disconnect();
}
