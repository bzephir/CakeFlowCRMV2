import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from 'react';
import { Inquiry, InquiryAction, InquiryStatus } from '../types';
import { useAuth } from './AuthContext';
import { useToast } from '../components/ToastProvider';
import {
  appendInquiryAction,
  createInquiry as persistInquiry,
  deleteInquiry as removeInquiry,
  getInquiry as fetchInquiryById,
  listInquiries,
  updateInquiryStatus,
} from '../services/inquiryService';

interface InquiryContextType {
  inquiries: Inquiry[];
  newInquiriesCount: number;
  loading: boolean;
  error: string | null;
  
  // Actions
  addInquiry: (inquiry: Omit<Inquiry, 'id' | 'submittedAt' | 'lastUpdated' | 'actions'>) => void;
  updateInquiry: (id: string, updates: Partial<Inquiry>) => void;
  markAsOpened: (id: string) => void;
  addAction: (inquiryId: string, action: Omit<InquiryAction, 'id' | 'performedAt'>) => void;
  deleteInquiry: (id: string) => void;
  
  // Getters
  getInquiryById: (id: string) => Inquiry | undefined;
  getInquiriesByStatus: (status: string) => Inquiry[];
  getInquiriesByType: (type: 'celebration' | 'wedding' | 'corporate') => Inquiry[];
}

function getOperationErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string') {
    const code = 'code' in error && typeof error.code === 'string' ? ` (${error.code})` : '';
    return `${error.message}${code}`;
  }
  return 'The inquiry change could not be saved.';
}

const InquiryContext = createContext<InquiryContextType | undefined>(undefined);

export const useInquiryContext = () => {
  const context = useContext(InquiryContext);
  if (context === undefined) {
    throw new Error('useInquiryContext must be used within an InquiryProvider');
  }
  return context;
};

interface InquiryProviderProps {
  children: ReactNode;
}

