import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation, useParams } from 'react-router-dom';
import { useInquiryContext } from '../context/InquiryContext';
import Header from '../components/Header';
import Logo from '../components/Logo';
import VenueSelector from '../components/VenueSelector';
import { Venue } from '../types/venue';
import { Inquiry } from '../types';
import { mockProductsList } from '../data/mockData';
import { getInquiry, createInquiryFileSignedUrl } from '../services/inquiryService';
import { getQuote, getQuoteForInquiry } from '../services/jobService';
import { requireSupabase } from '../lib/supabase';
import { useToast } from '../components/ToastProvider';
import { 
  ArrowLeft,
  Plus,
  Trash2,
  User,
  FileText,
  Package,
  Mail,
  Download,
  Eye,
  Save,
  Send,
  X,
  Search,
  ChevronDown,
  Calculator,
  Truck,
  MessageSquare,
  Phone,
  MapPin
} from 'lucide-react';

interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  zip: string;
}

interface LineItem {
  id: string;
  name: string;
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

interface QuoteFormData {
  quoteNumber: string;
  type: Inquiry['type'];
  inquiryId: string;
  customerId: string;
  customerInfo: Customer | null;
  quoteDate: string;
  expirationDate: string;
  fulfillmentType: 'pickup' | 'delivery';
  pickupTime: string;
  deliveryTime: string;
  eventTime: string;
  eventDate: string;
  occasion: string;
  guestCount: number | '';
  budget: string;
  theme: string;
  colors: string;
  tasting: boolean;
  dietaryNotes: string;
  venueName: string;
  address: string;
  selectedVenue: Venue | null;
  poNumber: string;
  lineItems: LineItem[];
  subtotal: number;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  shippingFee: number;
  total: number;
  customerNotes: string;
  internalNotes: string;
  termsConditions: string;
}

const CreateQuote: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { id: routeQuoteId } = useParams<{ id: string }>();
  const { updateInquiry } = useInquiryContext();
  const { showToast } = useToast();
  const quoteNumber = location.state?.quoteNumber || '';
  const inquiryId: string | undefined = location.state?.inquiryId;
  const editQuoteId = location.pathname.endsWith('/edit') ? routeQuoteId : undefined;

  const [customers, setCustomers] = useState<Customer[]>([]);
  const products = mockProductsList;

  const [formData, setFormData] = useState<QuoteFormData>({
    quoteNumber,
    type: 'celebration',
    inquiryId: '',
    customerId: '',
    customerInfo: null,
    quoteDate: new Date().toISOString().split('T')[0],
    expirationDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 30 days from now
    fulfillmentType: 'pickup',
    pickupTime: '',
    deliveryTime: '',
    eventTime: '',
    eventDate: '',
    occasion: '',
    guestCount: '',
    budget: '',
    theme: '',
    colors: '',
    tasting: false,
    dietaryNotes: '',
    venueName: '',
    address: '',
    selectedVenue: null,
    poNumber: '',
    lineItems: [
      {
        id: '1',
        name: '',
        description: '',
        quantity: 1,
        unitPrice: 0,
        total: 0
      }
    ],
    subtotal: 0,
    discountType: 'percentage',
    discountValue: 0,
    discountAmount: 0,
    taxRate: 7.0, // 7% default tax rate
    taxAmount: 0,
    shippingFee: 0,
    total: 0,
    customerNotes: '',
    internalNotes: '',
    termsConditions: 'Payment terms: 50% deposit required to confirm order. Final payment due 14 days before event date. Cancellations within 30 days of event are subject to 50% fee.'
  });

