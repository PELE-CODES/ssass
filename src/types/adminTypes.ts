export interface UserForAdmin {
  id: number;
  name: string;
  email: string;
  username?: string;
  avatar?: string;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  isActive: boolean;
  loginAttempts: number;
  lockUntil?: Date;
  createdAt: Date;
  updatedAt: Date;
  lastLogin?: Date;
}

export interface PaginationParams {
  page: number;
  limit: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  status?: 'active' | 'inactive' | 'locked';
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface AdminStats {
  totalUsers: number;
  activeUsers: number;
  newUsersToday: number;
  newUsersThisWeek: number;
  usersWith2FA: number;
  lockedAccounts: number;
  avgLoginPerDay: number;
}

export interface AdminAuditLog {
  id: number;
  userId: number;
  action: string;
  ipAddress?: string;
  userAgent?: string;
  details?: any;
  createdAt: Date;
}