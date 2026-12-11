export interface User {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'staff' | 'client';
  avatar?: string;
}

export interface Customer {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  birthday?: string;
  anniversary?: string;
  totalOrders: number;
  totalSpent: number;
  lastOrderDate?: string;
  status: 'active' | 'inactive';
  address1?: string;
  address2?: string;
  city?: string;
  state?: string;
  zip?: string;
  avatar?: null;
  notes?: string;
  tags?: string[];
}

export interface Order {
  id: string;
  customer?: string;
  email?: string;
  fulfillmentType: 'pickup' | 'delivery';
  pickupOrDeliveryDate?: string;
  pickupWindow?: string;
  dueDate?: string;
  deliveryAddress?: string;
  deliveryCity?: string;
  deliveryState?: string;
  deliveryZip?: string;
  pickupTime?: string;
  deliveryTime?: string;
  customerId: string;
  customerName: string;
  eventDate: string;
  eventType: string;
  status: 'inquiry' | 'quoted' | 'confirmed' | 'in-production' | 'completed' | 'cancelled';
  items: string[];
  subtotal: number;
  tax: number;
  total: number;
  deposited?: number;
  balance?: number;
  depositPaid: number;
  createdAt: string;
}

export interface OrderItem {
  id: string;
  name: string;
  quantity: number;
  price: number;
  total: number;
}

export interface Payment {
  id: string;
  date:string;
  amount: number;
  method: string;
  reference?: string; //e.g., transaction ID
}

export interface OrderAction {
  id: string;
  type: 'status_change' | 'note_added' | 'email_sent' | 'call_made' | 'payment_received' | 'quote_sent';
  description:string; 
  performedBy: string;
  performedAt: string;
  details?: {
    previousStatus?: string;
    newStatus?: string;
    emailSubject?: string;
    callDuration?: number;
    quoteId?: string;
    amount?: number; // For payment_received
    method?: string; // For payment_received
    reference?: string; // For payment_received
    notes?: string;
    };
}

export interface Quote {
  id: string;
  jobBase?: string;
  inquiryNumber?: string;
  inquiryId?: string;
  customerId?: string;
  quoteNumber?: string;
  eventType: string;
  eventTime?: string;
  fulfillmentType: 'pickup' | 'delivery';
  pickupTime?: string;
  deliveryTime?: string;
  eventDate: string;
  dueDate?: string;
  status: 'approved' | 'sent' | 'draft' | 'declined' | 'expired';
  total: number;
  createdAt: string;
  expiryDate: string;
}

export type InquiryStatus = 'new' | 'in_review' | 'quoted' | 'booked' | 'declined';

export interface InquiryItem {
  id: string;
  inquiryId?: string;
  serviceName: string;
  description: string;
  quantity: number;
}

