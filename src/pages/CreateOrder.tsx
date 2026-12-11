import React from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/Header';

const CreateOrder: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="flex-1 overflow-hidden">
      <Header title="Create Order" />
      <div className="p-6">
        <div className="rounded-lg border border-gray-200 bg-white p-6">
          <h2 className="text-lg font-semibold text-gray-900">An approved quote is required</h2>
          <p className="mt-2 text-sm text-gray-600">
            Open an approved quote and use Convert to Order to create its order.
          </p>
          <button
            onClick={() => navigate('/quotes')}
            className="mt-4 rounded-md bg-coral-500 px-4 py-2 text-sm font-medium text-white hover:bg-coral-600"
          >
            View quotes
          </button>
        </div>
      </div>
    </div>
  );
};

export default CreateOrder;
