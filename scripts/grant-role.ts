// Run on the server to create the first superadmin:  npm run admin:grant -- you@example.com SUPERADMIN
import { PrismaClient, Role } from '@prisma/client';
const db = new PrismaClient();
const [email, role = 'SUPERADMIN'] = process.argv.slice(2);
if (!email || !(role in Role)) { console.error('Usage: npm run admin:grant -- <email> <USER|MODERATOR|ADMIN|SUPERADMIN>'); process.exit(1); }
const user = await db.user.update({ where: { email: email.toLowerCase() }, data: { role: role as Role } });
await db.auditLog.create({ data: { action: 'user.role.cli', targetId: user.id, detail: role } });
console.log(`${user.email} is now ${role}`);
await db.$disconnect();
