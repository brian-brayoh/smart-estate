import { Role } from '@prisma/client'
import { Request } from 'express'

export interface JwtPayload {
  userId: number
  role: Role
  email: string
}

export interface AuthRequest extends Request {
  user?: JwtPayload
}
