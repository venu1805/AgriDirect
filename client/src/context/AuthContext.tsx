import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiFetch, getToken, setToken } from '../lib/api';

export type UserRole = 'FARMER' | 'BUYER' | 'ADMIN' | 'LOGISTICS' | 'DRIVER';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  isVerified: boolean;
  language: string;
  farmerProfile?: {
    id: string;
    farmName: string;
    farmLocation: string;
    district: string;
    state: string;
    farmSizeAcres: number;
    mainCrops: string;
    yearsExperience: number;
    verificationStatus: string;
    bio?: string;
    farmPassport?: { passportCode: string; qrCodeDataUrl: string };
  };
  companyProfile?: {
    id: string;
    companyName: string;
    contactPerson: string;
    industry: string;
    businessLocation: string;
    district: string;
    state: string;
    procurementCategories: string;
    expectedMonthlyQtyKg: number;
    verificationStatus: string;
    gstNumber?: string;
  };
  logisticsProfile?: {
    id: string;
    companyName: string;
    contactPerson: string;
    serviceAreas: string;
    vehicleTypes: string;
    capacityKg: number;
    verificationStatus: string;
  };
  driverProfile?: {
    id: string;
    fullName: string;
    mobileNumber: string;
    licenceNumber: string;
    licenceExpiry: string;
    profilePhotoUrl?: string | null;
    verificationStatus: string;
    isAvailable: boolean;
    currentLat: number;
    currentLng: number;
    totalEarnings: number;
    completedTrips: number;
    rating: number;
    vehicles?: Array<{
      id: string;
      vehicleNumber: string;
      vehicleType: string;
      vehicleCategory: string;
      capacityKg: number;
      hasColdStorage: boolean;
      status: string;
    }>;
  };
  reputationRecord?: {
    overallScore: number;
    fulfilmentRate: number;
    qualityConsistency: number;
    paymentReliability: number;
    completedOrders: number;
  };
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await apiFetch<{ user: AuthUser }>('/auth/me');
      setUser(data.user);
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const login = async (email: string, password: string) => {
    const data = await apiFetch<{ token: string; user: AuthUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setToken(data.token);
    await refreshUser();
    return data.user;
  };

  const logout = () => {
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