  const [customerSearch, setCustomerSearch] = useState('');
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [addingCustomer, setAddingCustomer] = useState(false);
  const [newCustomerEmail, setNewCustomerEmail] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');
  const [newCustomerAddress, setNewCustomerAddress] = useState('');
  const [showProductDropdown, setShowProductDropdown] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showPreview, setShowPreview] = useState(false);
  const [inquiry, setInquiry] = useState<Inquiry | null>(null);
  const [inquiryLoading, setInquiryLoading] = useState(Boolean(inquiryId || editQuoteId));
  const [inquiryError, setInquiryError] = useState('');
  const [referenceFiles, setReferenceFiles] = useState<Array<{ name: string; mimeType: string; url: string }>>([]);
  const [saving, setSaving] = useState(false);
  const [existingQuoteId, setExistingQuoteId] = useState(editQuoteId || '');

  const populateQuoteForm = useCallback((loadedQuote: Awaited<ReturnType<typeof getQuote>>) => {
    const quoteCustomer: Customer = {
      id: loadedQuote.customer.id,
      name: loadedQuote.customer.name,
      email: loadedQuote.customer.email,
      phone: loadedQuote.customer.phone,
      address: loadedQuote.customer.address,
      city: loadedQuote.customer.city,
      state: loadedQuote.customer.state,
      zip: loadedQuote.customer.zip,
    };
    setExistingQuoteId(loadedQuote.id);
    setFormData(previous => ({
      ...previous,
      quoteNumber: loadedQuote.quoteNumber,
      type: loadedQuote.eventType as Inquiry['type'],
      inquiryId: loadedQuote.inquiryId || '',
      customerId: quoteCustomer.id,
      customerInfo: quoteCustomer,
      quoteDate: loadedQuote.issueDate,
      expirationDate: loadedQuote.expiryDate,
      fulfillmentType: loadedQuote.fulfillmentType,
      pickupTime: loadedQuote.pickupTime || '',
      deliveryTime: loadedQuote.deliveryTime || '',
      eventTime: loadedQuote.eventTime || '',
      eventDate: loadedQuote.eventDate,
      occasion: '',
      guestCount: loadedQuote.guestCount ?? '',
      budget: loadedQuote.budget,
      theme: loadedQuote.theme,
      colors: loadedQuote.colors,
      tasting: loadedQuote.tasting,
      dietaryNotes: loadedQuote.dietaryNotes,
      venueName: loadedQuote.venue,
      address: loadedQuote.address,
      lineItems: loadedQuote.lineItems.map(item => ({
        id: item.id,
        name: item.name,
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        total: item.total,
      })),
      subtotal: loadedQuote.subtotal,
      discountType: loadedQuote.discountType,
      discountValue: loadedQuote.discountValue,
      discountAmount: loadedQuote.discountAmount,
      taxRate: loadedQuote.taxRate,
      taxAmount: loadedQuote.taxAmount,
      shippingFee: loadedQuote.shippingFee,
      total: loadedQuote.total,
      customerNotes: loadedQuote.customerNotes,
      internalNotes: loadedQuote.internalNotes,
      termsConditions: loadedQuote.termsConditions,
    }));
    setCustomerSearch(quoteCustomer.name);
  }, []);

  useEffect(() => {
    let active = true;
    void requireSupabase().from('customers')
      .select('id, first_name, last_name, email, phone, address, city, state, zip')
      .order('first_name')
      .then(({ data, error }) => {
        if (error) throw error;
        if (!active) return;
        setCustomers((data ?? []).map(customer => ({
          id: customer.id,
          name: `${customer.first_name ?? ''} ${customer.last_name ?? ''}`.trim(),
          email: customer.email ?? '',
          phone: customer.phone ?? '',
          address: customer.address ?? '',
          city: customer.city ?? '',
          state: customer.state ?? '',
          zip: customer.zip ?? '',
        })));
      })
      .catch(error => {
        if (active) showToast(error instanceof Error ? error.message : 'Unable to load customers.', 'error');
      });
    return () => { active = false; };
  }, [showToast]);

  useEffect(() => {
    if (!inquiryId && !editQuoteId) return;
    let active = true;
    setInquiryLoading(true);
    setInquiryError('');
    void (async () => {
      let loadedInquiry: Inquiry | null = null;
      if (editQuoteId) {
        const loadedQuote = await getQuote(editQuoteId);
        if (loadedQuote.inquiryId) {
          loadedInquiry = await getInquiry(loadedQuote.inquiryId);
          if (active) setInquiry(loadedInquiry);
        }
        if (active) populateQuoteForm(loadedQuote);
      } else if (inquiryId) {
        loadedInquiry = await getInquiry(inquiryId);
        if (!active) return;
        setInquiry(loadedInquiry);
        const customerInfo: Customer = {
          id: loadedInquiry.customerId || '',
          name: `${loadedInquiry.firstName} ${loadedInquiry.lastName}`.trim(),
          email: loadedInquiry.email,
          phone: loadedInquiry.phone,
          address: loadedInquiry.address || '',
          city: '',
          state: '',
          zip: '',
        };
        setFormData(previous => ({
          ...previous,
          type: loadedInquiry.type,
          inquiryId: loadedInquiry.id,
          customerId: loadedInquiry.customerId || '',
          customerInfo,
          eventDate: loadedInquiry.eventDate,
          fulfillmentType: loadedInquiry.fulfillmentType,
          pickupTime: loadedInquiry.pickupTime || '',
          deliveryTime: loadedInquiry.deliveryTime || '',
          eventTime: loadedInquiry.eventTime || '',
          occasion: loadedInquiry.occasion || '',
          guestCount: loadedInquiry.guestCount ?? '',
          budget: loadedInquiry.budget || '',
          theme: loadedInquiry.theme || '',
          colors: loadedInquiry.colors || '',
          tasting: Boolean(loadedInquiry.tasting),
          dietaryNotes: loadedInquiry.dietaryNotes || '',
          venueName: loadedInquiry.venue || '',
          address: loadedInquiry.address || '',
          customerNotes: loadedInquiry.additionalNotes || '',
          lineItems: loadedInquiry.items?.length
            ? loadedInquiry.items.map(item => ({
              id: item.id,
              name: item.serviceName,
              description: item.description,
              quantity: item.quantity,
              unitPrice: 0,
              total: 0,
            }))
            : previous.lineItems,
        }));
        setCustomerSearch(customerInfo.name);
        const loadedQuote = await getQuoteForInquiry(loadedInquiry.id);
        if (loadedQuote && active) populateQuoteForm(loadedQuote);
      }

      if (loadedInquiry?.files?.length) {
        const signedFiles = await Promise.all(loadedInquiry.files.map(async file => ({
          name: file.fileName,
          mimeType: file.mimeType,
          url: await createInquiryFileSignedUrl(file.storagePath),
        })));
        if (active) setReferenceFiles(signedFiles);
      }
    })().catch(loadError => {
      if (active) setInquiryError(loadError instanceof Error ? loadError.message : 'Unable to load quote details.');
    }).finally(() => {
      if (active) setInquiryLoading(false);
    });
    return () => { active = false; };
  }, [editQuoteId, inquiryId, populateQuoteForm]);

  // Calculate totals whenever line items, discount, or shipping changes
  useEffect(() => {
    calculateTotals();
  }, [formData.lineItems, formData.discountType, formData.discountValue, formData.taxRate, formData.shippingFee]);

  const calculateTotals = () => {
    const subtotal = formData.lineItems.reduce((sum, item) => sum + item.total, 0);
    
    let discountAmount = 0;
    if (formData.discountValue > 0) {
      if (formData.discountType === 'percentage') {
        discountAmount = (subtotal * formData.discountValue) / 100;
      } else {
        discountAmount = formData.discountValue;
      }
    }
    
    const afterDiscount = subtotal - discountAmount;
    const taxAmount = (afterDiscount * formData.taxRate) / 100;
    const total = afterDiscount + taxAmount + formData.shippingFee;

    setFormData(prev => ({
      ...prev,
      subtotal,
      discountAmount,
      taxAmount,
      total
    }));
  };

  const handleCustomerSelect = (customer: Customer) => {
    setAddingCustomer(false);
    setFormData(prev => ({
      ...prev,
      customerId: customer.id,
      customerInfo: customer
    }));
    setCustomerSearch(customer.name);
    setShowCustomerDropdown(false);
  };

  const handleAddNewCustomer = () => {
    const name = customerSearch.trim();
    const email = newCustomerEmail.trim().toLowerCase();
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setErrors(previous => ({ ...previous, customer: 'Enter the customer name and a valid email address.' }));
      return;
    }

    setFormData(previous => ({
      ...previous,
      customerId: '',
      customerInfo: {
        id: '',
        name,
        email,
        phone: newCustomerPhone.trim(),
        address: newCustomerAddress.trim(),
        city: '',
        state: '',
        zip: '',
      },
    }));
    setAddingCustomer(false);
    setShowCustomerDropdown(false);
    setErrors(previous => ({ ...previous, customer: '' }));
  };

  const addLineItem = () => {
    const newItem: LineItem = {
      id: Date.now().toString(),
      name: '',
      description: '',
      quantity: 1,
      unitPrice: 0,
      total: 0
    };
    
    setFormData(prev => ({
      ...prev,
      lineItems: [...prev.lineItems, newItem]
    }));
  };

  const removeLineItem = (id: string) => {
    if (formData.lineItems.length <= 1) return;
    
    setFormData(prev => ({
      ...prev,
      lineItems: prev.lineItems.filter(item => item.id !== id)
    }));
  };

  const updateLineItem = (id: string, field: keyof LineItem, value: string | number) => {
    setFormData(prev => ({
      ...prev,
      lineItems: prev.lineItems.map(item => {
        if (item.id === id) {
          const updatedItem = { ...item };
          if (field === 'name' && typeof value === 'string') updatedItem.name = value;
          if (field === 'description' && typeof value === 'string') updatedItem.description = value;
          if (field === 'quantity' && typeof value === 'number') updatedItem.quantity = value;
          if (field === 'unitPrice' && typeof value === 'number') updatedItem.unitPrice = value;
          if (field === 'quantity' || field === 'unitPrice') {
            updatedItem.total = updatedItem.quantity * updatedItem.unitPrice;
          };
          return updatedItem;
        }
        return item;
      })
    }));
  }

  const selectProduct = (lineItemId: string, product: { name: string; price: number }) => {
    updateLineItem(lineItemId, 'name', product.name);
    updateLineItem(lineItemId, 'unitPrice', product.price);
    setShowProductDropdown(null);
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.customerInfo?.name.trim() || !formData.customerInfo.email.trim()) {
      newErrors.customer = 'Select a customer or enter a name and email address';
    }
    
    if (!formData.quoteDate) {
      newErrors.quoteDate = 'Quote date is required';
    }
    
    if (!formData.expirationDate) {
      newErrors.expirationDate = 'Expiration date is required';
    }
    
    if (formData.fulfillmentType === 'pickup' && !formData.pickupTime) {
      newErrors.pickupTime = 'Pickup time is required';
    }
    
    if (formData.fulfillmentType === 'delivery' && !formData.deliveryTime) {
      newErrors.deliveryTime = 'Delivery time is required';
    }
    
    if (formData.lineItems.some(item => !item.name.trim())) {
      newErrors.lineItems = 'All line items must have a name';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const saveQuote = async (status: 'draft' | 'sent') => {
    if (!validateForm() || (formData.inquiryId && !inquiry)) return;
    setSaving(true);
    try {
      const { data, error } = await requireSupabase().rpc('create_quote_from_inquiry', {
        p_quote: {
          quote_id: existingQuoteId || null,
          inquiry_id: formData.inquiryId || inquiryId || null,
          customer_id: /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(formData.customerId)
            ? formData.customerId
            : null,
          customer_name: formData.customerInfo?.name || null,
          customer_email: formData.customerInfo?.email || null,
          customer_phone: formData.customerInfo?.phone || null,
          customer_address: formData.customerInfo?.address || null,
          quote_number: formData.quoteNumber,
          status,
          type: formData.type,
          event_date: formData.eventDate || null,
          fulfillment_type: formData.fulfillmentType,
          pickup_time: formData.pickupTime || null,
          delivery_time: formData.deliveryTime || null,
          event_time: formData.eventTime || null,
          venue: formData.venueName || null,
          address: formData.address || null,
          guest_count: formData.guestCount === '' ? null : formData.guestCount,
          budget: formData.budget || null,
          theme: formData.theme || null,
          colors: formData.colors || null,
          tasting: formData.tasting,
          dietary_notes: formData.dietaryNotes || null,
          subtotal: formData.subtotal,
          discount_type: formData.discountType,
          discount_value: formData.discountValue,
          discount_amount: formData.discountAmount,
          tax_rate: formData.taxRate,
          tax_amount: formData.taxAmount,
          shipping_fee: formData.shippingFee,
          total: formData.total,
          quote_date: formData.quoteDate,
          expiration_date: formData.expirationDate,
          customer_notes: formData.customerNotes || null,
          internal_notes: formData.internalNotes || null,
          terms_conditions: formData.termsConditions || null,
        },
        p_items: formData.lineItems.map(item => ({
          name: item.name,
          description: item.description,
          quantity: item.quantity,
          unit_price: item.unitPrice,
          total: item.total,
        })),
      });
      if (error) throw error;

      const savedQuote = Array.isArray(data) ? data[0] : data;
      const savedQuoteNumber = savedQuote?.quote_number || formData.quoteNumber || 'Quote';
      setExistingQuoteId(savedQuote?.quote_id || existingQuoteId);
      setFormData(previous => ({ ...previous, quoteNumber: savedQuoteNumber }));

      if (formData.inquiryId) updateInquiry(formData.inquiryId, { status: 'quoted' });
      showToast(status === 'draft'
        ? `Quote ${savedQuoteNumber} saved as a draft.`
        : `Quote ${savedQuoteNumber} saved. Email delivery is not connected yet.`);
      navigate('/quotes');
    } catch (saveError) {
      showToast(saveError instanceof Error ? saveError.message : 'Unable to save the quote.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDraft = () => { void saveQuote('draft'); };
  const handleSendQuote = () => { void saveQuote('sent'); };

  const handleDownloadPDF = () => {
    console.log('Downloading PDF for quote:', formData.quoteNumber);
    alert('PDF download functionality would be implemented here');
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  };

  const filteredCustomers = customers.filter(customer =>
    customer.name.toLowerCase().includes(customerSearch.toLowerCase()) ||
    customer.email.toLowerCase().includes(customerSearch.toLowerCase())
  );

  return (
    <div className="flex-1 overflow-hidden">
      <Header title="Create Quote" />
      
      <div className="p-6">
        {/* Back Button */}
        <button
          onClick={() => navigate('/quotes')}
          className="inline-flex items-center text-sm text-gray-600 hover:text-gray-900 mb-6 transition-colors"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Quotes
        </button>

        {inquiryLoading && <div role="status" className="mb-4 rounded-md bg-white p-4 text-sm text-gray-600">Loading inquiry details...</div>}
        {inquiryError && <div role="alert" className="mb-4 rounded-md bg-red-50 p-4 text-sm text-red-700">{inquiryError}</div>}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Form */}
          <div className="lg:col-span-2 space-y-6">
            {/* Customer Information */}
            <div className="bg-white shadow-sm rounded-lg border border-gray-200">
              <div className="p-6">
                <h3 className="text-lg font-medium text-gray-900 mb-4 flex items-center">
                  <User className="h-5 w-5 mr-2 text-coral-500" />
                  Customer Information
                </h3>
                
                <div className="space-y-4">
                  <div className="relative">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Select Customer *
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={customerSearch}
                        onChange={(e) => {
                          setCustomerSearch(e.target.value);
                          if (!addingCustomer) setShowCustomerDropdown(true);
                        }}
                        onFocus={() => {
                          if (!addingCustomer) setShowCustomerDropdown(true);
                        }}
                        placeholder="Search customers..."
                        className={`block w-full px-3 py-2 pr-10 border rounded-md shadow-sm focus:outline-none transition-colors ${
                          errors.customer
                            ? 'border-red-300 focus:ring-red-500 focus:border-red-500'
                            : 'border-gray-300 focus:border-coral-500'
                        }`}
                      />
                      <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
                        <Search className="h-4 w-4 text-gray-400" />
                      </div>
                    </div>
                    
                    {showCustomerDropdown && (
                      <div className="absolute z-10 mt-1 w-full bg-white shadow-lg max-h-60 rounded-md py-1 text-base ring-1 ring-black ring-opacity-5 overflow-auto focus:outline-none">
                        {filteredCustomers.map((customer) => (
                          <div
                            key={customer.id}
                            onClick={() => handleCustomerSelect(customer)}
                            className="cursor-pointer select-none relative py-2 px-3 hover:bg-gray-50"
                          >
                            <div className="flex items-center">
                              <span className="font-medium text-gray-900">{customer.name}</span>
                              <span className="ml-2 text-gray-500">{customer.email}</span>
                            </div>
                          </div>
                        ))}
                        <div className="border-t border-gray-200 py-2 px-3">
                          <button
                            type="button"
                            onClick={() => {
                              setAddingCustomer(true);
                              setShowCustomerDropdown(false);
                            }}
                            className="text-sm text-coral-600 hover:text-coral-700 font-medium"
                          >
                            + Add New Customer
                          </button>
                        </div>
                      </div>
                    )}
                    
                    {errors.customer && (
                      <p className="mt-1 text-sm text-red-600">{errors.customer}</p>
                    )}
                  </div>

                  {addingCustomer && (
                    <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        <label className="text-sm text-gray-700">
                          Customer name
                          <input
                            value={customerSearch}
                            onChange={event => setCustomerSearch(event.target.value)}
                            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2"
                          />
                        </label>
                        <label className="text-sm text-gray-700">
                          Email
                          <input
                            type="email"
                            value={newCustomerEmail}
                            onChange={event => setNewCustomerEmail(event.target.value)}
                            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2"
                          />
                        </label>
                        <label className="text-sm text-gray-700">
                          Phone
                          <input
                            type="tel"
                            value={newCustomerPhone}
                            onChange={event => setNewCustomerPhone(event.target.value)}
                            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2"
                          />
                        </label>
                        <label className="text-sm text-gray-700">
                          Address
                          <input
                            value={newCustomerAddress}
                            onChange={event => setNewCustomerAddress(event.target.value)}
                            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2"
                          />
                        </label>
                      </div>
                      <button
                        type="button"
                        onClick={handleAddNewCustomer}
                        className="mt-3 rounded-md bg-coral-500 px-3 py-2 text-sm font-medium text-white hover:bg-coral-600"
                      >
                        Use customer
                      </button>
                    </div>
                  )}

                  {/* Customer Details Display */}
                  {formData.customerInfo && (
                    <div className="bg-gray-50 rounded-lg p-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="flex items-center text-sm text-gray-600">
                          <Mail className="h-4 w-4 mr-2 text-gray-400" />
                          {formData.customerInfo.email}
                        </div>
                        <div className="flex items-center text-sm text-gray-600">
                          <Phone className="h-4 w-4 mr-2 text-gray-400" />
                          {formData.customerInfo.phone}
                        </div>
                        <div className="flex items-start text-sm text-gray-600 md:col-span-2">
                          <MapPin className="h-4 w-4 mr-2 text-gray-400 mt-0.5" />
                          <div>
                            {formData.customerInfo.address}<br />
                            {formData.customerInfo.city}, {formData.customerInfo.state} {formData.customerInfo.zip}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Quote Details */}
            <div className="bg-white shadow-sm rounded-lg border border-gray-200">
              <div className="p-6">
                <h3 className="text-lg font-medium text-gray-900 mb-4 flex items-center">
                  <FileText className="h-5 w-5 mr-2 text-aqua-500" />
                  Quote Details
                </h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Quote Number
                    </label>
                    <input
                      type="text"
                      value={formData.quoteNumber}
                      placeholder="Assigned when saved"
                      readOnly
                      className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm bg-gray-50 text-gray-600"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      PO/Reference Number
                    </label>
                    <input
                      type="text"
                      value={formData.poNumber}
                      onChange={(e) => setFormData(prev => ({ ...prev, poNumber: e.target.value }))}
                      placeholder="Optional"
                      className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:border-coral-500"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Quote Date *
                    </label>
                    <input
                      type="date"
                      value={formData.quoteDate}
                      onChange={(e) => setFormData(prev => ({ ...prev, quoteDate: e.target.value }))}
                      className={`block w-full px-3 py-2 border rounded-md shadow-sm focus:outline-none transition-colors ${
                        errors.quoteDate
                          ? 'border-red-300 focus:ring-red-500 focus:border-red-500'
                          : 'border-gray-300 focus:border-coral-500'
                      }`}
                    />
                    {errors.quoteDate && (
                      <p className="mt-1 text-sm text-red-600">{errors.quoteDate}</p>
                    )}
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Event Date
                    </label>
                    <input
                      type="date"
                      value={formData.eventDate}
                      onChange={event => setFormData(previous => ({ ...previous, eventDate: event.target.value }))}
                      className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:border-coral-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Fulfillment Type *
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <label className={`flex items-center p-3 border rounded-lg cursor-pointer transition-colors ${
                        formData.fulfillmentType === 'pickup' 
                          ? 'border-mint-500 bg-mint-50' 
                          : 'border-gray-300 hover:border-gray-400'
                      }`}>
                        <input
                          type="radio"
                          name="fulfillmentType"
                          value="pickup"
                          checked={formData.fulfillmentType === 'pickup'}
                          onChange={(e) => setFormData(prev => ({ ...prev, fulfillmentType: e.target.value as 'pickup' | 'delivery' }))}
                          className="sr-only"
                        />
                        <Package className="h-5 w-5 mr-3 text-mint-500" />
                        <div>
                          <div className="font-medium text-gray-900">Pickup</div>
                        </div>
                      </label>
                      
                      <label className={`flex items-center p-3 border rounded-lg cursor-pointer transition-colors ${
                        formData.fulfillmentType === 'delivery' 
                          ? 'border-coral-500 bg-coral-50' 
                          : 'border-gray-300 hover:border-gray-400'
                      }`}>
                        <input
                          type="radio"
                          name="fulfillmentType"
                          value="delivery"
                          checked={formData.fulfillmentType === 'delivery'}
                          onChange={(e) => setFormData(prev => ({ ...prev, fulfillmentType: e.target.value as 'pickup' | 'delivery' }))}
                          className="sr-only"
                        />
                        <Truck className="h-5 w-5 mr-3 text-coral-500" />
                        <div>
                          <div className="font-medium text-gray-900">Delivery</div>
                        </div>
                      </label>
                    </div>
                  </div>
                  
                  <div>
                    {formData.fulfillmentType === 'pickup' ? (
                      <>
                        <label htmlFor="pickupTime" className="block text-sm font-medium text-gray-700 mb-1">
                          Pickup Time *
                        </label>
                        <input
                          type="time"
                          id="pickupTime"
                          name="pickupTime"
                          value={formData.pickupTime}
                          onChange={(e) => setFormData(prev => ({ ...prev, pickupTime: e.target.value }))}
                          className={`block w-full px-3 py-2 border rounded-md shadow-sm focus:outline-none transition-colors ${
                            errors.pickupTime
                              ? 'border-red-300 focus:ring-red-500 focus:border-red-500'
                              : 'border-gray-300 focus:border-coral-500'
                          }`}
                        />
                        {errors.pickupTime && (
                          <p className="mt-1 text-sm text-red-600">{errors.pickupTime}</p>
                        )}
                      </>
                    ) : (
                      <>
                        <label htmlFor="deliveryTime" className="block text-sm font-medium text-gray-700 mb-1">
                          Delivery Time *
                        </label>
                        <input
                          type="time"
                          id="deliveryTime"
                          name="deliveryTime"
                          value={formData.deliveryTime}
                          onChange={(e) => setFormData(prev => ({ ...prev, deliveryTime: e.target.value }))}
                          className={`block w-full px-3 py-2 border rounded-md shadow-sm focus:outline-none transition-colors ${
                            errors.deliveryTime
                              ? 'border-red-300 focus:ring-red-500 focus:border-red-500'
                              : 'border-gray-300 focus:border-coral-500'
                          }`}
                        />
                        {errors.deliveryTime && (
                          <p className="mt-1 text-sm text-red-600">{errors.deliveryTime}</p>
                        )}
                      </>
                    )}
                  </div>
                  
                  <div>
                    <label htmlFor="expirationDate" className="block text-sm font-medium text-gray-700 mb-1">
                      Expiration Date *
                    </label>
                    <input
                      type="date"
                      value={formData.expirationDate}
                      onChange={(e) => setFormData(prev => ({ ...prev, expirationDate: e.target.value }))}
                      className={`block w-full px-3 py-2 border rounded-md shadow-sm focus:outline-none transition-colors ${
                        errors.expirationDate
                          ? 'border-red-300 focus:ring-red-500 focus:border-red-500'
                          : 'border-gray-300 focus:border-coral-500'
                      }`}
                    />
                    {errors.expirationDate && (
                      <p className="mt-1 text-sm text-red-600">{errors.expirationDate}</p>
                    )}
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                  <div>
                    <label htmlFor="eventTime" className="block text-sm font-medium text-gray-700 mb-1">
                      Event Time
                    </label>
                    <input
                      type="time"
                      id="eventTime"
                      name="eventTime"
                      value={formData.eventTime}
                      onChange={(e) => setFormData(prev => ({ ...prev, eventTime: e.target.value }))}
                      className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:border-coral-500"
                    />
                    <p className="mt-1 text-xs text-gray-500">Only required if this order is for an event</p>
                  </div>
                  
                  <div>
                    <VenueSelector
                      selectedVenue={formData.selectedVenue}
                      onVenueSelect={venue => setFormData(previous => ({
                        ...previous,
                        selectedVenue: venue,
                        venueName: venue?.name || '',
                        address: venue
                          ? [venue.address1, venue.address2, venue.city, venue.state, venue.zip].filter(Boolean).join(', ')
                          : previous.address,
                      }))}
                      className="relative"
                    />
                  </div>
                </div>
              </div>
            </div>

            {inquiry && (
              <div className="bg-white shadow-sm rounded-lg border border-gray-200">
                <div className="p-6">
                  <h3 className="text-lg font-medium text-gray-900 mb-4">Inquiry Details</h3>
                  <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                    <div><dt className="font-medium text-gray-700">Type / Occasion</dt><dd className="text-gray-600 capitalize">{formData.type} / {formData.occasion || 'Not specified'}</dd></div>
                    <div><dt className="font-medium text-gray-700">Guest Count</dt><dd className="text-gray-600">{formData.guestCount || 'Not specified'}</dd></div>
                    <div><dt className="font-medium text-gray-700">Budget</dt><dd className="text-gray-600">{formData.budget || 'Not specified'}</dd></div>
                    <div><dt className="font-medium text-gray-700">Venue</dt><dd className="text-gray-600">{formData.venueName || 'Not specified'}</dd></div>
                    <div className="sm:col-span-2"><dt className="font-medium text-gray-700">Address</dt><dd className="text-gray-600">{formData.address || 'Not specified'}</dd></div>
                    <div><dt className="font-medium text-gray-700">Theme / Colors</dt><dd className="text-gray-600">{[formData.theme, formData.colors].filter(Boolean).join(' / ') || 'Not specified'}</dd></div>
                    <div><dt className="font-medium text-gray-700">Tasting</dt><dd className="text-gray-600">{formData.tasting ? 'Requested' : 'Not requested'}</dd></div>
                    <div className="sm:col-span-2"><dt className="font-medium text-gray-700">Dietary Notes</dt><dd className="text-gray-600">{formData.dietaryNotes || 'None provided'}</dd></div>
                  </dl>
                  {referenceFiles.length > 0 && (
                    <div className="mt-4 border-t border-gray-200 pt-4">
                      <h4 className="text-sm font-medium text-gray-800">Reference Photos / Files</h4>
                      <ul className="mt-2 space-y-1">
                        {referenceFiles.map(file => (
                          <li key={file.url} className="flex items-center gap-3">
                            {file.mimeType.startsWith('image/') && (
                              <a href={file.url} target="_blank" rel="noreferrer">
                                <img src={file.url} alt={file.name} className="h-16 w-16 rounded border border-gray-200 object-cover" />
                              </a>
                            )}
                            <a href={file.url} target="_blank" rel="noreferrer" className="text-sm text-coral-600 hover:underline">{file.name}</a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {formData.customerNotes && (
                    <p className="mt-4 border-t border-gray-200 pt-4 text-sm text-gray-600">{formData.customerNotes}</p>
                  )}
                </div>
              </div>
            )}

            {/* Line Items */}
            <div className="bg-white shadow-sm rounded-lg border border-gray-200">
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-medium text-gray-900 flex items-center">
                    <Package className="h-5 w-5 mr-2 text-mint-500" />
                    Line Items
                  </h3>
                  <button
                    onClick={addLineItem}
                    className="inline-flex items-center px-3 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-gradient-to-r from-mint-400 to-mint-500 hover:from-mint-500 hover:to-mint-600 transition-all"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add Item
                  </button>
                </div>

                {errors.lineItems && (
                  <p className="mb-4 text-sm text-red-600">{errors.lineItems}</p>
                )}

                <div className="space-y-4">
                  {formData.lineItems.map(item => (
                    <div key={item.id} className="border border-gray-200 rounded-lg p-4">
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                        <div className="md:col-span-4">
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Product/Service *
                          </label>
                          <div className="relative">
                            <input
                              type="text"
                              value={item.name}
                              onChange={(e) => updateLineItem(item.id, 'name', e.target.value)}
                              onFocus={() => setShowProductDropdown(item.id)}
                              placeholder="Enter or select product"
                              className="block w-full px-3 py-2 pr-10 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:border-coral-500"
                            />
                            <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
                              <ChevronDown className="h-4 w-4 text-gray-400" />
                            </div>
                            
                            {showProductDropdown === item.id && (
                              <div className="absolute z-10 mt-1 w-full bg-white shadow-lg max-h-60 rounded-md py-1 text-base ring-1 ring-black ring-opacity-5 overflow-auto">
                                {products.map((product) => (
                                  <div
                                    key={product.id}
                                    onClick={() => selectProduct(item.id, product)}
                                    className="cursor-pointer select-none relative py-2 px-3 hover:bg-gray-50"
                                  >
                                    <div className="flex justify-between">
                                      <span className="font-medium text-gray-900">{product.name}</span>
                                      <span className="text-gray-500">{formatCurrency(product.price)}</span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                        
                        <div className="md:col-span-3">
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Description
                          </label>
                          <input
                            type="text"
                            value={item.description}
                            onChange={(e) => updateLineItem(item.id, 'description', e.target.value)}
                            placeholder="Optional description"
                            className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:border-coral-500"
                          />
                        </div>
                        
                        <div className="md:col-span-2">
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Quantity
                          </label>
                          <input
                            type="number"
                            min="1"
                            step="1"
                            value={item.quantity}
                            onChange={(e) => updateLineItem(item.id, 'quantity', parseInt(e.target.value) || 1)}
                            className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:border-coral-500"
                          />
                        </div>
                        
                        <div className="md:col-span-2">
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Unit Price
                          </label>
                          <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                              <span className="text-gray-500 sm:text-sm">$</span>
                            </div>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={item.unitPrice || ''}
                              onChange={(e) => updateLineItem(item.id, 'unitPrice', parseFloat(e.target.value) || 0)}
                              className="block w-full pl-7 pr-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:border-coral-500"
                            />
                          </div>
                        </div>
                        
                        <div className="md:col-span-1 flex items-end">
                          <div className="w-full">
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              Total
                            </label>
                            <div className="px-3 py-2 border border-gray-300 rounded-md bg-gray-50 text-sm font-medium text-right">
                              {formatCurrency(item.total)}
                            </div>
                          </div>
                          {formData.lineItems.length > 1 && (
                            <button
                              onClick={() => removeLineItem(item.id)}
                              className="ml-2 p-2 text-red-600 hover:text-red-800 transition-colors"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Totals */}
            <div className="bg-white shadow-sm rounded-lg border border-gray-200">
              <div className="p-6">
                <h3 className="text-lg font-medium text-gray-900 mb-4 flex items-center">
                  <Calculator className="h-5 w-5 mr-2 text-pink-500" />
                  Totals
                </h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Discount
                      </label>
                      <div className="flex space-x-2">
                        <select
                          value={formData.discountType}
                          onChange={(e) => setFormData(prev => ({ ...prev, discountType: e.target.value as 'percentage' | 'fixed' }))}
                          className="block w-24 pl-3 pr-8 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:border-coral-500"
                        >
                          <option value="percentage">%</option>
                          <option value="fixed">$</option>
                        </select>
                        <input
                          type="number"
                          min="0"
                          step={formData.discountType === 'percentage' ? '1' : '0.01'}
                          value={formData.discountValue}
                          onChange={(e) => setFormData(prev => ({ ...prev, discountValue: parseFloat(e.target.value) || 0 }))}
                          placeholder="0"
                          className="flex-1 px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:border-coral-500"
                        />
                      </div>
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Tax Rate (%)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        value={formData.taxRate}
                        onChange={(e) => setFormData(prev => ({ ...prev, taxRate: parseFloat(e.target.value) || 0 }))}
                        className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:border-coral-500"
                      />
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Shipping/Delivery Fee
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                          <span className="text-gray-500 sm:text-sm">$</span>
                        </div>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={formData.shippingFee}
                          onChange={(e) => setFormData(prev => ({ ...prev, shippingFee: parseFloat(e.target.value) || 0 }))}
                          className="block w-full pl-7 pr-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:border-coral-500"
                        />
                      </div>
                    </div>
                  </div>
                  
                  <div className="bg-gray-50 rounded-lg p-4">
                    <div className="space-y-3">
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-600">Subtotal:</span>
                        <span className="font-medium">{formatCurrency(formData.subtotal)}</span>
                      </div>
                      
                      {formData.discountAmount > 0 && (
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600">Discount:</span>
                          <span className="font-medium text-red-600">-{formatCurrency(formData.discountAmount)}</span>
                        </div>
                      )}
                      
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-600">Tax ({formData.taxRate}%):</span>
                        <span className="font-medium">{formatCurrency(formData.taxAmount)}</span>
                      </div>
                      
                      {formData.shippingFee > 0 && (
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600">Shipping:</span>
                          <span className="font-medium">{formatCurrency(formData.shippingFee)}</span>
                        </div>
                      )}
                      
                      <div className="border-t border-gray-200 pt-3">
                        <div className="flex justify-between">
                          <span className="text-base font-semibold text-gray-900">Total:</span>
                          <span className="text-lg font-bold text-coral-600">{formatCurrency(formData.total)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Notes & Terms */}
            <div className="bg-white shadow-sm rounded-lg border border-gray-200">
              <div className="p-6">
                <h3 className="text-lg font-medium text-gray-900 mb-4 flex items-center">
                  <MessageSquare className="h-5 w-5 mr-2 text-aqua-500" />
                  Notes & Terms
                </h3>
                
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Customer Notes
                    </label>
                    <textarea
                      rows={3}
                      value={formData.customerNotes}
                      onChange={(e) => setFormData(prev => ({ ...prev, customerNotes: e.target.value }))}
                      placeholder="Notes visible to customer..."
                      className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:border-coral-500"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Internal Notes
                    </label>
                    <textarea
                      rows={3}
                      value={formData.internalNotes}
                      onChange={(e) => setFormData(prev => ({ ...prev, internalNotes: e.target.value }))}
                      placeholder="Internal notes (not visible to customer)..."
                      className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:border-coral-500"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Terms & Conditions
                    </label>
                    <textarea
                      rows={4}
                      value={formData.termsConditions}
                      onChange={(e) => setFormData(prev => ({ ...prev, termsConditions: e.target.value }))}
                      className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:border-coral-500"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Sidebar - Preview & Actions */}
          <div className="space-y-6">
            {/* Quote Preview */}
            <div className="bg-white shadow-sm rounded-lg border border-gray-200">
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-medium text-gray-900">Quote Preview</h3>
                  <button
                    onClick={() => setShowPreview(!showPreview)}
                    className="text-coral-600 hover:text-coral-700 transition-colors"
                  >
                    <Eye className="h-5 w-5" />
                  </button>
                </div>
                
                {/* Company Branding */}
                <div className="border border-gray-200 rounded-lg p-4 mb-4">
                  <div className="flex items-center space-x-3 mb-3">
                    <Logo className="text-coral-500" size="md" />
                    <div>
                      <h4 className="font-semibold text-gray-900">Sweet Delights Bakery</h4>
                      <p className="text-sm text-gray-600">Professional Cake Services</p>
                    </div>
                  </div>
                  
                  <div className="text-xs text-gray-500">
                    <p>123 Frosting Lane</p>
                    <p>Sugarville, CA 90210</p>
                    <p>(555) 987-6543</p>
                  </div>
                </div>
                
                {/* Quote Summary */}
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Quote #:</span>
                    <span className="font-medium">{formData.quoteNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Customer:</span>
                    <span className="font-medium">{formData.customerInfo?.name || 'Not selected'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Items:</span>
                    <span className="font-medium">{formData.lineItems.length}</span>
                  </div>
                  <div className="flex justify-between border-t border-gray-200 pt-3">
                    <span className="font-semibold text-gray-900">Total:</span>
                    <span className="font-bold text-coral-600">{formatCurrency(formData.total)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="bg-white shadow-sm rounded-lg border border-gray-200">
              <div className="p-6">
                <h3 className="text-lg font-medium text-gray-900 mb-4">Actions</h3>
                
                <div className="space-y-3">
                  <button
                    onClick={handleSendQuote}
                    disabled={saving || inquiryLoading || Boolean(inquiryError)}
                    className="w-full inline-flex items-center justify-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-gradient-to-r from-coral-400 to-pink-400 hover:from-coral-500 hover:to-pink-500 transition-all"
                  >
                    <Send className="h-4 w-4 mr-2" />
                    {saving ? 'Saving...' : 'Save and Send'}
                  </button>
                  
                  <button
                    onClick={handleSaveDraft}
                    disabled={saving || inquiryLoading || Boolean(inquiryError)}
                    className="w-full inline-flex items-center justify-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md shadow-sm text-gray-700 bg-white hover:bg-gray-50 transition-colors"
                  >
                    <Save className="h-4 w-4 mr-2" />
                    {saving ? 'Saving...' : 'Save as Draft'}
                  </button>
                  
                  <button
                    onClick={handleDownloadPDF}
                    className="w-full inline-flex items-center justify-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md shadow-sm text-gray-700 bg-white hover:bg-gray-50 transition-colors"
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Download PDF
                  </button>
                  
                  <button
                    onClick={() => setShowPreview(true)}
                    className="w-full inline-flex items-center justify-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md shadow-sm text-gray-700 bg-white hover:bg-gray-50 transition-colors"
                  >
                    <Eye className="h-4 w-4 mr-2" />
                    Preview Quote
                  </button>
                  
                  <div className="border-t border-gray-200 pt-3">
                    <button
                      onClick={() => navigate('/quotes')}
                      className="w-full inline-flex items-center justify-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md shadow-sm text-gray-700 bg-white hover:bg-gray-50 transition-colors"
                    >
                      <X className="h-4 w-4 mr-2" />
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CreateQuote;