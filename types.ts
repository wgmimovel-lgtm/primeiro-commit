
export enum PropertyType {
  APARTMENT = 'Apartamento',
  HOUSE = 'Casa',
  PENTHOUSE = 'Cobertura',
  LAND = 'Terreno',
  COMMERCIAL = 'Comercial',
}

export type PropertyStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'INACTIVE';

export interface Property {
  id: string;
  type: PropertyType;
  region: string;
  condoName: string;
  bedrooms: number;
  area: number; // m²
  price?: number;
  condoFee?: number; // Valor do Condomínio
  iptu?: number;     // Valor do IPTU (mensal ou anual, geralmente anual dividido ou cota única, trataremos como valor monetário genérico)
  videoUrl?: string; // YouTube link
  description: string;
  ownerName: string;
  ownerPhone: string;
  images: string[]; // URLs
  isFeatured?: boolean; // Highlights
  status: PropertyStatus; // Workflow status
  createdAt: number;
}

export interface BuyerInterest {
  id: string;
  type: PropertyType;
  region: string;
  minBedrooms: number;
  minArea: number;
  maxPrice?: number; // budget
  characteristics?: string; // specific needs
  buyerName: string;
  buyerPhone: string;
  status?: 'NEW' | 'CONTACTED'; 
  notes?: string; 
  createdAt: number;
  // Fields for Partner Request
  isPartnerRequest?: boolean;
  creci?: string;
  email?: string;
}

export interface LeadMatch {
  id: string;
  propertyId: string;
  buyerId: string; 
  buyerName: string;
  buyerContact: string;
  status: 'PENDING' | 'CONTACTED' | 'CLOSED';
  notes?: string;
  createdAt: number;
}

export type UserRole = 'ADMIN' | 'MANAGER' | 'PARTNER';

export interface User {
  id: string;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  createdAt: number;
  // Partner specific fields
  creci?: string;
  phone?: string;
}

export interface StorageData {
  properties: Property[];
  interests: BuyerInterest[];
  matches: LeadMatch[];
  users: User[];
}
