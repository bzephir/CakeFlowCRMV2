import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import { mockOrdersList } from '../data/mockData';
import { formatCurrency } from '../utils/formatters';
import { generateDocumentNumber } from '../utils/documentNumbering';
import { Plus, Search, Mail, Trash2, FileText, Clock, CheckCircle2, XCircle, AlertCircle, DollarSign, TrendingUp, MoreVertical, Check } from 'lucide-react';

type SortKey = 'id' | 'customerName' | 'dueDate' | 'eventType' | 'status' | 'total' | 'balance';
type SortDirection = 'asc' | 'desc';
type DueDateFilter = 'all' | '7' | '14' | '30';

const STATUS_ORDER: Record<string, number> = {
  inquiry: 0,
  quoted: 1,
  confirmed: 2,
  'in-production': 3,
  completed: 4,
  cancelled: 5,
};

const Orders: React.FC = () => {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedOrders, setSelectedOrders] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [sortConfig, setSortConfig] = useState<{ key: SortKey; direction: SortDirection } | null>(null);
  const [eventTypeFilter, setEventTypeFilter] = useState('all');
  const [dueDateFilter, setDueDateFilter] = useState<DueDateFilter>('all');
  const [textFilters, setTextFilters] = useState<Record<string, string>>({ id: '', customerName: '', total: '', balance: '' });

  // Use centralized mock data
  const orders = mockOrdersList;

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-mint-100 text-mint-800';
      case 'in-production': return 'bg-aqua-100 text-aqua-800';
      case 'confirmed': return 'bg-coral-100 text-coral-800';
      case 'quoted': return 'bg-pink-100 text-pink-800';
      case 'inquiry': return 'bg-gray-100 text-gray-800';
      case 'cancelled': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed': return <CheckCircle2 className="h-4 w-4 mr-1" />;
      case 'in-production': return <Clock className="h-4 w-4 mr-1" />;
      case 'confirmed': return <CheckCircle2 className="h-4 w-4 mr-1" />;
      case 'quoted': return <AlertCircle className="h-4 w-4 mr-1" />;
      case 'inquiry': return <AlertCircle className="h-4 w-4 mr-1" />;
      case 'cancelled': return <XCircle className="h-4 w-4 mr-1" />;
      default: return <AlertCircle className="h-4 w-4 mr-1" />;
    }
  };

  const handleViewOrder = (orderId: string) => {
    navigate(`/orders/${orderId}`);
  };

  const handleCreateOrder = () => {
    const newOrderNumber = generateDocumentNumber('order');
    console.log('Creating new order with number:', newOrderNumber);
    navigate('/orders/new', { state: { orderNumber: newOrderNumber } });
  };

  const handleDeleteOrder = (orderId: string) => {
    alert(`Delete order ${orderId}`);
  };

  const handleBulkAction = (action: 'send' | 'delete') => {
    if (selectedOrders.length === 0) {
      alert('Please select at least one order');
      return;
    }

    if (action === 'send') {
      alert(`Send ${selectedOrders.length} orders to customers`);
    } else if (action === 'delete') {
      alert(`Delete ${selectedOrders.length} orders`);
    }
  };

  const toggleSelectOrder = (orderId: string) => {
    if (selectedOrders.includes(orderId)) {
      setSelectedOrders(selectedOrders.filter(id => id !== orderId));
    } else {
      setSelectedOrders([...selectedOrders, orderId]);
    }
  };

  const toggleSelectAll = () => {
    if (selectedOrders.length === filteredOrders.length) {
      setSelectedOrders([]);
    } else {
      setSelectedOrders(filteredOrders.map(order => order.id));
    }
  };

  // Filter orders based on search, status, and per-column filters
  const eventTypes = Array.from(new Set(orders.map(o => o.eventType)));

  const filteredOrders = orders.filter(order => {
    const matchesSearch = order.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         order.id.includes(searchTerm);
    const matchesStatus = statusFilter === 'all' || order.status === statusFilter;
    const matchesEventType = eventTypeFilter === 'all' || order.eventType === eventTypeFilter;

    let matchesDueDate = true;
    if (dueDateFilter !== 'all') {
      const due = new Date((order as any).dueDate || order.eventDate);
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
    const matchesId = matchesText('id', order.id);
    const matchesCustomer = matchesText('customerName', order.customerName);
    const matchesTotal = matchesText('total', `${formatCurrency(order.total)} ${order.total}`);
    const matchesBalance = matchesText('balance', `${formatCurrency(order.balance || 0)} ${order.balance ?? 0}`);

    return matchesSearch && matchesStatus && matchesEventType && matchesDueDate &&
      matchesId && matchesCustomer && matchesTotal && matchesBalance;
  });

  const sortedOrders = useMemo(() => {
    if (!sortConfig) return filteredOrders;
    const { key, direction } = sortConfig;
    const val = (o: typeof orders[number]): string | number | null => {
      switch (key) {
        case 'id': return o.id;
        case 'customerName': return o.customerName.toLowerCase();
        case 'dueDate': {
          const t = new Date((o as any).dueDate || o.eventDate).getTime();
          return isNaN(t) ? null : t;
        }
        case 'eventType': return (o.eventType || '').toLowerCase();
        case 'status': return STATUS_ORDER[o.status] ?? 99;
        case 'total': return o.total;
        case 'balance': return o.balance ?? null;
      }
    };
    return [...filteredOrders].sort((a, b) => {
      const av = val(a);
      const bv = val(b);
      if (av === null && bv === null) return 0;
      if (av === null) return 1;
      if (bv === null) return -1;
      const cmp = typeof av === 'string' && typeof bv === 'string' ? av.localeCompare(bv) : (av as number) - (bv as number);
      return direction === 'asc' ? cmp : -cmp;
    });
  }, [filteredOrders, sortConfig]);

  const handleSort = (key: SortKey, direction: SortDirection) => {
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
      case 'customerName': return !!textFilters.customerName;
      case 'total': return !!textFilters.total;
      case 'balance': return !!textFilters.balance;
      default: return false;
    }
  };

  const clearColumnFilter = (key: string) => {
    switch (key) {
      case 'status': setStatusFilter('all'); break;
      case 'eventType': setEventTypeFilter('all'); break;
      case 'dueDate': setDueDateFilter('all'); break;
      case 'id': setTextFilters(prev => ({ ...prev, id: '' })); break;
      case 'customerName': setTextFilters(prev => ({ ...prev, customerName: '' })); break;
      case 'total': setTextFilters(prev => ({ ...prev, total: '' })); break;
      case 'balance': setTextFilters(prev => ({ ...prev, balance: '' })); break;
    }
    setCurrentPage(1);
  };

  const sortMenuSection = (key: SortKey) => (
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

  const orderStats = useMemo(() => {
    const total = filteredOrders.length;
    const totalRevenue = filteredOrders.reduce((sum, order) => sum + order.total, 0);
    const totalOutstanding = filteredOrders.reduce((sum, order) => sum + (order.balance || 0), 0);

    const inquiryCount = filteredOrders.filter(o => o.status === 'inquiry').length;
    const quotedCount = filteredOrders.filter(o => o.status === 'quoted').length;
    const confirmedCount = filteredOrders.filter(o => o.status === 'confirmed').length;
    const inProductionCount = filteredOrders.filter(o => o.status === 'in-production').length;
    const completedCount = filteredOrders.filter(o => o.status === 'completed').length;
    const cancelledCount = filteredOrders.filter(o => o.status === 'cancelled').length;

    const averageValue = total > 0 ? totalRevenue / total : 0;
    const outstandingCount = filteredOrders.filter(o => (o.balance || 0) > 0).length;

    return {
      total,
      totalRevenue,
      totalOutstanding,
      inquiryCount,
      quotedCount,
      confirmedCount,
      inProductionCount,
      completedCount,
      cancelledCount,
      averageValue,
      outstandingCount,
    };
  }, [filteredOrders]);

  const handleSummaryFilter = (status: string) => {
    if (statusFilter === status) {
      setStatusFilter('all');
    } else {
      setStatusFilter(status);
    }
  };

  // Pagination
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentOrders = sortedOrders.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredOrders.length / itemsPerPage);

  const paginate = (pageNumber: number) => setCurrentPage(pageNumber);

  return (
    <div className="p-6">
      <Header title="Orders" icon={FileText} />
        {/* Actions Bar */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <div className="flex flex-col sm:flex-row gap-4 flex-1">
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-gray-400" />
              </div>
              <input
                type="text"
                placeholder="Search orders..."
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
                <option value="inquiry">Inquiry</option>
                <option value="quoted">Quoted</option>
                <option value="confirmed">Confirmed</option>
                <option value="in-production">In Production</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>
          
          <button
            onClick={handleCreateOrder}
            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-gradient-to-r from-coral-400 to-pink-400 hover:from-coral-500 hover:to-pink-500 focus:outline-none focus:ring-offset-2 transition-all"
          >
            <Plus className="h-4 w-4 mr-2" />
            Create Order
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
                <p className="text-sm font-medium text-gray-500">Total Revenue</p>
                <p className="text-lg font-semibold text-gray-900">{formatCurrency(orderStats.totalRevenue)}</p>
              </div>
            </div>
          </div>

          <div className="bg-white p-4 rounded-lg border border-gray-200">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-gradient-to-r from-aqua-400 to-aqua-500 rounded-full flex items-center justify-center">
                  <CheckCircle2 className="h-4 w-4 text-white" />
                </div>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-500">Confirmed</p>
                <p className="text-lg font-semibold text-gray-900">{orderStats.confirmedCount}</p>
              </div>
            </div>
          </div>

          <div className="bg-white p-4 rounded-lg border border-gray-200">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-gradient-to-r from-mint-400 to-mint-500 rounded-full flex items-center justify-center">
                  <Clock className="h-4 w-4 text-white" />
                </div>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-500">In Production</p>
                <p className="text-lg font-semibold text-gray-900">{orderStats.inProductionCount}</p>
              </div>
            </div>
          </div>

          <div className="bg-white p-4 rounded-lg border border-gray-200">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-gradient-to-r from-pink-400 to-pink-500 rounded-full flex items-center justify-center">
                  <TrendingUp className="h-4 w-4 text-white" />
                </div>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-500">Outstanding</p>
                <p className="text-lg font-semibold text-gray-900">{formatCurrency(orderStats.totalOutstanding)}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Bulk Actions */}
        {selectedOrders.length > 0 && (
          <div className="mb-4 flex items-center gap-2">
            <span className="text-sm text-gray-500">
              {selectedOrders.length} selected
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

        {/* Orders Header */}
        <div className="bg-gray-50 rounded-t-lg border border-gray-200 border-b-0">
          <div className="flex items-center justify-between px-4 py-2 border-b border-gray-200">
            <div className="flex items-center space-x-4 flex-1">
              <div className="w-8 flex justify-center">
                <input
                  type="checkbox"
                  checked={selectedOrders.length === filteredOrders.length && filteredOrders.length > 0}
                  onChange={toggleSelectAll}
                  className="h-4 w-4 text-coral-600 border-gray-300 rounded"
                />
              </div>
              {columnHeader('id', 'Order #', 'w-40', <>
                {sortMenuSection('id')}
                {textMenuSection('id', 'Contains...')}
                {clearAllMenuSection('id')}
              </>)}
              {columnHeader('customerName', 'Customer', 'flex-1', <>
                {sortMenuSection('customerName')}
                {textMenuSection('customerName', 'Contains...')}
                {clearAllMenuSection('customerName')}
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
                  { value: 'inquiry', label: 'Inquiry' },
                  { value: 'quoted', label: 'Quoted' },
                  { value: 'confirmed', label: 'Confirmed' },
                  { value: 'in-production', label: 'In Production' },
                  { value: 'completed', label: 'Completed' },
                  { value: 'cancelled', label: 'Cancelled' },
                ], statusFilter, (v) => setStatusFilter(v))}
                {clearAllMenuSection('status')}
              </>)}
              {columnHeader('total', 'Total', 'w-28', <>
                {sortMenuSection('total')}
                {textMenuSection('total', 'Contains...')}
                {clearAllMenuSection('total')}
              </>)}
              {columnHeader('balance', 'Balance', 'w-28', <>
                {sortMenuSection('balance')}
                {textMenuSection('balance', 'Contains...')}
                {clearAllMenuSection('balance')}
              </>)}
            </div>
            <div className="w-28 pl-3">
              <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</span>
            </div>
          </div>
        </div>

        {/* Orders List */}
        <div className="space-y-0">
          {currentOrders.map((order, index) => {
            const dueDate = new Date((order as any).dueDate || order.eventDate);
            const formattedDueDate = `${String(dueDate.getMonth() + 1).padStart(2, '0')}/${String(dueDate.getDate()).padStart(2, '0')}/${dueDate.getFullYear()}`;
            const isStriped = index % 2 === 1;

            return (
            <div key={order.id} className={`border-l border-r border-b border-gray-200 shadow-sm overflow-hidden transition-colors hover:bg-aqua-100/50 ${
              isStriped ? 'bg-aqua-50' : 'bg-white'
            }`}>
              <div className="flex items-center justify-between px-4 py-2">
                <div className="flex items-center space-x-4 flex-1">
                  <div className="w-8 flex justify-center">
                    <input
                      type="checkbox"
                      checked={selectedOrders.includes(order.id)}
                      onChange={() => toggleSelectOrder(order.id)}
                      className="h-4 w-4 text-coral-600 border-gray-300 rounded"
                    />
                  </div>
                  <div className="w-40 border-r border-gray-200">
                    <span className="text-sm font-medium text-gray-700 cursor-pointer hover:text-aqua-600 transition-colors" onClick={() => handleViewOrder(order.id)}>
                      {order.id}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0 text-left border-r border-gray-200">
                    <span className="text-sm font-medium text-gray-700 truncate block">{order.customerName}</span>
                  </div>
                  <div className="w-28 text-left border-r border-gray-200">
                    <span className="text-sm text-gray-700">{formattedDueDate}</span>
                  </div>
                  <div className="w-28 text-left border-r border-gray-200">
                    <span className="text-sm text-gray-700 capitalize">{order.eventType}</span>
                  </div>
                  <div className="w-28 text-left border-r border-gray-200">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${getStatusColor(order.status)}`}>
                      {getStatusIcon(order.status)}
                      {order.status.charAt(0).toUpperCase() + order.status.slice(1).replace('-', ' ')}
                    </span>
                  </div>
                  <div className="w-28 text-right border-r border-gray-200 pr-3">
                    <span className="text-sm font-medium text-gray-900">{formatCurrency(order.total)}</span>
                  </div>
                  <div className="w-28 text-right border-r border-gray-200 pr-3">
                    <span className="text-sm font-medium text-gray-900">{formatCurrency(order.balance || 0)}</span>
                  </div>
                </div>
                <div className="w-28 flex justify-start pl-3">
                  <button
                    onClick={() => handleDeleteOrder(order.id)}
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
        {filteredOrders.length === 0 && (
          <div className="text-center py-12">
            <div className="text-gray-500 text-lg">No orders found</div>
            <div className="text-gray-400 text-sm mt-2">
              {searchTerm || statusFilter !== 'all' 
                ? 'Try adjusting your search or filter criteria'
                : 'Get started by creating your first order'
              }
            </div>
          </div>
        )}

        {/* Pagination */}
        {filteredOrders.length > 0 && (
          <div className="flex items-center justify-between mt-6">
            <div className="text-sm text-gray-500">
              Showing {indexOfFirstItem + 1} to {Math.min(indexOfLastItem, filteredOrders.length)} of {filteredOrders.length} orders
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

export default Orders;