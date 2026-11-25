import type { User, UserRole } from '../../auth/data-access/auth.models';
export type { User, UserRole };

export type OrderStatus = 'received' | 'preparing' | 'ready' | 'delivering' | 'delivered';
export type StatusPedidoApi =
  | 'RECEBIDO'
  | 'EM_PREPARO'
  | 'PRONTO_ENTREGA'
  | 'SAIU_ENTREGA'
  | 'ENTREGUE'
  | 'CANCELADO';
export type InsumoUnit = 'g' | 'kg' | 'ml' | 'l' | 'un' | 'fatia' | 'folha' | 'colher' | 'porção';
export type PaymentMethod = 'pix' | 'credit_card' | 'debit_card' | 'meal_voucher' | 'cash';
export type CouponType = 'percentage' | 'fixed' | 'shipping' | 'inactive';

export interface EnderecoEntregaApiDTO {
  rotulo: string | null;
  rua: string;
  numero: string;
  complemento: string | null;
  bairro: string;
  cidade: string;
  cep: string;
}

export interface ItemPedidoResponseDTO {
  nomeProduto: string;
  precoUnitario: number;
  quantidade: number;
  subtotal: number;
  produtoId: number;
  imagem: string | null;
  selecoesCombo: SelecaoComboResponseDTO[];
}

export interface SelecaoComboResponseDTO {
  slotId: string;
  slotNome: string;
  produtoId: number;
  nomeProduto: string;
}

export interface SelecaoCombo {
  slotId: string;
  slotName: string;
  productId: string;
  name: string;
}

export interface PedidoResponseDTO {
  id: number;
  clienteId: number;
  clienteNome: string;
  motoboyId: number | null;
  motoboyNome: string | null;
  status: StatusPedidoApi;
  metodoPagamento: PaymentMethod;
  enderecoEntrega: EnderecoEntregaApiDTO;
  itens: ItemPedidoResponseDTO[];
  subtotal: number;
  taxaEntrega: number;
  desconto: number;
  cupomCodigo: string | null;
  total: number;
  observacoes: string | null;
  criadoEm: string;
  atualizadoEm: string;
  codigoEntrega: string | null;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
}

export interface ComboSlot {
  id: string;
  name: string;
  type: 'fixed' | 'selectable';
  products: string[];
  allowSwap?: boolean;
}

export interface Product {
  id: string;
  name: string;
  internalName?: string;
  description: string;
  image: string;
  price: number;
  category: string;
  available: boolean;
  prepTime: number;
  featured?: boolean;
  desiredMargin?: number;
  isCombo?: boolean;
  comboSlots?: ComboSlot[];
  allergens?: string[];
}

export interface Address {
  id: string;
  label: string;
  street: string;
  number: string;
  complement?: string;
  neighborhood: string;
  city: string;
  zipCode: string;
}

export interface CartItem {
  productId: string;
  name: string;
  quantity: number;
  price: number;
  image: string;
  subItems?: SelecaoCombo[];
}

export interface Order {
  id: string;
  customerId: string;
  items: CartItem[];
  totalAmount?: number;
  deliveryFee: number;
  discount?: number;
  address?: Address;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  createdAt: Date;
  updatedAt?: Date;
  deliveryCode?: string;
  motoboyId?: string;
  notes?: string;
  addressNotes?: string;
  customerName?: string;
  customerPhone?: string;
  subtotal?: number;
  total?: number;
  reviewId?: string;
  deliveryAddress?: Address;
  motoboyName?: string;
  couponCode?: string;
}

export interface Coupon {
  id: string;
  code: string;
  type: CouponType;
  value: number;
  active: boolean;
  expirationDate?: Date;
  minOrderValue?: number;
  usageLimit?: number;
  usedCount: number;
  totalSalesVolume: number;
  restrictedCategories?: string[];
}

export interface Review {
  id: string;
  orderId: string;
  stars: number;
  comment?: string;
  createdAt: Date;
  customerId: string;
  customerName: string;
}

// Allergens
export const ALLERGEN_TYPES = [
  'Glúten', 'Soja', 'Nozes', 'Ovo', 'Peixe', 'Crustáceos', 'Leite'
] as const;

export interface Insumo {
  id: string;
  name: string;
  unit: string;
  category: string;
  observations?: string;
  allergens?: string[];
  // Unified stock properties
  currentQuantity?: number;
  maxCapacity?: number;
  minAlert?: number;
  yieldRule?: any;
}

export interface PriceRecord {
  id: string;
  insumoId: string;
  supplierId: string;
  value: number;
  date: Date;
  observation?: string;
}

export interface Supplier {
  id: string;
  name: string;
  cnpj?: string;
  phone: string;
  email: string;
  address: string;
}

export type PlateOfDayConfig = Record<number, string>;

export interface RestaurantInfo {
  name: string;
  tagline: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  city: string;
  deliveryFee: number;
  deliveryTime: string;
  minOrder: number;
  instagram: string;
  website: string;
  priceValidityDays: number;
}

export type StockItem = Insumo;

export interface StockMovement {
  id: string;
  stockItemId: string;
  type: string;
  quantity: number;
  userId: string;
  userName: string;
  timestamp: Date;
  notes?: string;
  orderId?: string;
}

export interface TechnicalSheetIngredient {
  id: string;
  insumoId: string;
  quantity: number;
  unit: string;
  supplierId?: string;
  stockItemId?: string;
}

export interface TechnicalSheet {
  id: string;
  productId: string;
  internalName: string;
  desiredMargin: number;
  ingredients: TechnicalSheetIngredient[];
}
