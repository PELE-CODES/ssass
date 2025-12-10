export interface UserProfile {
  id: number;
  name: string;
  email: string;
  sobrenome: string;
  cpf: string;
  nascimento: Date;
  avatar?: string;
  username?: string;
  bio?: string;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface UpdateProfileData {
  name?: string;
  sobrenome?: string;
  avatar?: string;
  username?: string;
  bio?: string;
}

export interface UpdatePasswordData {
  name: boolean;
  username: boolean;
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface UserPreferences {
  theme: 'light' | 'dark' | 'auto';
  language: string;
  emailNotifications: boolean;
  pushNotifications: boolean;
  twoFactorEnabled: boolean;
}


export interface UserSession {
  id: string;
  ipAddress: string | null;
  userAgent: string | null;
  device: string | null;
  location: string | null;
  authMethod: string;
  createdAt: Date;
  expiresAt: Date;
  isActive: boolean;
}