export interface InquiryFile {
  id: string;
  inquiryId?: string;
  storagePath: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

export interface CustomerRecord {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address?: string;
  city?: string;
  state?: string;
  zip?: string;
  createdAt: string;
  updatedAt: string;
}

export interface QuoteItem {
  id: string;
  quoteId: string;
  name: string;
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface InvoiceItem {
  id: string;
  name: string;
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface Payment {
  id: string;
  date: string;
  amount: number;
  method: string;
  reference?: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  orderId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address1?: string;
  address2?: string;
  city?: string;
  state?: string;
  zip?: string;
  eventType: string;
  eventName?: string;
  eventDate: string;
  eventTime?: string;
  guestCount?: number;
  fulfillmentType: 'pickup' | 'delivery';
  pickupTime?: string;
  deliveryTime?: string;
  venue?: string;
  items: InvoiceItem[];
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  payments: Payment[];
  amountPaid: number;
  balance: number;
  nextPaymentDueDate?: string;
  status: 'paid' | 'deposit_paid' | 'partial' | 'pending' | 'overdue' | 'draft';
  issueDate: string;
  dueDate: string;
  notes?: string;
  internalNotes?: string;
  termsConditions?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Communication {
  id: string;
  type: 'email' | 'phone';
  subject: string;
  date: string;
  status: 'sent' | 'completed';
  preview: string;
}

export interface File {
  id: string;
  name: string;
  type: string;
  size: string;
  uploadDate: string;
  uploadedBy: string;
}

export interface Event {
  id: string;
  title: string;
  date: string;
  time: string;
  type: string;
  status: string;
}


// Comprehensive Inquiry Interface
export interface Inquiry {
  id: string;
  inquiryNumber?: string;
  jobBase?: string;
  shopId?: string;
  customerId?: string;
  type: 'celebration' | 'wedding' | 'corporate';
  status: InquiryStatus;
  source?: string;
  eventType?: string;
  
  // Common fields across all inquiry types
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  eventDate: string;
  fulfillmentType: 'pickup' | 'delivery';
  pickupTime?: string;
  deliveryTime?: string;
  eventTime?: string;
  occasion?: string;
  venue?: string;
  address?: string;
  guestCount?: number;
  budget?: string;
  theme?: string;
  colors?: string;
  tasting?: boolean;
  referral?: string;
  dietaryNotes?: string;
  hearAboutUs?: string;
  additionalNotes?: string;
  answers?: Record<string, unknown>;
  items?: InquiryItem[];
  files?: InquiryFile[];
  
  // Type-specific details
  details: CelebrationInquiryDetails | WeddingInquiryDetails | CorporateInquiryDetails;
  
  // Metadata
  submittedAt: string;
  lastUpdated: string;
  assignedTo?: string;
  
  // Action history
  actions: InquiryAction[];
}

// Type-specific inquiry details
export interface CelebrationInquiryDetails {
  eventType: string;
  occasion: string;
  guestCount: string;
  services: string[];
  theme?: string;
  colors?: string;
  cakeTasting: boolean;
  Poc: string;
  inspirationPhotos?: string[];
}

export interface WeddingInquiryDetails {
  weddingDate: string;
  occasion?: string;
  venue?: string;
  weddingSize: 'intimate' | 'medium' | 'large';
  services: string[];
  cakeStyle?: string;
  flavors?: string[];
  dietaryRestrictions?: string[];
  deliverySetup: boolean;
  tastingRequested: boolean;
  budgetRange?: string;
  weddingPlanner?: {
    name: string;
    company: string;
    contact: string;
  };
}

export interface CorporateInquiryDetails {
  companyName: string;
  eventType: string;
  occasion: string;
  services: string[];
  recurring: boolean;
  frequency?: string;
  brandingRequired: boolean;
  deliveryAddress?: string;
  contactPerson: {
    name: string;
    title: string;
    department: string;
  };
  approvalProcess?: string;
  invoicingRequirements?: string;
}

// Inquiry action/timeline interface
export interface InquiryAction {
  id: string;
  type: 'status_change' | 'note_added' | 'email_sent' | 'call_made' | 'quote_sent' | 'meeting_scheduled';
  description: string;
  performedBy: string;
  performedAt: string;
  details?: {
    previousStatus?: string;
    newStatus?: string;
    emailSubject?: string;
    callDuration?: number;
    quoteId?: string;
    meetingDate?: string;
    notes?: string;
  };
}

// Updated InquiryForm interface to align with new Inquiry type
export interface InquiryForm {
  id: string;
  type: 'celebration' | 'wedding' | 'corporate';
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  eventDate: string;
  eventTime: string;
  occasion: string;
  services: string[];
  guestCount: number;
  theme: string;
  colors: string;
  budget: string;
  cakeTasting: boolean;
  hearAboutUs: string;
  inspirationPhotos: File[];
  submittedAt: string;
  status: InquiryStatus;
}

export interface QuoteAction {
  id: string;
  type: 'status_change' | 'note_added' | 'email_sent';
  description: string;
  performedBy: string;
  performedAt: string;
  details?: {
    previousStatus?: string;
    newStatus?: string;
    notes?: string;
  };
}

export type MaterialCategory =
  | 'Cake Boards'
  | 'Cake Boxes'
  | 'Cake Drums'
  | 'Cupcake Containers'
  | 'Decorations'
  | 'Toppers'
  | 'Wrapping Materials'
  | 'Straws'
  | 'Bags'
  | 'Miscellaneous';

export interface Material {
  id: string;
  name: string;
  category: MaterialCategory;
  unitQuantity: number;
  packageCost: number;
  costPerItem: number;
  pricePerItem: number;
  profitMargin: number;
  inventoryQuantity: number;
  totalItemsAvailable: number;
  reorderLevel: number;
  supplierId?: string;
  vendorId?: string;
  vendorName?: string;
  canLinkToRecipe: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export * from './package';