import { PrismaClient, Role } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  const hash = (pw: string) => bcrypt.hash(pw, 10)

  // Super Admin
  await prisma.user.upsert({
    where: { email: 'admin@smartestate.co.ke' },
    update: {},
    create: {
      name: 'System Admin',
      email: 'admin@smartestate.co.ke',
      password: await hash('admin123'),
      role: Role.SUPER_ADMIN,
    },
  })

  // Estate + Manager
  const manager = await prisma.user.upsert({
    where: { email: 'manager@smartestate.co.ke' },
    update: {},
    create: {
      name: 'Jane Wanjiku',
      email: 'manager@smartestate.co.ke',
      password: await hash('manager123'),
      role: Role.MANAGER,
    },
  })

  const estate = await prisma.estate.upsert({
    where: { managerId: manager.id },
    update: {},
    create: {
      name: 'Sunrise Estate',
      location: 'Kasarani, Nairobi',
      managerId: manager.id,
    },
  })

  // Houses
  const houseA101 = await prisma.house.upsert({
    where: { id: 1 },
    update: {},
    create: {
      estateId: estate.id,
      houseNumber: 'A101',
      type: '1 Bedroom',
      rent: 15000,
      status: 'VACANT',
    },
  })

  const houseA203 = await prisma.house.upsert({
    where: { id: 2 },
    update: {},
    create: {
      estateId: estate.id,
      houseNumber: 'A203',
      type: '2 Bedroom',
      rent: 18000,
      status: 'OCCUPIED',
    },
  })

  // Tenant
  const tenantUser = await prisma.user.upsert({
    where: { email: 'brian@example.com' },
    update: {},
    create: {
      name: 'Brian Otieno',
      email: 'brian@example.com',
      password: await hash('tenant123'),
      role: Role.TENANT,
    },
  })

  await prisma.tenant.upsert({
    where: { userId: tenantUser.id },
    update: {},
    create: {
      userId: tenantUser.id,
      houseId: houseA203.id,
      phone: '0712345678',
      nationalId: '12345678',
      moveInDate: new Date('2024-01-01'),
    },
  })

  // Guard
  await prisma.user.upsert({
    where: { email: 'guard@smartestate.co.ke' },
    update: { staffEstateId: estate.id },
    create: {
      name: 'Moses Kamau',
      email: 'guard@smartestate.co.ke',
      password: await hash('guard123'),
      role: Role.GUARD,
      staffEstateId: estate.id,
    },
  })

  console.log('✅ Seed complete')
  console.log('---')
  console.log('Demo accounts:')
  console.log('  admin@smartestate.co.ke   / admin123   (Super Admin)')
  console.log('  manager@smartestate.co.ke / manager123 (Manager)')
  console.log('  brian@example.com         / tenant123  (Tenant)')
  console.log('  guard@smartestate.co.ke   / guard123   (Guard)')
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