export const InquiryProvider: React.FC<InquiryProviderProps> = ({ children }) => {
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { isStaff, loading: authLoading } = useAuth();
  const { showToast } = useToast();

  useEffect(() => {
    let active = true;
    if (authLoading) {
      setLoading(true);
      return () => { active = false; };
    }
    if (!isStaff) {
      setInquiries([]);
      setLoading(false);
      setError(null);
      return () => { active = false; };
    }

    setLoading(true);
    setError(null);
    void listInquiries().then(data => {
      if (active) setInquiries(data);
    }).catch(loadError => {
      if (active) setError(loadError instanceof Error ? loadError.message : 'Failed to load inquiries.');
    }).finally(() => {
      if (active) setLoading(false);
    });

    return () => { active = false; };
  }, [authLoading, isStaff]);

  const refreshInquiries = useCallback(async () => {
    try {
      const data = await listInquiries();
      setInquiries(data);
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Failed to refresh inquiries.');
    }
  }, []);

  const withErrorState = useCallback((operation: () => Promise<void>) => {
    void operation().catch(operationError => {
      const message = getOperationErrorMessage(operationError);
      showToast(message, 'error');
      void refreshInquiries().finally(() => setError(message));
    });
  }, [refreshInquiries, showToast]);

  const newInquiriesCount = inquiries.filter(inquiry => inquiry.status === 'new').length;

  const addInquiry = useCallback((inquiryData: Omit<Inquiry, 'id' | 'submittedAt' | 'lastUpdated' | 'actions'>) => {
    withErrorState(async () => {
      await persistInquiry({
        firstName: inquiryData.firstName,
        lastName: inquiryData.lastName,
        email: inquiryData.email,
        phone: inquiryData.phone,
        type: inquiryData.type,
        eventDate: inquiryData.eventDate,
        fulfillmentType: inquiryData.fulfillmentType,
        pickupTime: inquiryData.pickupTime,
        deliveryTime: inquiryData.deliveryTime,
        eventTime: inquiryData.eventTime,
        occasion: inquiryData.occasion,
        venue: inquiryData.venue,
        address: inquiryData.address,
        guestCount: inquiryData.guestCount,
        budget: inquiryData.budget,
        theme: inquiryData.theme,
        colors: inquiryData.colors,
        tasting: inquiryData.tasting,
        referral: inquiryData.referral,
        dietaryNotes: inquiryData.dietaryNotes,
        additionalNotes: inquiryData.additionalNotes,
        source: inquiryData.source,
        answers: inquiryData.answers,
        items: inquiryData.items?.map(item => ({
          serviceName: item.serviceName,
          description: item.description,
          quantity: item.quantity,
        })),
      });
      await refreshInquiries();
      showToast('Inquiry saved as new.');
    });
  }, [refreshInquiries, showToast, withErrorState]);

  const updateInquiry = useCallback((id: string, updates: Partial<Inquiry>) => {
    if (updates.status) {
      const status = updates.status as InquiryStatus;
      const current = inquiries.find(inquiry => inquiry.id === id);
      if (current) {
        setInquiries(previous => previous.map(inquiry => inquiry.id === id
          ? { ...inquiry, status, lastUpdated: new Date().toISOString() }
          : inquiry));
      }
      withErrorState(async () => {
        await updateInquiryStatus(id, status);
        await refreshInquiries();
        showToast('Inquiry status updated.');
      });
    }
  }, [inquiries, refreshInquiries, showToast, withErrorState]);

  const markAsOpened = useCallback((id: string) => {
    const inquiry = inquiries.find(item => item.id === id);
    if (inquiry) {
      if (inquiry.status === 'new') updateInquiry(id, { status: 'in_review' });
      return;
    }

    withErrorState(async () => {
      const loadedInquiry = await fetchInquiryById(id);
      if (loadedInquiry.status === 'new') {
        await updateInquiryStatus(id, 'in_review');
      }
      await refreshInquiries();
    });
  }, [inquiries, refreshInquiries, updateInquiry, withErrorState]);

  const addAction = useCallback((inquiryId: string, actionData: Omit<InquiryAction, 'id' | 'performedAt'>) => {
    const action: InquiryAction = {
      ...actionData,
      id: crypto.randomUUID(),
      performedAt: new Date().toISOString(),
    };
    setInquiries(previous => previous.map(inquiry => inquiry.id === inquiryId
      ? { ...inquiry, actions: [...inquiry.actions, action] }
      : inquiry));
    withErrorState(async () => {
      await appendInquiryAction(inquiryId, action);
      await refreshInquiries();
      showToast('Inquiry note saved.');
    });
  }, [refreshInquiries, showToast, withErrorState]);

  const deleteInquiry = useCallback((id: string) => {
    withErrorState(async () => {
      await removeInquiry(id);
      setInquiries(previous => previous.filter(inquiry => inquiry.id !== id));
      showToast('Inquiry deleted.');
    });
  }, [showToast, withErrorState]);

  const getInquiryById = useCallback((id: string): Inquiry | undefined => inquiries.find(inquiry => inquiry.id === id), [inquiries]);
  const getInquiriesByStatus = useCallback((status: string): Inquiry[] => inquiries.filter(inquiry => inquiry.status === status), [inquiries]);
  const getInquiriesByType = useCallback((type: 'celebration' | 'wedding' | 'corporate'): Inquiry[] => inquiries.filter(inquiry => inquiry.type === type), [inquiries]);

  const contextValue: InquiryContextType = useMemo(() => ({
    inquiries,
    newInquiriesCount,
    loading,
    error,
    addInquiry,
    updateInquiry,
    markAsOpened,
    addAction,
    deleteInquiry,
    getInquiryById,
    getInquiriesByStatus,
    getInquiriesByType,
  }), [
    inquiries, newInquiriesCount, loading, error, addInquiry, updateInquiry,
    markAsOpened, addAction, deleteInquiry, getInquiryById, getInquiriesByStatus,
    getInquiriesByType,
  ]);

  return (
    <InquiryContext.Provider value={contextValue}>
      {children}
    </InquiryContext.Provider>
  );
};