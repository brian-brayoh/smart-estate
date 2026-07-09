import { prisma } from './prisma'
import { JwtPayload } from '../types'

export async function resolveEstateScope(user: JwtPayload): Promise<number | null> {
  if (user.role === 'SUPER_ADMIN') return null

  console.log('[estateScope] userId:', user.userId, '| role:', user.role)

  const userWithEstate = await prisma.user.findUnique({
    where: { id: user.userId },
    select: { estate: { select: { id: true } } },
  })

  console.log('[estateScope] result:', JSON.stringify(userWithEstate))

  if (!userWithEstate?.estate) {
    throw new Error('Manager is not assigned to any estate')
  }

  return userWithEstate.estate.id
}