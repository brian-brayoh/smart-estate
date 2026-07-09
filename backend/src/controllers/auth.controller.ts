import { Request, Response } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { z } from 'zod'
import { prisma } from '../lib/prisma'

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
})

export async function login(req: Request, res: Response) {
  const parsed = loginSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ message: 'Invalid input', errors: parsed.error.flatten() })
  }

  const { email, password } = parsed.data

  const user = await prisma.user.findUnique({ where: { email } })
  if (!user) {
    return res.status(401).json({ message: 'Invalid email or password' })
  }

  const valid = await bcrypt.compare(password, user.password)
  if (!valid) {
    return res.status(401).json({ message: 'Invalid email or password' })
  }

  const token = jwt.sign(
    { userId: user.id, role: user.role, email: user.email },
    process.env.JWT_SECRET!,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  )

  return res.json({
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  })
}

export async function me(req: Request & { user?: any }, res: Response) {
  const user = await prisma.user.findUnique({
    where: { id: req.user.userId },
    select: { id: true, name: true, email: true, role: true },
  })
  if (!user) return res.status(404).json({ message: 'User not found' })
  return res.json(user)
}

export async function myEstate(req: Request & { user?: any }, res: Response) {
  const user = await prisma.user.findUnique({
    where: { id: req.user.userId },
    select: {
      estate: {
        select: {
          id: true, name: true, location: true,
          houses: { select: { id: true, status: true } },
        },
      },
    },
  })
  if (!user?.estate) return res.status(404).json({ message: 'No estate assigned' })
  return res.json(user.estate)
}

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters'),
  confirmPassword: z.string().min(1, 'Please confirm your new password'),
}).refine(data => data.newPassword === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
})

export async function changePassword(req: Request & { user?: any }, res: Response) {
  const parsed = changePasswordSchema.safeParse(req.body)
  if (!parsed.success) {
    const firstError = Object.values(parsed.error.flatten().fieldErrors)[0]?.[0]
      || parsed.error.flatten().formErrors[0]
      || 'Invalid input'
    return res.status(400).json({ message: firstError })
  }

  const { currentPassword, newPassword } = parsed.data

  const user = await prisma.user.findUnique({ where: { id: req.user.userId } })
  if (!user) return res.status(404).json({ message: 'User not found' })

  const valid = await bcrypt.compare(currentPassword, user.password)
  if (!valid) return res.status(400).json({ message: 'Current password is incorrect' })

  if (currentPassword === newPassword) {
    return res.status(400).json({ message: 'New password must be different from current password' })
  }

  const hashed = await bcrypt.hash(newPassword, 10)
  await prisma.user.update({
    where: { id: req.user.userId },
    data: { password: hashed },
  })

  return res.json({ message: 'Password changed successfully' })
}

const updateEmailSchema = z.object({
  newEmail: z.string().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required to confirm this change'),
})

export async function updateEmail(req: Request & { user?: any }, res: Response) {
  const parsed = updateEmailSchema.safeParse(req.body)
  if (!parsed.success) {
    const firstError = Object.values(parsed.error.flatten().fieldErrors)[0]?.[0] || 'Invalid input'
    return res.status(400).json({ message: firstError })
  }

  const { newEmail, password } = parsed.data

  const user = await prisma.user.findUnique({ where: { id: req.user.userId } })
  if (!user) return res.status(404).json({ message: 'User not found' })

  // Confirm identity with password
  const valid = await bcrypt.compare(password, user.password)
  if (!valid) return res.status(400).json({ message: 'Incorrect password' })

  // Check the new email isn't already taken
  if (newEmail === user.email) {
    return res.status(400).json({ message: 'New email must be different from your current email' })
  }

  const existing = await prisma.user.findUnique({ where: { email: newEmail } })
  if (existing) return res.status(400).json({ message: 'That email address is already in use' })

  await prisma.user.update({
    where: { id: req.user.userId },
    data: { email: newEmail },
  })

  // Issue a fresh token with the updated email
  const token = jwt.sign(
    { userId: user.id, role: user.role, email: newEmail },
    process.env.JWT_SECRET!,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  )

  return res.json({
    message: 'Email updated successfully',
    token,
    user: { id: user.id, name: user.name, email: newEmail, role: user.role },
  })
}
