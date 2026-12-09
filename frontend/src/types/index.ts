export type Role = 'SUPER_ADMIN' | 'MANAGER' | 'TENANT' | 'GUARD' | 'CARETAKER'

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
  method?: PaymentMethod
}

export type PaymentMethod = 'MANUAL' | 'MPESA_STK' | 'MPESA_PAYBILL'

export interface RentStatus {
  tenantId: number
  houseNumber: string
  phone: string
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

export type MpesaTxStatus = 'PENDING' | 'COMPLETED' | 'FAILED' | 'UNMATCHED'

export interface MpesaTransaction {
  id: number
  type: 'STK' | 'C2B'
  status: MpesaTxStatus
  tenantId?: number | null
  phone: string
  amount: number
  accountRef: string
  monthPaid: string
  mpesaReceipt?: string | null
  payerName?: string | null
  resultDesc?: string | null
  createdAt: string
  tenant?: { id: number; user: { name: string }; house: { houseNumber: string } } | null
}

export interface StaffMember {
  id: number
  name: string
  email: string
  phone?: string | null
  role: 'GUARD' | 'CARETAKER'
  createdAt: string
  staffEstate?: { id: number; name: string } | null
}
