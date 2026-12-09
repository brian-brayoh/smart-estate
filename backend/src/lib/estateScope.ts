import { prisma } from './prisma'
import { JwtPayload } from '../types'

/**
 * Returns the estate a user is limited to, or null for SUPER_ADMIN (all estates).
 *
 *  - MANAGER            → the estate they manage (Estate.managerId)
 *  - GUARD / CARETAKER  → the estate they are staff at (User.staffEstateId)
 *  - TENANT             → the estate of the house they live in
 *
 * Throws if the user is not attached to any estate.
 */
export async function resolveEstateScope(user: JwtPayload): Promise<number | null> {
  if (user.role === 'SUPER_ADMIN') return null

  const record = await prisma.user.findUnique({
    where: { id: user.userId },
    select: {
      estate: { select: { id: true } },
      staffEstateId: true,
      tenant: { select: { house: { select: { estateId: true } } } },
    },
  })

  let estateId: number | null | undefined
  switch (user.role) {
    case 'MANAGER':
      estateId = record?.estate?.id ?? record?.staffEstateId
      break
    case 'GUARD':
    case 'CARETAKER':
      estateId = record?.staffEstateId
      break
    case 'TENANT':
      estateId = record?.tenant?.house.estateId
      break
  }

  if (!estateId) {
    throw new Error(
      user.role === 'MANAGER'
        ? 'Manager is not assigned to any estate'
        : 'Your account is not linked to an estate. Ask your estate manager to add you.'
    )
  }
  return estateId
}
