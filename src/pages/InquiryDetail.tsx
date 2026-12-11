import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useInquiryContext } from '../context/InquiryContext';
import Header from '../components/Header';
import { useToast } from '../components/ToastProvider';
import { createInquiryFileSignedUrl, getInquiry as fetchInquiryById } from '../services/inquiryService';
import { formatTime } from '../utils/formatters';
import { 
  ArrowLeft,
  Mail,
  Phone,
  Calendar,
  DollarSign,
  Clock,
  User,
  MessageSquare,
  FileText,
  Plus,
  Cake,
  Building2,
  Users,
  MapPin,
  Tag,
  AlertCircle,
  Palette,
  Package,
  FileCheck,
  Utensils,
  Truck,
  Briefcase
} from 'lucide-react';
import {
  CelebrationInquiryDetails,
  CorporateInquiryDetails,
  Inquiry,
  InquiryAction,
  InquiryStatus,
  WeddingInquiryDetails,
} from '../types';
import { getOrderForQuote, getQuoteForInquiry, QuoteDetailRecord } from '../services/jobService';

const InquiryDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { getInquiryById, updateInquiry, markAsOpened, addAction, loading: inquiriesLoading, error: inquiriesError } = useInquiryContext();
  const { showToast } = useToast();
  
  const [inquiry, setInquiry] = useState<Inquiry | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [inquiryLoadError, setInquiryLoadError] = useState<string | null>(null);
  const [newNote, setNewNote] = useState('');
  const [showAddNote, setShowAddNote] = useState(false);
  const [fileUrls, setFileUrls] = useState<Array<{ name: string; url: string }>>([]);
  const [relatedQuote, setRelatedQuote] = useState<QuoteDetailRecord | null>(null);
  const [relatedOrder, setRelatedOrder] = useState<{ id: string; orderNumber: string } | null>(null);
  const openedInquiryId = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    if (inquiriesLoading) {
      setLoading(true);
      return () => { active = false; };
    }

    if (!id) {
      setInquiry(undefined);
      setInquiryLoadError('No inquiry ID was provided.');
      setLoading(false);
      return () => { active = false; };
    }

    const cachedInquiry = getInquiryById(id);
    if (cachedInquiry) {
      setInquiry(cachedInquiry);
      setInquiryLoadError(null);
      setLoading(false);
      return () => { active = false; };
    }

    setInquiry(undefined);
    setInquiryLoadError(null);
    setLoading(true);
    void fetchInquiryById(id)
      .then(data => {
        if (active) setInquiry(data);
      })
      .catch(error => {
        if (!active) return;
        setInquiry(undefined);
        setInquiryLoadError(error instanceof Error ? error.message : 'Unable to load inquiry details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [id, getInquiryById, inquiriesLoading]);

  useEffect(() => {
    if (inquiry?.status === 'new' && openedInquiryId.current !== inquiry.id) {
      openedInquiryId.current = inquiry.id;
      markAsOpened(inquiry.id);
    }
  }, [inquiry?.id, inquiry?.status, markAsOpened]);

  useEffect(() => {
    if (!id) return;
    let active = true;
    void getQuoteForInquiry(id).then(async quote => {
      if (!active) return;
      setRelatedQuote(quote);
      setRelatedOrder(quote ? await getOrderForQuote(quote.id) : null);
    }).catch(error => {
      if (active) showToast(error instanceof Error ? error.message : 'Unable to load related job records.', 'error');
    });
    return () => { active = false; };
  }, [id, showToast]);

  useEffect(() => {
    let active = true;
    const files = inquiry?.files ?? [];
    if (!files.length) {
      setFileUrls([]);
      return () => { active = false; };
    }
    void Promise.all(files.map(async file => ({
      name: file.fileName,
      url: await createInquiryFileSignedUrl(file.storagePath),
    }))).then(urls => {
      if (active) setFileUrls(urls);
    }).catch(fileError => {
      if (active) showToast(fileError instanceof Error ? fileError.message : 'Unable to load inquiry attachments.', 'error');
    });
    return () => { active = false; };
  }, [inquiry?.files, showToast]);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
  };

  const formatDateTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'new': return 'bg-coral-100 text-coral-800';
      case 'in_review': return 'bg-aqua-100 text-aqua-800';
      case 'quoted': return 'bg-pink-100 text-pink-800';
      case 'booked': return 'bg-purple-100 text-purple-800';
      case 'declined': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getActionIcon = (type: string) => {
    switch (type) {
      case 'status_change': return <Tag className="h-4 w-4" />;
      case 'note_added': return <MessageSquare className="h-4 w-4" />;
      case 'email_sent': return <Mail className="h-4 w-4" />;
      case 'call_made': return <Phone className="h-4 w-4" />;
      case 'quote_sent': return <FileText className="h-4 w-4" />;
      case 'meeting_scheduled': return <Calendar className="h-4 w-4" />;
      default: return <MessageSquare className="h-4 w-4" />;
    }
  };

  const getActionColor = (type: string) => {
    switch (type) {
      case 'status_change': return 'text-coral-500';
      case 'note_added': return 'text-aqua-500';
      case 'email_sent': return 'text-mint-500';
      case 'call_made': return 'text-pink-500';
      case 'quote_sent': return 'text-purple-500';
      case 'meeting_scheduled': return 'text-yellow-500';
      default: return 'text-gray-500';
    }
  };

  const handleStatusChange = (newStatus: InquiryStatus) => {
    if (!inquiry) return;
    updateInquiry(inquiry.id, { status: newStatus });
    setInquiry({
      ...inquiry,
      status: newStatus,
      lastUpdated: new Date().toISOString()
    });
  };

  const handleAddNote = () => {
    if (!inquiry || !newNote.trim()) return;
    
    addAction(inquiry.id, {
      type: 'note_added',
      description: 'Added note',
      performedBy: 'admin',
      details: {
        notes: newNote
      }
    });
    
    // Refresh inquiry data
    const action: InquiryAction = {
      id: crypto.randomUUID(),
      type: 'note_added',
      description: 'Added note',
      performedBy: 'admin',
      performedAt: new Date().toISOString(),
      details: { notes: newNote },
    };
    setInquiry({ ...inquiry, actions: [...inquiry.actions, action] });
    // Reset form
    setNewNote('');
    setShowAddNote(false);
  };

  const handleCreateQuote = () => {
    if (!inquiry) return;
    if (relatedQuote) {
      navigate(`/quotes/${relatedQuote.id}/edit`);
      return;
    }
    navigate('/quotes/new', {
      state: { inquiryId: inquiry.id }
    });
  };

  const handleSendEmail = () => {
    showToast('Email sending is not connected yet.', 'error');
  };

  const renderWeddingDetails = (details: WeddingInquiryDetails) => (
    <div className="space-y-3">
      <div className="flex items-start">
        <Tag className="h-4 w-4 mr-2 text-gray-400 mt-0.5" />
        <div>
          <p className="text-sm font-medium text-gray-900">Occasion</p>
          <p className="text-sm text-gray-600 capitalize">{details.occasion || 'Not specified'}</p>
        </div>
      </div>
      <div className="flex items-start">
        <MapPin className="h-4 w-4 mr-2 text-gray-400 mt-0.5" />
        <div>
          <p className="text-sm font-medium text-gray-900">Venue</p>
          <p className="text-sm text-gray-600">{details.venue || 'Not specified'}</p>
        </div>
      </div>
      
      <div className="flex items-start">
        <Users className="h-4 w-4 mr-2 text-gray-400 mt-0.5" />
        <div>
          <p className="text-sm font-medium text-gray-900">Wedding Size</p>
          <p className="text-sm text-gray-600 capitalize">{details.weddingSize || 'Not specified'}</p>
        </div>
      </div>
      
      <div className="flex items-start">
        <Cake className="h-4 w-4 mr-2 text-gray-400 mt-0.5" />
        <div>
          <p className="text-sm font-medium text-gray-900">Cake Style</p>
          <p className="text-sm text-gray-600">{details.cakeStyle || 'Not specified'}</p>
        </div>
      </div>
      
      {details.flavors && details.flavors.length > 0 && (
        <div className="flex items-start">
          <Utensils className="h-4 w-4 mr-2 text-gray-400 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-gray-900">Flavors</p>
            <ul className="text-sm text-gray-600 list-disc list-inside">
              {details.flavors.map((flavor, index) => (
                <li key={index}>{flavor}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
      
      {details.dietaryRestrictions && details.dietaryRestrictions.length > 0 && (
        <div className="flex items-start">
          <AlertCircle className="h-4 w-4 mr-2 text-gray-400 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-gray-900">Dietary Restrictions</p>
            <ul className="text-sm text-gray-600 list-disc list-inside">
              {details.dietaryRestrictions.map((restriction, index) => (
                <li key={index}>{restriction}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
      
      <div className="flex items-start">
        <Truck className="h-4 w-4 mr-2 text-gray-400 mt-0.5" />
        <div>
          <p className="text-sm font-medium text-gray-900">Delivery & Setup</p>
          <p className="text-sm text-gray-600">{details.deliverySetup ? 'Required' : 'Not required'}</p>
        </div>
      </div>
      
      <div className="flex items-start">
        <Utensils className="h-4 w-4 mr-2 text-gray-400 mt-0.5" />
        <div>
          <p className="text-sm font-medium text-gray-900">Tasting</p>
          <p className="text-sm text-gray-600">{details.tastingRequested ? 'Requested' : 'Not requested'}</p>
        </div>
      </div>
      
      {details.weddingPlanner && (
        <div className="flex items-start">
          <User className="h-4 w-4 mr-2 text-gray-400 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-gray-900">Wedding Planner</p>
            <p className="text-sm text-gray-600">{details.weddingPlanner.name}</p>
            <p className="text-sm text-gray-600">{details.weddingPlanner.company}</p>
            <p className="text-sm text-gray-600">{details.weddingPlanner.contact}</p>
          </div>
        </div>
      )}
    </div>
  );

  const renderCelebrationDetails = (details: CelebrationInquiryDetails) => (
    <div className="space-y-3">
      <div className="flex items-start">
        <Tag className="h-4 w-4 mr-2 text-gray-400 mt-0.5" />
        <div>
          <p className="text-sm font-medium text-gray-900">Occasion</p>
          <p className="text-sm text-gray-600">{details.occasion || 'Not specified'}</p>
        </div>
      </div>
      
      {details.theme && (
        <div className="flex items-start">
          <Palette className="h-4 w-4 mr-2 text-gray-400 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-gray-900">Theme</p>
            <p className="text-sm text-gray-600">{details.theme}</p>
          </div>
        </div>
      )}
      
      {details.colors && (
        <div className="flex items-start">
          <Palette className="h-4 w-4 mr-2 text-gray-400 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-gray-900">Colors</p>
            <p className="text-sm text-gray-600">{details.colors}</p>
          </div>
        </div>
      )}
      
      <div className="flex items-start">
        <Utensils className="h-4 w-4 mr-2 text-gray-400 mt-0.5" />
        <div>
          <p className="text-sm font-medium text-gray-900">Cake Tasting</p>
          <p className="text-sm text-gray-600">{details.cakeTasting ? 'Requested' : 'Not requested'}</p>
        </div>
      </div>
    </div>
  );

  const renderCorporateDetails = (details: CorporateInquiryDetails) => (
    <div className="space-y-3">
      <div className="flex items-start">
        <Building2 className="h-4 w-4 mr-2 text-gray-400 mt-0.5" />
        <div>
          <p className="text-sm font-medium text-gray-900">Company</p>
          <p className="text-sm text-gray-600">{details.companyName || 'Not specified'}</p>
        </div>
      </div>
      
      <div className="flex items-start">
        <Tag className="h-4 w-4 mr-2 text-gray-400 mt-0.5" />
        <div>
          <p className="text-sm font-medium text-gray-900">Occasion</p>
          <p className="text-sm text-gray-600">{details.occasion || 'Not specified'}</p>
        </div>
      </div>
      
      <div className="flex items-start">
        <Calendar className="h-4 w-4 mr-2 text-gray-400 mt-0.5" />
        <div>
          <p className="text-sm font-medium text-gray-900">Recurring</p>
          <p className="text-sm text-gray-600">
            {details.recurring ? `Yes (${details.frequency})` : 'No'}
          </p>
        </div>
      </div>
      
      <div className="flex items-start">
        <FileCheck className="h-4 w-4 mr-2 text-gray-400 mt-0.5" />
        <div>
          <p className="text-sm font-medium text-gray-900">Branding Required</p>
          <p className="text-sm text-gray-600">{details.brandingRequired ? 'Yes' : 'No'}</p>
        </div>
      </div>
      
      {details.deliveryAddress && (
        <div className="flex items-start">
          <MapPin className="h-4 w-4 mr-2 text-gray-400 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-gray-900">Delivery Address</p>
            <p className="text-sm text-gray-600">{details.deliveryAddress}</p>
          </div>
        </div>
      )}
      
      {details.contactPerson && (
        <div className="flex items-start">
          <User className="h-4 w-4 mr-2 text-gray-400 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-gray-900">Contact Person</p>
            <p className="text-sm text-gray-600">{details.contactPerson.name}</p>
            <p className="text-sm text-gray-600">{details.contactPerson.title}, {details.contactPerson.department}</p>
          </div>
        </div>
      )}
      
      {details.approvalProcess && (
        <div className="flex items-start">
          <Briefcase className="h-4 w-4 mr-2 text-gray-400 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-gray-900">Approval Process</p>
            <p className="text-sm text-gray-600">{details.approvalProcess}</p>
          </div>
        </div>
      )}
      
      {details.invoicingRequirements && (
        <div className="flex items-start">
          <FileText className="h-4 w-4 mr-2 text-gray-400 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-gray-900">Invoicing Requirements</p>
            <p className="text-sm text-gray-600">{details.invoicingRequirements}</p>
          </div>
        </div>
      )}
    </div>
  );

  const renderTypeSpecificDetails = () => {
    if (!inquiry) return null;
    if ('weddingDate' in inquiry.details) return renderWeddingDetails(inquiry.details);
    if ('companyName' in inquiry.details) return renderCorporateDetails(inquiry.details);
    return renderCelebrationDetails(inquiry.details);
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <p className="text-gray-500">Loading inquiry details...</p>
      </div>
    );
  }

  if (!inquiry) {
    const loadError = inquiryLoadError || inquiriesError;
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 text-coral-500 mx-auto mb-4" />
          <h2 className="text-2xl font-semibold text-gray-900 mb-2">{loadError ? 'Unable to Load Inquiry' : 'Inquiry Not Found'}</h2>
          <p role={loadError ? 'alert' : undefined} className="text-gray-600 mb-4">
            {loadError || "The inquiry you're looking for doesn't exist or has been removed."}
          </p>
          <button
            onClick={() => navigate('/inquiries')}
            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-gradient-to-r from-coral-400 to-pink-400 hover:from-coral-500 hover:to-pink-500 transition-all"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Inquiries
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-hidden">
      <Header title={`Inquiry ${inquiry.inquiryNumber || inquiry.id}`} />
      
      <div className="p-6">
        {/* Back Button */}
        <button
          onClick={() => navigate('/inquiries')}
          className="inline-flex items-center text-sm text-gray-600 hover:text-gray-900 mb-6 transition-colors"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Inquiries
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Inquiry Header */}
            <div className="bg-white shadow-sm rounded-lg border border-gray-200">
              <div className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex items-start space-x-4">
                    <div className="w-12 h-12 bg-gradient-to-r from-coral-400 to-pink-400 rounded-full flex items-center justify-center">
                      <User className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <h2 className="text-xl font-semibold text-gray-900 mb-1">
                        {inquiry.firstName} {inquiry.lastName}
                      </h2>
                      <div className="flex items-center space-x-3 mb-2">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(inquiry.status)}`}>
                          {inquiry.status}
                        </span>
                        <span className="text-sm text-gray-500 capitalize">{inquiry.type}</span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                        <div className="flex items-center text-gray-600">
                          <Mail className="h-4 w-4 mr-2 text-gray-400" />
                          <a href={`mailto:${inquiry.email}`} className="hover:text-coral-600 transition-colors">
                            {inquiry.email}
                          </a>
                        </div>
                        <div className="flex items-center text-gray-600">
                          <Phone className="h-4 w-4 mr-2 text-gray-400" />
                          <a href={`tel:${inquiry.phone}`} className="hover:text-coral-600 transition-colors">
                            {inquiry.phone}
                          </a>
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex space-x-2">
                    <button
                      onClick={handleSendEmail}
                      className="inline-flex items-center px-3 py-1 border border-gray-300 text-sm font-medium rounded-md shadow-sm text-gray-700 bg-white hover:bg-gray-50 transition-colors"
                    >
                      <Mail className="h-4 w-4 mr-1" />
                      Email
                    </button>
                    <button
                      onClick={handleCreateQuote}
                      className="inline-flex items-center px-3 py-1 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-gradient-to-r from-aqua-400 to-aqua-500 hover:from-aqua-500 hover:to-aqua-600 transition-all"
                    >
                      <FileText className="h-4 w-4 mr-1" />
                      {relatedQuote ? 'Edit Quote' : 'Create Quote'}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Event Details */}
            <div className="bg-white shadow-sm rounded-lg border border-gray-200">
              <div className="p-6">
                <h3 className="text-lg font-medium text-gray-900 mb-4 flex items-center">
                  <Calendar className="h-5 w-5 mr-2 text-coral-500" />
                  Event Details
                </h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                  <div className="space-y-3">
                    <div className="flex items-start">
                      <Calendar className="h-4 w-4 mr-2 text-gray-400 mt-0.5" />
                      <div>
                        <p className="text-sm font-medium text-gray-900">Event Date</p>
                        <p className="text-sm text-gray-600">{formatDate(inquiry.eventDate)}</p>
                      </div>
                    </div>
                    
                    <div className="flex items-start">
                      {inquiry.fulfillmentType === 'pickup' ? (
                        <Package className="h-4 w-4 mr-2 text-gray-400 mt-0.5" />
                      ) : (
                        <Truck className="h-4 w-4 mr-2 text-gray-400 mt-0.5" />
                      )}
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {inquiry.fulfillmentType === 'pickup' ? 'Pickup Time' : 'Delivery Time'}
                        </p>
                        <p className="text-sm text-gray-600">
                          {inquiry.fulfillmentType === 'pickup' 
                            ? (inquiry.pickupTime ? formatTime(inquiry.pickupTime) : 'Not specified')
                            : (inquiry.deliveryTime ? formatTime(inquiry.deliveryTime) : 'Not specified')
                          }
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex items-start">
                      <Clock className="h-4 w-4 mr-2 text-gray-400 mt-0.5" />
                      <div>
                        <p className="text-sm font-medium text-gray-900">Event Time</p>
                        <p className="text-sm text-gray-600">{inquiry.eventTime ? formatTime(inquiry.eventTime) : 'Not applicable'}</p>
                      </div>
                    </div>
                    
                    {inquiry.guestCount && (
                      <div className="flex items-start">
                        <Users className="h-4 w-4 mr-2 text-gray-400 mt-0.5" />
                        <div>
                          <p className="text-sm font-medium text-gray-900">Guest Count</p>
                          <p className="text-sm text-gray-600">{inquiry.guestCount} guests</p>
                        </div>
                      </div>
                    )}
                  </div>
                  
                  <div className="space-y-3">
                    {inquiry.budget && (
                      <div className="flex items-start">
                        <DollarSign className="h-4 w-4 mr-2 text-gray-400 mt-0.5" />
                        <div>
                          <p className="text-sm font-medium text-gray-900">Budget</p>
                          <p className="text-sm text-gray-600">{inquiry.budget}</p>
                        </div>
                      </div>
                    )}
                    
                    {inquiry.hearAboutUs && (
                      <div className="flex items-start">
                        <MessageSquare className="h-4 w-4 mr-2 text-gray-400 mt-0.5" />
                        <div>
                          <p className="text-sm font-medium text-gray-900">Referral Source</p>
                          <p className="text-sm text-gray-600">{inquiry.hearAboutUs}</p>
                        </div>
                      </div>
                    )}
                    
                    {inquiry.details.services && (
                      <div className="flex items-start">
                        <Package className="h-4 w-4 mr-2 text-gray-400 mt-0.5" />
                        <div>
                          <p className="text-sm font-medium text-gray-900">Services Requested</p>
                          <ul className="text-sm text-gray-600 list-disc list-inside">
                            {(inquiry.details.services as string[]).map((service, index) => (
                              <li key={index}>{service}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                
                {/* Type-specific details */}
                <div className="border-t border-gray-200 pt-4">
                  <h4 className="text-sm font-medium text-gray-900 mb-3 capitalize">
                    {inquiry.type} Details
                  </h4>
                  {renderTypeSpecificDetails()}
                </div>
                
                {/* Additional Notes */}
                {inquiry.additionalNotes && (
                  <div className="border-t border-gray-200 pt-4 mt-4">
                    <h4 className="text-sm font-medium text-gray-900 mb-2">Additional Notes</h4>
                    <p className="text-sm text-gray-600 bg-gray-50 p-3 rounded-md">
                      {inquiry.additionalNotes}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Activity Timeline */}
            {fileUrls.length > 0 && (
              <div className="bg-white shadow-sm rounded-lg border border-gray-200">
                <div className="p-6">
                  <h3 className="text-lg font-medium text-gray-900 mb-4 flex items-center">
                    <FileCheck className="h-5 w-5 mr-2 text-aqua-500" />
                    Inquiry References
                  </h3>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {fileUrls.map(file => (
                      <a key={file.url} href={file.url} target="_blank" rel="noreferrer" className="block rounded border border-gray-200 p-2 text-sm text-coral-700 hover:bg-gray-50">
                        {file.name}
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Activity Timeline */}
            <div className="bg-white shadow-sm rounded-lg border border-gray-200">
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-medium text-gray-900 flex items-center">
                    <Clock className="h-5 w-5 mr-2 text-aqua-500" />
                    Activity Timeline
                  </h3>
                  <button
                    onClick={() => setShowAddNote(!showAddNote)}
                    className="inline-flex items-center px-3 py-1 border border-gray-300 text-sm font-medium rounded-md shadow-sm text-gray-700 bg-white hover:bg-gray-50 transition-colors"
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    Add Note
                  </button>
                </div>
                
                {/* Add Note Form */}
                {showAddNote && (
                  <div className="mb-6 bg-gray-50 p-4 rounded-lg">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Add a Note
                    </label>
                    <textarea
                      rows={3}
                      value={newNote}
                      onChange={(e) => setNewNote(e.target.value)}
                      placeholder="Enter your note here..."
                      className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:border-coral-500 text-sm"
                    />
                    <div className="mt-3 flex justify-end space-x-3">
                      <button
                        onClick={() => setShowAddNote(false)}
                        className="px-3 py-1 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleAddNote}
                        className="px-3 py-1 border border-transparent rounded-md text-sm font-medium text-white bg-gradient-to-r from-coral-400 to-pink-400 hover:from-coral-500 hover:to-pink-500 transition-all"
                        disabled={!newNote.trim()}
                      >
                        Save Note
                      </button>
                    </div>
                  </div>
                )}
                
                {/* Timeline */}
                <div className="flow-root">
                  <ul className="-mb-8">
                    {inquiry.actions.slice().reverse().map((action, actionIdx) => (
                      <li key={action.id}>
                        <div className="relative pb-8">
                          {actionIdx !== inquiry.actions.length - 1 ? (
                            <span
                              className="absolute top-4 left-4 -ml-px h-full w-0.5 bg-gray-200"
                              aria-hidden="true"
                            />
                          ) : null}
                          <div className="relative flex space-x-3">
                            <div>
                              <span className={`h-8 w-8 rounded-full flex items-center justify-center ring-8 ring-white ${getActionColor(action.type)} bg-white`}>
                                {getActionIcon(action.type)}
                              </span>
                            </div>
                            <div className="min-w-0 flex-1 pt-1.5 flex justify-between space-x-4">
                              <div>
                                <p className="text-sm text-gray-900">{action.description}</p>
                                
                                {action.type === 'note_added' && action.details?.notes && (
                                  <p className="mt-2 text-sm text-gray-600 bg-gray-50 p-2 rounded">
                                    {action.details.notes}
                                  </p>
                                )}
                                
                                {action.type === 'call_made' && action.details?.notes && (
                                  <p className="mt-2 text-sm text-gray-600 bg-gray-50 p-2 rounded">
                                    {action.details.notes}
                                  </p>
                                )}
                                
                                {action.type === 'meeting_scheduled' && action.details?.notes && (
                                  <p className="mt-2 text-sm text-gray-600 bg-gray-50 p-2 rounded">
                                    {action.details.notes}
                                  </p>
                                )}
                              </div>
                              <div className="text-right text-sm whitespace-nowrap text-gray-500">
                                <div>{formatDateTime(action.performedAt)}</div>
                                <div className="text-xs">{action.performedBy}</div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Status Card */}
            <div className="bg-white shadow-sm rounded-lg border border-gray-200">
              <div className="p-6">
                <h3 className="text-lg font-medium text-gray-900 mb-4">Status</h3>
                <label htmlFor="inquiry-status" className="sr-only">Inquiry status</label>
                <select
                  id="inquiry-status"
                  value={inquiry.status}
                  onChange={event => handleStatusChange(event.target.value as InquiryStatus)}
                  className={`w-full rounded-md border border-gray-300 p-3 text-sm font-medium ${getStatusColor(inquiry.status)}`}
                >
                  <option value="new">New</option>
                  <option value="in_review">In Review</option>
                  <option value="quoted">Quoted</option>
                  <option value="booked">Booked</option>
                  <option value="declined">Declined</option>
                </select>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="bg-white shadow-sm rounded-lg border border-gray-200">
              <div className="p-6">
                <h3 className="text-lg font-medium text-gray-900 mb-4">Quick Actions</h3>
                
                <div className="space-y-3">
                  {relatedQuote && (
                    <button
                      onClick={() => navigate(`/quotes/${relatedQuote.id}`)}
                      className="w-full rounded-md border border-aqua-200 bg-aqua-50 px-4 py-2 text-sm font-medium text-aqua-800 hover:bg-aqua-100"
                    >
                      Quote {relatedQuote.quoteNumber}
                    </button>
                  )}
                  {relatedOrder && (
                    <button
                      onClick={() => navigate(`/orders/${relatedOrder.id}`)}
                      className="w-full rounded-md border border-coral-200 bg-coral-50 px-4 py-2 text-sm font-medium text-coral-800 hover:bg-coral-100"
                    >
                      Order {relatedOrder.orderNumber}
                    </button>
                  )}
                  <button
                    onClick={handleSendEmail}
                    className="w-full inline-flex items-center justify-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md shadow-sm text-gray-700 bg-white hover:bg-gray-50 transition-colors"
                  >
                    <Mail className="h-4 w-4 mr-2" />
                    Send Email
                  </button>
                  
                  <button
                    onClick={handleCreateQuote}
                    className="w-full inline-flex items-center justify-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-gradient-to-r from-aqua-400 to-aqua-500 hover:from-aqua-500 hover:to-aqua-600 transition-all"
                  >
                    <FileText className="h-4 w-4 mr-2" />
                    {relatedQuote ? 'Edit Quote' : 'Create Quote'}
                  </button>
                  
                </div>
              </div>
            </div>

            {/* Metadata */}
            <div className="bg-white shadow-sm rounded-lg border border-gray-200">
              <div className="p-6">
                <h3 className="text-lg font-medium text-gray-900 mb-4">Inquiry Details</h3>
                
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Inquiry ID:</span>
                    <span className="font-medium text-gray-900">{inquiry.inquiryNumber || inquiry.id}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Submitted:</span>
                    <span className="font-medium text-gray-900">{formatDate(inquiry.submittedAt)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Last Updated:</span>
                    <span className="font-medium text-gray-900">{formatDate(inquiry.lastUpdated)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Assigned To:</span>
                    <span className="font-medium text-gray-900">{inquiry.assignedTo || 'Unassigned'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Type:</span>
                    <span className="font-medium text-gray-900 capitalize">{inquiry.type}</span>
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

export default InquiryDetail;