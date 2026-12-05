import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useInvoiceContext } from '../context/InvoiceContext';
import Header from '../components/Header';
import { formatCurrency } from '../utils/formatters';
import { generateDocumentNumber } from '../utils/documentNumbering';
import { getInvoiceStatusColor, getInvoiceStatusText } from '../data/mockData';
import { Plus, Search, Mail, Trash2, CheckCircle2, DollarSign, Clock, CreditCard, AlertCircle, Hourglass, Ban, TrendingUp, MoreVertical, Check } from 'lucide-react';

type InvoiceSortKey = 'id' | 'customer' | 'dueDate' | 'eventType' | 'status' | 'nextPayment' | 'total' | 'lastPayment' | 'balance';
type SortDirection = 'asc' | 'desc';
type DateWindowFilter = 'all' | '7' | '14' | '30';

const INVOICE_STATUS_ORDER: Record<string, number> = {
  draft: 0,
  pending: 1,
  deposit_paid: 2,
  partial: 3,
  paid: 4,
  overdue: 5,
  cancelled: 6,
};

const Invoices: React.FC = () => {
  const navigate = useNavigate();
  const { invoices, deleteInvoice } = useInvoiceContext();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedInvoices, setSelectedInvoices] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [sortConfig, setSortConfig] = useState<{ key: InvoiceSortKey; direction: SortDirection } | null>(null);
  const [eventTypeFilter, setEventTypeFilter] = useState('all');
  const [dueDateFilter, setDueDateFilter] = useState<DateWindowFilter>('all');
  const [nextPaymentFilter, setNextPaymentFilter] = useState<DateWindowFilter>('all');
  const [textFilters, setTextFilters] = useState<Record<string, string>>({ id: '', customer: '', total: '', lastPayment: '', balance: '' });

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pending': return <Hourglass className="h-4 w-4 mr-1" />;
      case 'deposit_paid': return <CreditCard className="h-4 w-4 mr-1" />;
      case 'partial': return <Clock className="h-4 w-4 mr-1" />;
      case 'paid': return <CheckCircle2 className="h-4 w-4 mr-1" />;
      case 'overdue': return <AlertCircle className="h-4 w-4 mr-1" />;
      case 'cancelled': return <Ban className="h-4 w-4 mr-1" />;
      default: return <Clock className="h-4 w-4 mr-1" />;
    }
  };

  const handleViewInvoice = (invoiceId: string) => {
    navigate(`/invoices/${invoiceId}`);
  };

  const handleCreateInvoice = () => {
    // Generate new invoice number and navigate to create invoice page
    const newInvoiceNumber = generateDocumentNumber('invoice');
    console.log('Creating new invoice with number:', newInvoiceNumber);
    navigate('/invoice/new', { state: { invoiceNumber: newInvoiceNumber } });
  };

  const handleEditInvoice = (invoiceId: string) => {
    // Navigate to invoice edit page
    navigate(`/invoice/${invoiceId}/edit`);
  };

  const handleDeleteInvoice = (invoiceId: string) => {
    // Delete invoice
    if (confirm('Are you sure you want to delete this invoice?')) {
      deleteInvoice(invoiceId);
      alert(`Invoice ${invoiceId} deleted successfully!`);
    }
  };

  const handleBulkAction = (action: 'send' | 'delete') => {
    if (selectedInvoices.length === 0) {
      alert('Please select at least one invoice');
      return;
    }

    if (action === 'send') {
      alert(`Send ${selectedInvoices.length} invoices to customers`);
    } else if (action === 'delete') {
      alert(`Delete ${selectedInvoices.length} invoices`);
    }
  };

  const toggleSelectInvoice = (invoiceId: string) => {
    if (selectedInvoices.includes(invoiceId)) {
      setSelectedInvoices(selectedInvoices.filter(id => id !== invoiceId));
    } else {
      setSelectedInvoices([...selectedInvoices, invoiceId]);
    }
  };

  const toggleSelectAll = () => {
    if (selectedInvoices.length === filteredInvoices.length) {
      setSelectedInvoices([]);
    } else {
      setSelectedInvoices(filteredInvoices.map(invoice => invoice.id));
    }
  };

  // Filter invoices based on search and per-column filters
  const eventTypes = Array.from(new Set(invoices.map(inv => inv.eventType)));

  const inWindow = (iso: string | undefined, filter: DateWindowFilter): boolean => {
    if (filter === 'all') return true;
    if (!iso) return false;
    const d = new Date(iso);
    if (isNaN(d.getTime())) return false;
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const end = new Date(startOfToday);
    end.setDate(end.getDate() + parseInt(filter, 10));
    return d >= startOfToday && d <= end;
  };

  const filteredInvoices = invoices.filter(invoice => {
    const fullName = `${invoice.firstName} ${invoice.lastName}`;
    const matchesSearch = fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         invoice.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         invoice.id.includes(searchTerm);
    const matchesStatus = statusFilter === 'all' || invoice.status === statusFilter;
    const matchesEventType = eventTypeFilter === 'all' || invoice.eventType === eventTypeFilter;
    const matchesDueDate = inWindow(invoice.dueDate, dueDateFilter);
    const matchesNextPayment = inWindow(invoice.nextPaymentDueDate || invoice.dueDate, nextPaymentFilter);

    const matchesText = (key: string, value: string) => {
      const t = textFilters[key];
      return !t || value.toLowerCase().includes(t.toLowerCase());
    };
    const matchesId = matchesText('id', invoice.id);
    const matchesCustomer = matchesText('customer', fullName);
    const matchesTotal = matchesText('total', `${formatCurrency(invoice.total)} ${invoice.total}`);
    const matchesLastPayment = matchesText('lastPayment', `${formatCurrency(invoice.amountPaid)} ${invoice.amountPaid}`);
    const matchesBalance = matchesText('balance', `${formatCurrency(invoice.balance)} ${invoice.balance}`);

    return matchesSearch && matchesStatus && matchesEventType && matchesDueDate && matchesNextPayment &&
      matchesId && matchesCustomer && matchesTotal && matchesLastPayment && matchesBalance;
  });

  const invoiceStats = useMemo(() => {
    const total = filteredInvoices.length;
    const totalInvoiced = filteredInvoices.reduce((sum, inv) => sum + inv.total, 0);
    const totalPaid = filteredInvoices.reduce((sum, inv) => sum + inv.amountPaid, 0);
    const totalOutstanding = filteredInvoices.reduce((sum, inv) => sum + inv.balance, 0);

    const pendingCount = filteredInvoices.filter(i => i.status === 'pending').length;
    const depositPaidCount = filteredInvoices.filter(i => i.status === 'deposit_paid').length;
    const partialCount = filteredInvoices.filter(i => i.status === 'partial').length;
    const paidCount = filteredInvoices.filter(i => i.status === 'paid').length;
    const overdueCount = filteredInvoices.filter(i => i.status === 'overdue').length;
    const cancelledCount = filteredInvoices.filter(i => i.status === 'cancelled').length;

    const collectionRate = totalInvoiced > 0
      ? ((totalPaid / totalInvoiced) * 100).toFixed(0)
      : 0;

    const averageValue = total > 0 ? totalInvoiced / total : 0;

    return {
      total,
      totalInvoiced,
      totalPaid,
      totalOutstanding,
      pendingCount,
      depositPaidCount,
      partialCount,
      paidCount,
      overdueCount,
      cancelledCount,
      collectionRate,
      averageValue,
    };
  }, [filteredInvoices]);

  const sortedFiltered = useMemo(() => {
    if (!sortConfig) return filteredInvoices;
    const { key, direction } = sortConfig;
    const val = (inv: typeof invoices[number]): string | number | null => {
      switch (key) {
        case 'id': return inv.id;
        case 'customer': return `${inv.firstName} ${inv.lastName}`.toLowerCase();
        case 'dueDate': {
          const t = new Date(inv.dueDate).getTime();
          return isNaN(t) ? null : t;
        }
        case 'nextPayment': {
          const t = new Date(inv.nextPaymentDueDate || inv.dueDate).getTime();
          return isNaN(t) ? null : t;
        }
        case 'eventType': return (inv.eventType || '').toLowerCase();
        case 'status': return INVOICE_STATUS_ORDER[inv.status] ?? 99;
        case 'total': return inv.total;
        case 'lastPayment': return inv.amountPaid;
        case 'balance': return inv.balance;
      }
    };
    return [...filteredInvoices].sort((a, b) => {
      const av = val(a);
      const bv = val(b);
      if (av === null && bv === null) return 0;
      if (av === null) return 1;
      if (bv === null) return -1;
      const cmp = typeof av === 'string' && typeof bv === 'string' ? av.localeCompare(bv) : (av as number) - (bv as number);
      return direction === 'asc' ? cmp : -cmp;
    });
  }, [filteredInvoices, sortConfig]);

  const handleSort = (key: InvoiceSortKey, direction: SortDirection) => {
    setSortConfig({ key, direction });
    setCurrentPage(1);
    setOpenMenu(null);
  };

  const filterActiveFor = (key: string): boolean => {
    switch (key) {
      case 'status': return statusFilter !== 'all';
      case 'eventType': return eventTypeFilter !== 'all';
      case 'dueDate': return dueDateFilter !== 'all';
      case 'nextPayment': return nextPaymentFilter !== 'all';
      case 'id': return !!textFilters.id;
      case 'customer': return !!textFilters.customer;
      case 'total': return !!textFilters.total;
      case 'lastPayment': return !!textFilters.lastPayment;
      case 'balance': return !!textFilters.balance;
      default: return false;
    }
  };

  const clearColumnFilter = (key: string) => {
    switch (key) {
      case 'status': setStatusFilter('all'); break;
      case 'eventType': setEventTypeFilter('all'); break;
      case 'dueDate': setDueDateFilter('all'); break;
      case 'nextPayment': setNextPaymentFilter('all'); break;
      case 'id': setTextFilters(prev => ({ ...prev, id: '' })); break;
      case 'customer': setTextFilters(prev => ({ ...prev, customer: '' })); break;
      case 'total': setTextFilters(prev => ({ ...prev, total: '' })); break;
      case 'lastPayment': setTextFilters(prev => ({ ...prev, lastPayment: '' })); break;
      case 'balance': setTextFilters(prev => ({ ...prev, balance: '' })); break;
    }
    setCurrentPage(1);
  };

  const sortMenuSection = (key: InvoiceSortKey) => (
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
    <div className={`${widthClass} shrink-0 text-left border-r border-gray-200 pr-2 group`}>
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

  // Pagination
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentInvoices = sortedFiltered.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredInvoices.length / itemsPerPage);

  const paginate = (pageNumber: number) => setCurrentPage(pageNumber);

  return (
    <div className="p-6">
      <Header title="Invoice" icon={DollarSign} />
        {/* Actions Bar */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 mt-4">
          <div className="flex flex-col sm:flex-row gap-4 flex-1">
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-gray-400" />
              </div>
              <input
                type="text"
                placeholder="Search invoices..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="block w-full sm:w-64 pl-10 pr-3 py-2 border border-gray-300 rounded-md leading-5 bg-white placeholder-gray-500 focus:outline-none focus:placeholder-gray-400 focus:border-coral-500 text-sm"
              />
            </div>
          </div>
          
          <button
            onClick={handleCreateInvoice}
            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-gradient-to-r from-coral-400 to-pink-400 hover:from-coral-500 hover:to-pink-500 focus:outline-none focus:ring-offset-2 transition-all"
          >
            <Plus className="h-4 w-4 mr-2" />
            Create Invoice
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
                <p className="text-sm font-medium text-gray-500">Total Invoiced</p>
                <p className="text-lg font-semibold text-gray-900">{formatCurrency(invoiceStats.totalInvoiced)}</p>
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
                <p className="text-sm font-medium text-gray-500">Paid</p>
                <p className="text-lg font-semibold text-gray-900">{invoiceStats.paidCount}</p>
              </div>
            </div>
          </div>

          <div className="bg-white p-4 rounded-lg border border-gray-200">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-gradient-to-r from-pink-400 to-pink-500 rounded-full flex items-center justify-center">
                  <AlertCircle className="h-4 w-4 text-white" />
                </div>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-500">Overdue</p>
                <p className="text-lg font-semibold text-gray-900">{invoiceStats.overdueCount}</p>
              </div>
            </div>
          </div>

          <div className="bg-white p-4 rounded-lg border border-gray-200">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-gradient-to-r from-aqua-400 to-aqua-500 rounded-full flex items-center justify-center">
                  <TrendingUp className="h-4 w-4 text-white" />
                </div>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-500">Outstanding</p>
                <p className="text-lg font-semibold text-gray-900">{formatCurrency(invoiceStats.totalOutstanding)}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Bulk Actions */}
        {selectedInvoices.length > 0 && (
          <div className="mb-4 flex items-center gap-2">
            <span className="text-sm text-gray-500">
              {selectedInvoices.length} selected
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

        {/* Invoices Header */}
        <div className="overflow-x-auto">
        <div className="bg-gray-50 rounded-t-lg border border-gray-200 border-b-0 min-w-[1596px]">
          <div className="flex items-center justify-between px-4 py-2 border-b border-gray-200 min-w-[1596px]">
            <div className="flex items-center space-x-4 flex-1">
              <div className="w-8 shrink-0 flex justify-center">
                <input
                  type="checkbox"
                  checked={selectedInvoices.length === filteredInvoices.length && filteredInvoices.length > 0}
                  onChange={toggleSelectAll}
                  className="h-4 w-4 text-coral-600 border-gray-300 rounded"
                />
              </div>
              {columnHeader('id', 'Invoice #', 'w-32', <>
                {sortMenuSection('id')}
                {textMenuSection('id', 'Contains...')}
                {clearAllMenuSection('id')}
              </>)}
              {columnHeader('customer', 'Customer', 'w-[300px]', <>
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
                ], dueDateFilter, (v) => setDueDateFilter(v as DateWindowFilter))}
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
              {columnHeader('status', 'Status', 'w-32', <>
                {sortMenuSection('status')}
                {optionsMenuSection('Status', [
                  { value: 'all', label: 'All statuses' },
                  { value: 'draft', label: 'Draft' },
                  { value: 'pending', label: 'Pending' },
                  { value: 'deposit_paid', label: 'Deposit Paid' },
                  { value: 'partial', label: 'Partial' },
                  { value: 'paid', label: 'Paid' },
                  { value: 'overdue', label: 'Overdue' },
                  { value: 'cancelled', label: 'Cancelled' },
                ], statusFilter, (v) => setStatusFilter(v))}
                {clearAllMenuSection('status')}
              </>)}
              {columnHeader('nextPayment', 'Next Payment Date', 'w-36', <>
                {sortMenuSection('nextPayment')}
                {optionsMenuSection('Show due in', [
                  { value: 'all', label: 'Any date' },
                  { value: '7', label: 'Next 7 days' },
                  { value: '14', label: 'Next 14 days' },
                  { value: '30', label: 'Next 30 days' },
                ], nextPaymentFilter, (v) => setNextPaymentFilter(v as DateWindowFilter))}
                {clearAllMenuSection('nextPayment')}
              </>)}
              {columnHeader('total', 'Total', 'w-24', <>
                {sortMenuSection('total')}
                {textMenuSection('total', 'Contains...')}
                {clearAllMenuSection('total')}
              </>)}
              {columnHeader('lastPayment', 'Last Payment', 'w-28', <>
                {sortMenuSection('lastPayment')}
                {textMenuSection('lastPayment', 'Contains...')}
                {clearAllMenuSection('lastPayment')}
              </>)}
              {columnHeader('balance', 'Balance Due', 'w-28', <>
                {sortMenuSection('balance')}
                {textMenuSection('balance', 'Contains...')}
                {clearAllMenuSection('balance')}
              </>)}
            </div>
            <div className="w-28 pl-3 shrink-0">
              <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</span>
            </div>
          </div>
        </div>

        {/* Invoices List */}
        <div className="space-y-0">
          {currentInvoices.map((invoice, index) => {
            const dueDate = new Date(invoice.dueDate);
            const formattedDueDate = `${String(dueDate.getMonth() + 1).padStart(2, '0')}/${String(dueDate.getDate()).padStart(2, '0')}/${dueDate.getFullYear()}`;
            const nextPaymentSource = invoice.nextPaymentDueDate || invoice.dueDate;
            const nextPaymentDate = new Date(nextPaymentSource);
            const formattedNextPayment = `${String(nextPaymentDate.getMonth() + 1).padStart(2, '0')}/${String(nextPaymentDate.getDate()).padStart(2, '0')}/${nextPaymentDate.getFullYear()}`;
            const isStriped = index % 2 === 1;

            return (
            <div key={invoice.id} className={`border-l border-r border-b border-gray-200 shadow-sm transition-colors hover:bg-aqua-100/50 min-w-[1596px] ${
              isStriped ? 'bg-aqua-50' : 'bg-white'
            }`}>
              <div className="flex items-center justify-between px-4 py-2 min-w-[1596px]">
                <div className="flex items-center space-x-4 flex-1">
                  <div className="w-8 shrink-0 flex justify-center">
                    <input
                      type="checkbox"
                      checked={selectedInvoices.includes(invoice.id)}
                      onChange={() => toggleSelectInvoice(invoice.id)}
                      className="h-4 w-4 text-coral-600 border-gray-300 rounded"
                    />
                  </div>
                  <div className="w-32 shrink-0 border-r border-gray-200">
                    <span className="text-sm font-medium text-gray-700 cursor-pointer hover:text-aqua-600 transition-colors" onClick={() => handleViewInvoice(invoice.id)}>
                      {invoice.id}
                    </span>
                  </div>
                  <div className="w-[300px] shrink-0 text-left border-r border-gray-200">
                    <span className="text-sm font-medium text-gray-700 truncate block">{invoice.firstName} {invoice.lastName}</span>
                  </div>
                  <div className="w-28 shrink-0 text-left border-r border-gray-200">
                    <span className="text-sm text-gray-700">{formattedDueDate}</span>
                  </div>
                  <div className="w-28 shrink-0 text-left border-r border-gray-200">
                    <span className="text-sm text-gray-700 capitalize">{invoice.eventType}</span>
                  </div>
                  <div className="w-32 shrink-0 text-left border-r border-gray-200">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${getInvoiceStatusColor(invoice.status)}`}>
                      {getStatusIcon(invoice.status)}
                      {getInvoiceStatusText(invoice.status)}
                    </span>
                  </div>
                  <div className="w-36 shrink-0 text-left border-r border-gray-200">
                    <span className="text-sm text-gray-700">{formattedNextPayment}</span>
                  </div>
                  <div className="w-24 shrink-0 text-right border-r border-gray-200 pr-3">
                    <span className="text-sm font-medium text-gray-900">{formatCurrency(invoice.total)}</span>
                  </div>
                  <div className="w-28 shrink-0 text-right border-r border-gray-200 pr-3">
                    <span className="text-sm font-medium text-gray-900">{formatCurrency(invoice.amountPaid)}</span>
                  </div>
                  <div className="w-28 shrink-0 text-right border-r border-gray-200 pr-3">
                    <span className="text-sm font-medium text-gray-900">{formatCurrency(invoice.balance)}</span>
                  </div>
                </div>
                <div className="w-28 shrink-0 flex justify-start pl-3">
                  <button
                    onClick={() => handleDeleteInvoice(invoice.id)}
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
        </div>

        {/* No Results */}
        {filteredInvoices.length === 0 && (
          <div className="text-center py-12">
            <div className="text-gray-500 text-lg">No invoices found</div>
            <div className="text-gray-400 text-sm mt-2">
              {searchTerm || statusFilter !== 'all' 
                ? 'Try adjusting your search or filter criteria'
                : 'Get started by creating your first invoice'
              }
            </div>
          </div>
        )}

        {/* Pagination */}
        {filteredInvoices.length > 0 && (
          <div className="flex items-center justify-between mt-6">
            <div className="text-sm text-gray-500">
              Showing {indexOfFirstItem + 1} to {Math.min(indexOfLastItem, filteredInvoices.length)} of {filteredInvoices.length} invoices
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

export default Invoices;