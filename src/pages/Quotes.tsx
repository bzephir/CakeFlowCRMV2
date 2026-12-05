import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import { mockSampleQuoteDetail, mockSampleQuotesDetail, mockQuotesList } from '../data/mockData';
import { generateDocumentNumber } from '../utils/documentNumbering';
import { formatDate, formatCurrency } from '../utils/formatters';
import { Plus, Search, Trash2, FileText, Clock, Receipt, CheckCircle2, XCircle, AlertCircle, DollarSign, TrendingUp, Mail, MoreVertical, Check } from 'lucide-react';

type QuoteSortKey = 'id' | 'customer' | 'dueDate' | 'eventType' | 'status' | 'amount';
type SortDirection = 'asc' | 'desc';
type DueDateFilter = 'all' | '7' | '14' | '30';

const QUOTE_STATUS_ORDER: Record<string, number> = {
  draft: 0,
  sent: 1,
  accepted: 2,
  rejected: 3,
  expired: 4,
};

const Quotes: React.FC = () => {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedQuotes, setSelectedQuotes] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [sortConfig, setSortConfig] = useState<{ key: QuoteSortKey; direction: SortDirection } | null>(null);
  const [eventTypeFilter, setEventTypeFilter] = useState('all');
  const [dueDateFilter, setDueDateFilter] = useState<DueDateFilter>('all');
  const [textFilters, setTextFilters] = useState<Record<string, string>>({ id: '', customer: '', amount: '' });

  const quotes = mockQuotesList;

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'accepted': return 'bg-mint-100 text-mint-800';
      case 'sent': return 'bg-aqua-100 text-aqua-800';
      case 'draft': return 'bg-gray-100 text-gray-800';
      case 'rejected': return 'bg-coral-100 text-coral-800';
      case 'expired': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'accepted': return <CheckCircle2 className="h-4 w-4 mr-1" />;
      case 'sent': return <Mail className="h-4 w-4 mr-1" />;
      case 'draft': return <FileText className="h-4 w-4 mr-1" />;
      case 'rejected': return <XCircle className="h-4 w-4 mr-1" />;
      case 'expired': return <Clock className="h-4 w-4 mr-1" />;
      default: return <AlertCircle className="h-4 w-4 mr-1" />;
    }
  };

  const handleViewQuote = (quoteId: string) => {
    navigate(`/quotes/${quoteId}`);
  };

  const handleCreateQuote = () => {
    const newQuoteNumber = generateDocumentNumber('quote');
    console.log('Creating new quote with number:', newQuoteNumber);
    navigate('/quotes/new', { state: { quoteNumber: newQuoteNumber } });
  };

  const handleEditQuote = (quoteId: string) => {
    navigate(`/quotes/${quoteId}/edit`);
  };

  const handleSendQuote = (quoteId: string) => {
    alert(`Email quote ${quoteId} to customer`);
  };

  const handleConvertToInvoice = (quoteId: string) => {
    const newInvoiceNumber = generateDocumentNumber('invoice');
    console.log('Converting quote to invoice with number:', newInvoiceNumber);
    navigate('/invoice/new', { state: { convertedFromQuote: quoteId, invoiceNumber: newInvoiceNumber } });
  };

  const handleDuplicateQuote = (quoteId: string) => {
    const newQuoteNumber = generateDocumentNumber('quote');
    console.log('Duplicating quote with new number:', newQuoteNumber);
    alert(`Duplicate quote ${quoteId} as ${newQuoteNumber}`);
  };

  const handleDeleteQuote = (quoteId: string) => {
    alert(`Delete quote ${quoteId}`);
  };

  const handleBulkAction = (action: 'send' | 'delete') => {
    if (selectedQuotes.length === 0) {
      alert('Please select at least one quote');
      return;
    }

    if (action === 'send') {
      alert(`Send ${selectedQuotes.length} quotes to customers`);
    } else if (action === 'delete') {
      alert(`Delete ${selectedQuotes.length} quotes`);
    }
  };

  const toggleSelectQuote = (quoteId: string) => {
    if (selectedQuotes.includes(quoteId)) {
      setSelectedQuotes(selectedQuotes.filter(id => id !== quoteId));
    } else {
      setSelectedQuotes([...selectedQuotes, quoteId]);
    }
  };

  const toggleSelectAll = () => {
    if (selectedQuotes.length === filteredQuotes.length) {
      setSelectedQuotes([]);
    } else {
      setSelectedQuotes(filteredQuotes.map(quote => quote.id));
    }
  };

  // Filter quotes based on search, status, and per-column filters
  const eventTypes = Array.from(new Set(quotes.map(q => q.eventType)));

  const filteredQuotes = quotes.filter(quote => {
    const matchesSearch = quote.customer.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         quote.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         quote.id.includes(searchTerm);
    const matchesStatus = statusFilter === 'all' || quote.status === statusFilter;
    const matchesEventType = eventTypeFilter === 'all' || quote.eventType === eventTypeFilter;

    let matchesDueDate = true;
    if (dueDateFilter !== 'all') {
      const due = new Date((quote as any).dueDate || quote.eventDate);
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      const end = new Date(startOfToday);
      end.setDate(end.getDate() + parseInt(dueDateFilter, 10));
      matchesDueDate = !isNaN(due.getTime()) && due >= startOfToday && due <= end;
    }

    const matchesText = (key: string, value: string) => {
      const t = textFilters[key];
      return !t || value.toLowerCase().includes(t.toLowerCase());
    };
    const matchesId = matchesText('id', quote.id);
    const matchesCustomer = matchesText('customer', quote.customer);
    const matchesAmount = matchesText('amount', `${formatCurrency(quote.amount)} ${quote.amount}`);

    return matchesSearch && matchesStatus && matchesEventType && matchesDueDate &&
      matchesId && matchesCustomer && matchesAmount;
  });

  const sortedQuotes = useMemo(() => {
    if (!sortConfig) return filteredQuotes;
    const { key, direction } = sortConfig;
    const val = (q: typeof quotes[number]): string | number | null => {
      switch (key) {
        case 'id': return q.id;
        case 'customer': return q.customer.toLowerCase();
        case 'dueDate': {
          const t = new Date((q as any).dueDate || q.eventDate).getTime();
          return isNaN(t) ? null : t;
        }
        case 'eventType': return (q.eventType || '').toLowerCase();
        case 'status': return QUOTE_STATUS_ORDER[q.status] ?? 99;
        case 'amount': return q.amount;
      }
    };
    return [...filteredQuotes].sort((a, b) => {
      const av = val(a);
      const bv = val(b);
      if (av === null && bv === null) return 0;
      if (av === null) return 1;
      if (bv === null) return -1;
      const cmp = typeof av === 'string' && typeof bv === 'string' ? av.localeCompare(bv) : (av as number) - (bv as number);
      return direction === 'asc' ? cmp : -cmp;
    });
  }, [filteredQuotes, sortConfig]);

  const handleSort = (key: QuoteSortKey, direction: SortDirection) => {
    setSortConfig({ key, direction });
    setCurrentPage(1);
    setOpenMenu(null);
  };

  const filterActiveFor = (key: string): boolean => {
    switch (key) {
      case 'status': return statusFilter !== 'all';
      case 'eventType': return eventTypeFilter !== 'all';
      case 'dueDate': return dueDateFilter !== 'all';
      case 'id': return !!textFilters.id;
      case 'customer': return !!textFilters.customer;
      case 'amount': return !!textFilters.amount;
      default: return false;
    }
  };

  const clearColumnFilter = (key: string) => {
    switch (key) {
      case 'status': setStatusFilter('all'); break;
      case 'eventType': setEventTypeFilter('all'); break;
      case 'dueDate': setDueDateFilter('all'); break;
      case 'id': setTextFilters(prev => ({ ...prev, id: '' })); break;
      case 'customer': setTextFilters(prev => ({ ...prev, customer: '' })); break;
      case 'amount': setTextFilters(prev => ({ ...prev, amount: '' })); break;
    }
    setCurrentPage(1);
  };

  const sortMenuSection = (key: QuoteSortKey) => (
    <div className="py-1 border-b border-gray-100">
      <p className="px-3 py-1 text-xs font-medium text-gray-500 uppercase tracking-wider">Sort</p>
      <button onClick={() => handleSort(key, 'asc')} className="w-full flex items-center justify-between px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">
        <span>Ascending</span>
        {sortConfig?.key === key && sortConfig.direction === 'asc' && <Check className="h-3.5 w-3.5 text-coral-600" />}
      </button>
      <button onClick={() => handleSort(key, 'desc')} className="w-full flex items-center justify-between px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">
        <span>Descending</span>
        {sortConfig?.key === key && sortConfig.direction === 'desc' && <Check className="h-3.5 w-3.5 text-coral-600" />}
      </button>
      <button onClick={() => { if (sortConfig?.key === key) setSortConfig(null); setCurrentPage(1); }} className="w-full px-3 py-1.5 text-left text-sm text-gray-700 hover:bg-gray-50">
        Clear
      </button>
    </div>
  );

  const optionsMenuSection = (
    title: string,
    options: { value: string; label: string }[],
    current: string,
    onPick: (value: string) => void
  ) => (
    <div className="py-1 border-b border-gray-100">
      <p className="px-3 py-1 text-xs font-medium text-gray-500 uppercase tracking-wider">{title}</p>
      {options.map(option => (
        <button
          key={option.value}
          onClick={() => { onPick(option.value); setCurrentPage(1); }}
          className="w-full flex items-center justify-between px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
        >
          <span>{option.label}</span>
          {current === option.value && <Check className="h-3.5 w-3.5 text-coral-600" />}
        </button>
      ))}
    </div>
  );

  const textMenuSection = (key: string, placeholder: string) => (
    <div className="py-1 border-b border-gray-100">
      <p className="px-3 py-1 text-xs font-medium text-gray-500 uppercase tracking-wider">Filter</p>
      <div className="px-3 py-1">
        <input
          type="text"
          value={textFilters[key] || ''}
          onChange={(e) => { setTextFilters(prev => ({ ...prev, [key]: e.target.value })); setCurrentPage(1); }}
          placeholder={placeholder}
          className="w-full px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:border-coral-500"
        />
      </div>
    </div>
  );

  const clearAllMenuSection = (key: string) => (
    <div className="py-1">
      <button onClick={() => clearColumnFilter(key)} className="w-full px-3 py-1.5 text-left text-sm text-coral-600 hover:bg-gray-50">
        Clear all filters
      </button>
    </div>
  );

  const columnHeader = (key: string, label: string, widthClass: string, menuContent: React.ReactNode) => (
    <div className={`${widthClass} text-left border-r border-gray-200 pr-2 group`}>
      <div className="flex items-center justify-between gap-1">
        <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">{label}</span>
        <div className="relative">
          <button
            onClick={() => setOpenMenu(openMenu === key ? null : key)}
            className={`p-0.5 rounded transition-colors ${filterActiveFor(key) ? 'text-coral-600' : 'text-gray-400 group-hover:text-gray-600'}`}
            title={`Sort or filter ${label}`}
          >
            <MoreVertical className="h-3.5 w-3.5" />
          </button>
          {filterActiveFor(key) && (
            <span className="absolute -top-1 -right-1 h-1.5 w-1.5 rounded-full bg-coral-500 pointer-events-none"></span>
          )}
          {openMenu === key && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setOpenMenu(null)} />
              <div className="absolute right-0 top-full mt-1 w-48 bg-white border border-gray-200 rounded-md shadow-lg z-20 text-left">
                {menuContent}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );

  const quoteStats = useMemo(() => {
    const total = filteredQuotes.length;
    const totalAmount = filteredQuotes.reduce((sum, quote) => sum + quote.amount, 0);
    const draftCount = filteredQuotes.filter(q => q.status === 'draft').length;
    const sentCount = filteredQuotes.filter(q => q.status === 'sent').length;
    const acceptedCount = filteredQuotes.filter(q => q.status === 'accepted').length;
    const rejectedCount = filteredQuotes.filter(q => q.status === 'rejected').length;
    const expiredCount = filteredQuotes.filter(q => q.status === 'expired').length;

    const today = new Date();
    const sevenDaysFromNow = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
    const expiringSoonCount = filteredQuotes.filter(q => {
      const expiryDate = new Date(q.expiryDate);
      return expiryDate >= today && expiryDate <= sevenDaysFromNow && q.status === 'sent';
    }).length;

    const averageValue = total > 0 ? totalAmount / total : 0;
    const acceptanceRate = sentCount + acceptedCount > 0
      ? ((acceptedCount / (sentCount + acceptedCount + rejectedCount)) * 100).toFixed(0)
      : 0;

    return {
      total,
      totalAmount,
      draftCount,
      sentCount,
      acceptedCount,
      rejectedCount,
      expiredCount,
      expiringSoonCount,
      averageValue,
      acceptanceRate,
    };
  }, [filteredQuotes]);

  const handleSummaryFilter = (status: string) => {
    if (statusFilter === status) {
      setStatusFilter('all');
    } else {
      setStatusFilter(status);
    }
  };

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentQuotes = sortedQuotes.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredQuotes.length / itemsPerPage);

  const paginate = (pageNumber: number) => setCurrentPage(pageNumber);

  return (
    <div className="p-6">
      <Header title="Quotes" icon={Receipt} />
      {/* Actions Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div className="flex flex-col sm:flex-row gap-4 flex-1">
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-4 w-4 text-gray-400" />
            </div>
            <input
              type="text"
              placeholder="Search quotes..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="block w-full sm:w-64 pl-10 pr-3 py-2 border border-gray-300 rounded-md leading-5 bg-white placeholder-gray-500 focus:outline-none focus:placeholder-gray-400 focus:border-coral-500 text-sm"
            />
          </div>

          <div className="relative">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="block w-full sm:w-36 pl-3 pr-8 py-2 border border-gray-300 rounded-md leading-5 bg-white focus:outline-none focus:border-coral-500 text-sm"
            >
              <option value="all">All Statuses</option>
              <option value="draft">Draft</option>
              <option value="sent">Sent</option>
              <option value="accepted">Accepted</option>
              <option value="rejected">Rejected</option>
              <option value="expired">Expired</option>
            </select>
          </div>
        </div>

        <button
          onClick={handleCreateQuote}
          className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-gradient-to-r from-coral-400 to-pink-400 hover:from-coral-500 hover:to-pink-500 focus:outline-none focus:ring-offset-2 transition-all"
        >
          <Plus className="h-4 w-4 mr-2" />
          Create Quote
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="w-8 h-8 bg-gradient-to-r from-coral-400 to-coral-500 rounded-full flex items-center justify-center">
                <DollarSign className="h-4 w-4 text-white" />
              </div>
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-gray-500">Total Value</p>
              <p className="text-lg font-semibold text-gray-900">{formatCurrency(quoteStats.totalAmount)}</p>
            </div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="w-8 h-8 bg-gradient-to-r from-aqua-400 to-aqua-500 rounded-full flex items-center justify-center">
                <Mail className="h-4 w-4 text-white" />
              </div>
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-gray-500">Sent</p>
              <p className="text-lg font-semibold text-gray-900">{quoteStats.sentCount}</p>
            </div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="w-8 h-8 bg-gradient-to-r from-mint-400 to-mint-500 rounded-full flex items-center justify-center">
                <CheckCircle2 className="h-4 w-4 text-white" />
              </div>
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-gray-500">Accepted</p>
              <p className="text-lg font-semibold text-gray-900">{quoteStats.acceptedCount}</p>
            </div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="w-8 h-8 bg-gradient-to-r from-green-400 to-green-500 rounded-full flex items-center justify-center">
                <TrendingUp className="h-4 w-4 text-white" />
              </div>
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-gray-500">Acceptance Rate</p>
              <p className="text-lg font-semibold text-gray-900">{quoteStats.acceptanceRate}%</p>
            </div>
          </div>
        </div>
      </div>

      {/* Bulk Actions */}
      {selectedQuotes.length > 0 && (
        <div className="mb-4 flex items-center gap-2">
          <span className="text-sm text-gray-500">
            {selectedQuotes.length} selected
          </span>
          <button
            onClick={() => handleBulkAction('send')}
            className="inline-flex items-center px-3 py-1 border border-gray-300 text-xs font-medium rounded-md shadow-sm text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-offset-2 transition-colors"
          >
            <Mail className="h-3 w-3 mr-1" />
            Send
          </button>
          <button
            onClick={() => handleBulkAction('delete')}
            className="inline-flex items-center px-3 py-1 border border-gray-300 text-xs font-medium rounded-md shadow-sm text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-offset-2 transition-colors"
          >
            <Trash2 className="h-3 w-3 mr-1" />
            Delete
          </button>
        </div>
      )}

      {/* Quotes Header */}
      <div className="bg-gray-50 rounded-t-lg border border-gray-200 border-b-0">
        <div className="flex items-center justify-between px-4 py-2 border-b border-gray-200">
          <div className="flex items-center space-x-4 flex-1">
            <div className="w-8 flex justify-center">
              <input
                type="checkbox"
                checked={selectedQuotes.length === filteredQuotes.length && filteredQuotes.length > 0}
                onChange={toggleSelectAll}
                className="h-4 w-4 text-coral-600 border-gray-300 rounded"
              />
            </div>
            <div className="w-40 border-r border-gray-200 pr-2 group">
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">Quote #</span>
                <div className="relative">
                  <button
                    onClick={() => setOpenMenu(openMenu === 'id' ? null : 'id')}
                    className={`p-0.5 rounded transition-colors ${filterActiveFor('id') ? 'text-coral-600' : 'text-gray-400 group-hover:text-gray-600'}`}
                    title="Sort or filter Quote #"
                  >
                    <MoreVertical className="h-3.5 w-3.5" />
                  </button>
                  {filterActiveFor('id') && (
                    <span className="absolute -top-1 -right-1 h-1.5 w-1.5 rounded-full bg-coral-500 pointer-events-none"></span>
                  )}
                  {openMenu === 'id' && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setOpenMenu(null)} />
                      <div className="absolute right-0 top-full mt-1 w-48 bg-white border border-gray-200 rounded-md shadow-lg z-20 text-left">
                        {sortMenuSection('id')}
                        {textMenuSection('id', 'Contains...')}
                        {clearAllMenuSection('id')}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
            {columnHeader('customer', 'Customer', 'flex-1', <>
              {sortMenuSection('customer')}
              {textMenuSection('customer', 'Contains...')}
              {clearAllMenuSection('customer')}
            </>)}
            {columnHeader('dueDate', 'Due Date', 'w-28', <>
              {sortMenuSection('dueDate')}
              {optionsMenuSection('Show due in', [
                { value: 'all', label: 'Any date' },
                { value: '7', label: 'Next 7 days' },
                { value: '14', label: 'Next 14 days' },
                { value: '30', label: 'Next 30 days' },
              ], dueDateFilter, (v) => setDueDateFilter(v as DueDateFilter))}
              {clearAllMenuSection('dueDate')}
            </>)}
            {columnHeader('eventType', 'Event Type', 'w-28', <>
              {sortMenuSection('eventType')}
              {optionsMenuSection('Event type', [
                { value: 'all', label: 'All types' },
                ...eventTypes.map(t => ({ value: t, label: t.charAt(0).toUpperCase() + t.slice(1) })),
              ], eventTypeFilter, (v) => setEventTypeFilter(v))}
              {clearAllMenuSection('eventType')}
            </>)}
            {columnHeader('status', 'Status', 'w-28', <>
              {sortMenuSection('status')}
              {optionsMenuSection('Status', [
                { value: 'all', label: 'All statuses' },
                { value: 'draft', label: 'Draft' },
                { value: 'sent', label: 'Sent' },
                { value: 'accepted', label: 'Accepted' },
                { value: 'rejected', label: 'Rejected' },
                { value: 'expired', label: 'Expired' },
              ], statusFilter, (v) => setStatusFilter(v))}
              {clearAllMenuSection('status')}
            </>)}
            {columnHeader('amount', 'Total', 'w-28', <>
              {sortMenuSection('amount')}
              {textMenuSection('amount', 'Contains...')}
              {clearAllMenuSection('amount')}
            </>)}
          </div>
          <div className="w-28 pl-3">
            <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</span>
          </div>
        </div>
      </div>

      {/* Quotes List */}
      <div className="space-y-0">
        {currentQuotes.map((quote, index) => {
          const dueDate = new Date((quote as any).dueDate || quote.eventDate);
          const formattedDueDate = `${String(dueDate.getMonth() + 1).padStart(2, '0')}/${String(dueDate.getDate()).padStart(2, '0')}/${dueDate.getFullYear()}`;
          const isStriped = index % 2 === 1;

          return (
            <div key={quote.id} className={`border-l border-r border-b border-gray-200 shadow-sm overflow-hidden transition-colors hover:bg-aqua-100/50 ${
              isStriped ? 'bg-aqua-50' : 'bg-white'
            }`}>
              <div className="flex items-center justify-between px-4 py-2">
                <div className="flex items-center space-x-4 flex-1">
                  <div className="w-8 flex justify-center">
                    <input
                      type="checkbox"
                      checked={selectedQuotes.includes(quote.id)}
                      onChange={() => toggleSelectQuote(quote.id)}
                      className="h-4 w-4 text-coral-600 border-gray-300 rounded"
                    />
                  </div>
                  <div className="w-40 border-r border-gray-200">
                    <a
                      href={`#/quotes/${quote.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        handleViewQuote(quote.id);
                      }}
                      className="text-sm font-medium text-gray-700 hover:text-aqua-600 transition-colors"
                    >
                      {quote.id}
                    </a>
                  </div>
                  <div className="flex-1 min-w-0 text-left border-r border-gray-200">
                    <span className="text-sm font-medium text-gray-700 truncate block">{quote.customer}</span>
                  </div>
                  <div className="w-28 text-left border-r border-gray-200">
                    <span className="text-sm text-gray-700">{formattedDueDate}</span>
                  </div>
                  <div className="w-28 text-left border-r border-gray-200">
                    <span className="text-sm text-gray-700 capitalize">{quote.eventType}</span>
                  </div>
                  <div className="w-28 text-left border-r border-gray-200">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${getStatusColor(quote.status)}`}>
                      {getStatusIcon(quote.status)}
                      {quote.status.charAt(0).toUpperCase() + quote.status.slice(1)}
                    </span>
                  </div>
                  <div className="w-28 text-right border-r border-gray-200 pr-3">
                    <span className="text-sm font-medium text-gray-900">{formatCurrency(quote.amount)}</span>
                  </div>
                </div>
                <div className="w-28 flex justify-start pl-3">
                  <button
                    onClick={() => handleDeleteQuote(quote.id)}
                    className="inline-flex items-center px-2 py-1 text-xs font-medium text-coral-600 rounded border border-coral-300 bg-coral-100 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow hover:bg-coral-200 hover:border-coral-400"
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5 mr-1" />
                    Delete
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* No Results */}
      {filteredQuotes.length === 0 && (
        <div className="text-center py-12">
          <div className="text-gray-500 text-lg">No quotes found</div>
          <div className="text-gray-400 text-sm mt-2">
            {searchTerm || statusFilter !== 'all'
              ? 'Try adjusting your search or filter criteria'
              : 'Get started by creating your first quote'
            }
          </div>
        </div>
      )}

      {/* Pagination */}
      {filteredQuotes.length > 0 && (
        <div className="flex items-center justify-between mt-6">
          <div className="text-sm text-gray-500">
            Showing {indexOfFirstItem + 1} to {Math.min(indexOfLastItem, filteredQuotes.length)} of {filteredQuotes.length} quotes
          </div>
          <div className="flex space-x-2">
            <button
              onClick={() => paginate(currentPage - 1)}
              disabled={currentPage === 1}
              className={`px-3 py-1 border rounded-md text-sm ${
                currentPage === 1
                  ? 'border-gray-200 text-gray-400 cursor-not-allowed'
                  : 'border-gray-300 text-gray-700 hover:bg-gray-50'
              }`}
            >
              Previous
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((number) => (
              <button
                key={number}
                onClick={() => paginate(number)}
                className={`px-3 py-1 border rounded-md text-sm ${
                  currentPage === number
                    ? 'bg-coral-100 border-coral-500 text-coral-600'
                    : 'border-gray-300 text-gray-700 hover:bg-gray-50'
                }`}
              >
                {number}
              </button>
            ))}
            <button
              onClick={() => paginate(currentPage + 1)}
              disabled={currentPage === totalPages}
              className={`px-3 py-1 border rounded-md text-sm ${
                currentPage === totalPages
                  ? 'border-gray-200 text-gray-400 cursor-not-allowed'
                  : 'border-gray-300 text-gray-700 hover:bg-gray-50'
              }`}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Quotes;
