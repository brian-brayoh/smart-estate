export type Role = 'SUPER_ADMIN' | 'MANAGER' | 'TENANT' | 'GUARD'

export interface Manager {
  id: number
  name: string
  email: string
  role: 'MANAGER'
  createdAt: string
  estate?: { id: number; name: string; location: string } | null
}

export interface Estate {
  id: number
  name: string
  location: string
  managerId?: number | null
  manager?: { id: number; name: string; email: string } | null
  totalHouses: number
  occupiedHouses: number
  vacantHouses: number
  createdAt: string
}

export interface User {
  id: number
  name: string
  email: string
  role: Role
}

export interface House {
  id: number
  estateId: number
  houseNumber: string
  type: string
  rent: number
  status: 'OCCUPIED' | 'VACANT'
}

export interface Tenant {
  id: number
  userId: number
  houseId: number
  phone: string
  nationalId: string
  moveInDate: string
  moveOutDate?: string
  status: 'ACTIVE' | 'INACTIVE' | 'MOVED_OUT'
  user: User
  house: House
}

export interface RentPayment {
  id: number
  tenantId: number
  amount: number
  paymentDate: string
  monthPaid: string
  reference?: string
}

export interface RentStatus {
  monthlyRent: number
  paidThisMonth: number
  balance: number
  currentMonth: string
  history: RentPayment[]
}

export interface MaintenanceRequest {
  id: number
  tenantId: number
  houseId: number
  title: string
  description: string
  priority: 'LOW' | 'MEDIUM' | 'HIGH'
  status: 'PENDING' | 'ASSIGNED' | 'COMPLETED'
  createdAt: string
  house?: House
  tenant?: Tenant
}

export interface Visitor {
  id: number
  tenantId: number
  visitorName: string
  phone: string
  visitDate: string
  expectedTime: string
  status: 'EXPECTED' | 'CHECKED_IN' | 'CHECKED_OUT'
  checkIn?: string
  checkOut?: string
  tenant?: Tenant
}
