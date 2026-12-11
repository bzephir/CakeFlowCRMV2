import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useInquiryContext } from '../context/InquiryContext';
import Header from '../components/Header';
import { formatTime } from '../utils/formatters';
import { 
  Search, 
  Eye, 
  CakeSlice,
  Calendar,
  MessageSquare,
  CheckSquare,
  AlertCircle,
  Building2,
  Cake
} from 'lucide-react';

const formatEventDate = (value: string): string => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.slice(0, 10));
  if (!match) return '';
  const [, year, month, day] = match;
  return `${month}/${day}/${year}`;
};

const Inquiries: React.FC = () => {
  const navigate = useNavigate();
  const { inquiries, loading, error } = useInquiryContext();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');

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

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'wedding': return <Cake className="h-4 w-4 text-coral-500" />;
      case 'celebration': return <Cake className="h-4 w-4 text-mint-500" />;
      case 'corporate': return <Building2 className="h-4 w-4 text-aqua-500" />;
      default: return <Cake className="h-4 w-4 text-gray-500" />;
    }
  };

  const handleViewInquiry = (inquiryId: string) => {
    navigate(`/inquiries/${inquiryId}`);
  };

  // Filter inquiries based on search term, status, and type
  const filteredInquiries = inquiries.filter(inquiry => {
    const fullName = `${inquiry.firstName} ${inquiry.lastName}`.toLowerCase();
    const matchesSearch = fullName.includes(searchTerm.toLowerCase()) ||
                         inquiry.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         inquiry.phone.includes(searchTerm) ||
                         inquiry.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         (inquiry.inquiryNumber ?? '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || inquiry.status === statusFilter;
    const matchesType = typeFilter === 'all' || inquiry.type === typeFilter;
    return matchesSearch && matchesStatus && matchesType;
  });

  // Sort inquiries by submission date (newest first)
  const sortedInquiries = [...filteredInquiries].sort((a, b) => 
    new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
  );

  return (
     <div className="p-6">
 <Header title="Inquiries" icon={CakeSlice} />
      <div className="p-6">
        {/* Actions Bar */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <div className="flex flex-col sm:flex-row gap-4 flex-1">
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-gray-400" />
              </div>
              <input
                type="text"
                placeholder="Search inquiries..."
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
                <option value="new">New</option>
                <option value="in_review">In Review</option>
                <option value="quoted">Quoted</option>
                <option value="booked">Booked</option>
                <option value="declined">Declined</option>
              </select>
            </div>
            
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Cake className="h-4 w-4 text-gray-400" />
              </div>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="block w-full sm:w-36 pl-3 pr-8 py-2 border border-gray-300 rounded-md leading-5 bg-white focus:outline-none focus:border-coral-500 text-sm"
              >
                <option value="all">All Types</option>
                <option value="wedding">Wedding</option>
                <option value="celebration">Celebration</option>
                <option value="corporate">Corporate</option>
              </select>
            </div>
          </div>
        </div>

        {/* Stats Summary */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white p-4 rounded-lg border border-gray-200">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-gradient-to-r from-coral-400 to-coral-500 rounded-full flex items-center justify-center">
                  <AlertCircle className="h-4 w-4 text-white" />
                </div>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-500">New Inquiries</p>
                <p className="text-lg font-semibold text-gray-700">
                  {inquiries.filter(i => i.status === 'new').length}
                </p>
              </div>
            </div>
          </div>
          
          <div className="bg-white p-4 rounded-lg border border-gray-200">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-gradient-to-r from-aqua-400 to-aqua-500 rounded-full flex items-center justify-center">
                  <MessageSquare className="h-4 w-4 text-white" />
                </div>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-500">In Progress</p>
                <p className="text-lg font-semibold text-gray-700">
                  {inquiries.filter(i => i.status === 'in_review').length}
                </p>
              </div>
            </div>
          </div>
          
          <div className="bg-white p-4 rounded-lg border border-gray-200">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-gradient-to-r from-mint-400 to-mint-500 rounded-full flex items-center justify-center">
                  <CheckSquare className="h-4 w-4 text-white" />
                </div>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-500">Booked</p>
                <p className="text-lg font-semibold text-gray-700">
                  {inquiries.filter(i => i.status === 'booked').length}
                </p>
              </div>
            </div>
          </div>
          
          <div className="bg-white p-4 rounded-lg border border-gray-200">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-gradient-to-r from-pink-400 to-pink-500 rounded-full flex items-center justify-center">
                  <Calendar className="h-4 w-4 text-white" />
                </div>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-gray-500">This Month</p>
                <p className="text-lg font-semibold text-gray-700">
                  {inquiries.filter(i => {
                    const date = new Date(i.submittedAt);
                    const now = new Date();
                    return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
                  }).length}
                </p>
              </div>
            </div>
          </div>
        </div>

        {loading && <div role="status" className="rounded-md border border-gray-200 bg-white p-6 text-center text-gray-600">Loading inquiries...</div>}
        {error && <div role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}

        <div className="min-w-0 max-w-full overflow-x-auto rounded-lg border border-gray-200">
          <table aria-label="Inquiries" className="w-full min-w-[1070px] table-fixed divide-y divide-gray-200">
            <colgroup>
              <col className="w-[150px]" />
              <col className="w-[150px]" />
              <col className="w-[105px]" />
              <col className="w-[110px]" />
              <col className="w-[95px]" />
              <col className="w-[150px]" />
              <col className="w-[105px]" />
              <col className="w-[115px]" />
              <col className="w-[90px]" />
            </colgroup>
            <thead className="bg-gray-50">
              <tr>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Inquiry</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Customer</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Event Type</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Event Date</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Event Time</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Fulfillment</th>
                <th scope="col" className="px-4 py-3 text-center text-xs font-medium uppercase tracking-wider text-gray-500">Status</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Assigned To</th>
                <th scope="col" className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-500"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {sortedInquiries.map(inquiry => (
                <tr key={inquiry.id} className={`transition-colors hover:bg-gray-50 ${inquiry.status === 'new' ? 'bg-coral-50' : ''}`}>
                  <td className="px-4 py-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="shrink-0">{getTypeIcon(inquiry.type)}</span>
                      <span className="truncate text-sm font-medium text-gray-700">{inquiry.inquiryNumber || inquiry.id}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm font-medium text-gray-700">
                    <span className="block truncate">{inquiry.firstName} {inquiry.lastName}</span>
                  </td>
                  <td className="px-4 py-3 text-sm capitalize text-gray-700">
                    <span className="block truncate">{inquiry.type}</span>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-700">{formatEventDate(inquiry.eventDate)}</td>
                  <td className="px-4 py-3 text-sm text-gray-700">{inquiry.eventTime ? formatTime(inquiry.eventTime) : ''}</td>
                  <td className="px-4 py-3 text-sm text-gray-700">
                    <span className="block truncate">
                      {inquiry.fulfillmentType === 'pickup'
                        ? `Pickup: ${inquiry.pickupTime ? formatTime(inquiry.pickupTime) : 'TBD'}`
                        : `Delivery: ${inquiry.deliveryTime ? formatTime(inquiry.deliveryTime) : 'TBD'}`
                      }
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={`inline-flex max-w-full items-center truncate rounded-full px-2 py-0.5 text-xs font-medium ${getStatusColor(inquiry.status)}`}>
                      {inquiry.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-700">
                    <span className="block truncate">{inquiry.assignedTo || 'Unassigned'}</span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => handleViewInquiry(inquiry.id)}
                      className="inline-flex items-center rounded-md border border-transparent bg-gradient-to-r from-coral-400 to-pink-400 px-3 py-1.5 text-xs font-medium text-white transition-all hover:from-coral-500 hover:to-pink-500"
                    >
                      <Eye className="mr-1 h-3 w-3" />
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!loading && !error && filteredInquiries.length === 0 && (
          <div className="text-center py-12">
            <div className="text-gray-500 text-lg">No inquiries found</div>
            <div className="text-gray-400 text-sm mt-2">
              {searchTerm || statusFilter !== 'all' || typeFilter !== 'all'
                ? 'Try adjusting your search or filter criteria'
                : 'Get started by creating your first inquiry'
              }
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Inquiries;