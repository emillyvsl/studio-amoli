import { hashPassword } from './password.js';

export async function initializeAdmin(db, env = process.env) {
  const email = env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = env.ADMIN_PASSWORD;
  return db.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(5241, 2)`;
    const existing = email && await tx.user.findUnique({
      where: { email }, select: { role: true, active: true }
    });
    if (existing) {
      if (!existing.active || !['ROOT','ADMIN'].includes(existing.role)) {
        return 'ADMIN_EMAIL pertence a uma conta inativa ou sem perfil de administrador. Nenhuma alteração realizada.';
      }
      return 'Administrador já cadastrado. A senha do banco foi preservada.';
    }
    if (await tx.user.count({where:{role:{in:['ROOT','ADMIN']}}})) {
      return 'Já existe administrador no banco. Nenhuma conta adicional criada.';
    }
    if (!email || email === 'adminsmoli' || email.length > 254 || !password || password.length < 12 || password.length > 256) {
      return 'Administrador ausente. Configure ADMIN_EMAIL com o e-mail de acesso e ADMIN_PASSWORD com 12 a 256 caracteres no backend.';
    }
    await tx.user.create({ data: {
      email, name:'adminsmoli', role:'ROOT', passwordHash:await hashPassword(password)
    } });
    return 'Administrador inicial criado. Entre com o e-mail configurado em ADMIN_EMAIL.';
  });
}
