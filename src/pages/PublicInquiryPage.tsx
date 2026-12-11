import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { createInquiry } from '../services/inquiryService';

const fieldTypes = ['text', 'email', 'tel', 'date', 'select', 'number', 'textarea'] as const;
type InquiryFieldType = typeof fieldTypes[number];

interface InquiryOption {
  label: string;
  value: string;
}

interface InquiryField {
  key: string;
  label: string;
  type: InquiryFieldType;
  required: boolean;
  options: InquiryOption[];
}

interface PublicInquiryForm {
  id: string;
  shop_id: string;
  fields: InquiryField[];
}

type PageStatus = 'loading' | 'unavailable' | 'load-error' | 'ready' | 'submitted';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseOptions(value: unknown): InquiryOption[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value)) return null;

  const options: InquiryOption[] = [];
  for (const option of value) {
    if (typeof option === 'string') {
      options.push({ label: option, value: option });
    } else if (
      isRecord(option) &&
      typeof option.label === 'string' &&
      typeof option.value === 'string'
    ) {
      options.push({ label: option.label, value: option.value });
    } else {
      return null;
    }
  }

  return options;
}

function parseFields(value: unknown): InquiryField[] | null {
  if (!Array.isArray(value)) return null;

  const fields: InquiryField[] = [];
  const keys = new Set<string>();

  for (const item of value) {
    if (
      !isRecord(item) ||
      typeof item.key !== 'string' ||
      !item.key ||
      typeof item.label !== 'string' ||
      typeof item.required !== 'boolean' ||
      typeof item.type !== 'string' ||
      !fieldTypes.includes(item.type as InquiryFieldType) ||
      keys.has(item.key)
    ) {
      return null;
    }

    const options = parseOptions(item.options);
    if (options === null || (item.type === 'select' && options.length === 0)) {
      return null;
    }

    keys.add(item.key);
    fields.push({
      key: item.key,
      label: item.label,
      type: item.type as InquiryFieldType,
      required: item.required,
      options,
    });
  }

  return fields;
}

function findAnswer(answers: Record<string, string>, ...keys: string[]): string {
  const normalized = new Map(Object.entries(answers).map(([key, value]) => [
    key.toLowerCase().replace(/[^a-z0-9]/g, ''),
    value.trim(),
  ]));
  for (const key of keys) {
    const value = normalized.get(key.toLowerCase().replace(/[^a-z0-9]/g, ''));
    if (value) return value;
  }
  return '';
}

type EventType = 'celebration' | 'wedding' | 'corporate';

function mapPublicAnswers(
  answers: Record<string, string>,
  form: PublicInquiryForm,
  eventType: EventType,
) {
  const fullName = findAnswer(answers, 'name', 'full_name', 'customer_name');
  const nameParts = fullName.split(/\s+/).filter(Boolean);
  const firstName = findAnswer(answers, 'first_name', 'firstname') || nameParts[0] || '';
  const lastName = findAnswer(answers, 'last_name', 'lastname') || nameParts.slice(1).join(' ');
  const serviceValue = findAnswer(answers, 'services', 'service', 'requested_items', 'products');
  const requestedItems = serviceValue.split(/[,;\n]/).map(value => value.trim()).filter(Boolean);
  const tastingValue = findAnswer(answers, 'tasting', 'cake_tasting').toLowerCase();
  const guestCountValue = findAnswer(answers, 'guest_count', 'guestcount');

  return {
    firstName,
    lastName,
    email: findAnswer(answers, 'email', 'email_address'),
    phone: findAnswer(answers, 'phone', 'phone_number', 'telephone'),
    type: eventType,
    eventDate: findAnswer(answers, 'event_date', 'eventdate', 'date'),
    fulfillmentType: (findAnswer(answers, 'fulfillment_type', 'fulfillment') || '').toLowerCase() as 'pickup' | 'delivery' | undefined,
    pickupTime: findAnswer(answers, 'pickup_time'),
    deliveryTime: findAnswer(answers, 'delivery_time'),
    eventTime: findAnswer(answers, 'event_time'),
    occasion: findAnswer(answers, 'occasion'),
    venue: findAnswer(answers, 'venue'),
    address: findAnswer(answers, 'address', 'delivery_address'),
    guestCount: guestCountValue ? Number(guestCountValue) : undefined,
    budget: findAnswer(answers, 'budget', 'budget_range'),
    theme: findAnswer(answers, 'theme'),
    colors: findAnswer(answers, 'colors', 'color', 'colour', 'colours'),
    tasting: tastingValue ? ['yes', 'true', '1', 'requested'].includes(tastingValue) : undefined,
    referral: findAnswer(answers, 'referral', 'referral_source', 'hear_about_us'),
    dietaryNotes: findAnswer(answers, 'dietary_notes', 'dietary_restrictions', 'allergies'),
    additionalNotes: findAnswer(answers, 'additional_notes', 'notes', 'special_requests'),
    source: 'public_form',
    formId: form.id,
    shopId: form.shop_id,
    answers,
    items: requestedItems.map(serviceName => ({ serviceName, description: '', quantity: 1 })),
  };
}

function parsePublicForm(value: unknown): PublicInquiryForm | null {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.shop_id !== 'string') {
    return null;
  }

  const fields = parseFields(value.fields);
  if (!fields) return null;

  return { id: value.id, shop_id: value.shop_id, fields };
}

const inputClassName =
  'mt-1 block w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-gray-900 shadow-sm focus:border-coral-500 focus:outline-none focus:ring-1 focus:ring-coral-500';

const eventTimeOptions = Array.from({ length: 96 }, (_, index) => {
  const totalMinutes = index * 15;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const hour12 = hours % 12 || 12;
  const period = hours < 12 ? 'AM' : 'PM';

  return {
    value: `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`,
    label: `${hour12}:${String(minutes).padStart(2, '0')} ${period}`,
  };
});

const occasionOptions: Record<EventType, string[]> = {
  celebration: [
    'Anniversary',
    'Baby Shower',
    'Bachelor/Bachelorette',
    'Bah Mitzvah',
    'Baptism',
    'Birthday',
    'Bridal Shower',
    'Christening',
    'Communion',
    'Engagement',
    'Farewell',
    'Gender Reveal',
    'Graduation',
    'Holiday',
    'Promotion',
    'Quinceanera',
    'Religious',
    'Retirement',
    'Reunion',
    'Sweet 16',
    'Other',
  ],
  wedding: [
    'Wedding Reception',
    'Rehearsal Dinner',
    'Engagement Party',
    'Bridal Shower',
    'Bachelor/Bachelorette Party',
    'Wedding Shower',
    'Other',
  ],
  corporate: [
    'Corporate Gifting',
    'Company Anniversary',
    'Product Launch',
    'Holiday Party',
    'Team Building',
    'Thank You',
    'Branding',
    'Employee Appreciation',
    'Conference',
    'Award Ceremony',
    'Client Appreciation',
    'Other',
  ],
};

const serviceOptions = [
  'Custom Cake',
  'Cupcakes',
  'Custom Cookies',
  'Cake Pops',
  'Mini Desserts/Dessert Tables',
  'Tiered Cake',
  'Sheet Cake',
];

const budgetOptions = [
  'Under $100',
  '$100 - $250',
  '$250 - $500',
  '$500 - $1,000',
  '$1,000 - $2,500',
  '$2,500 - $5,000',
  'Over $5,000',
];

const referralOptions = [
  'Instagram',
  'Google',
  'Friend',
  'Facebook',
  'TikTok',
  'Bridal Show',
  'Wedding Planner',
  'Venue Recommendation',
  'Other',
];

interface EventTimePickerProps {
  id: string;
  label: string;
  value: string;
  disabled: boolean;
  required: boolean;
  onChange: (value: string) => void;
}

const EventTimePicker: React.FC<EventTimePickerProps> = ({
  id,
  label,
  value,
  disabled,
  required,
  onChange,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const selectedOptionRef = useRef<HTMLButtonElement>(null);
  const selectedOption = eventTimeOptions.find(option => option.value === value);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && value) {
      selectedOptionRef.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [isOpen, value]);

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={`${id}-options`}
        aria-required={required}
        aria-invalid={required && !value}
        onClick={() => setIsOpen(open => !open)}
        onKeyDown={event => {
          if (event.key === 'ArrowDown' && !isOpen) {
            event.preventDefault();
            setIsOpen(true);
          }
        }}
        className={`${inputClassName} text-left disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-500`}
      >
        {selectedOption?.label || (disabled ? 'Select a date first' : 'Select time')}
      </button>
      {isOpen && !disabled && (
        <div
          id={`${id}-options`}
          role="listbox"
          aria-label={`Available ${label.toLowerCase()} options`}
          className="absolute z-20 mt-1 max-h-40 w-full overflow-y-auto overscroll-contain rounded-md border border-gray-300 bg-white py-1 shadow-lg"
        >
          {eventTimeOptions.map(option => (
            <button
              key={option.value}
              ref={option.value === value ? selectedOptionRef : undefined}
              type="button"
              role="option"
              aria-selected={option.value === value}
              onClick={() => {
                onChange(option.value);
                setIsOpen(false);
              }}
              className={`block w-full px-3 py-2 text-left text-sm hover:bg-coral-50 ${
                option.value === value ? 'bg-coral-50 font-medium text-coral-700' : 'text-gray-900'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

const PublicInquiryPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [form, setForm] = useState<PublicInquiryForm | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<PageStatus>('loading');
  const [loadError, setLoadError] = useState('');
  const [submissionError, setSubmissionError] = useState('');
  const [submittedInquiryNumber, setSubmittedInquiryNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [inspirationFiles, setInspirationFiles] = useState<File[]>([]);
  const [eventType, setEventType] = useState<EventType>('celebration');

  useEffect(() => {
    let isCurrent = true;

    const loadForm = async () => {
      setStatus('loading');
      setLoadError('');
      setForm(null);

      if (!slug) {
        setStatus('unavailable');
        return;
      }

      if (!supabase) {
        setLoadError('Supabase is not configured for this application.');
        setStatus('load-error');
        return;
      }

      try {
        const { data, error } = await supabase
          .from('inquiry_forms')
          .select('id, shop_id, slug, is_active, fields')
          .eq('slug', slug)
          .eq('is_active', true)
          .maybeSingle();

        if (!isCurrent) return;
        if (error) {
          setLoadError(error.message);
          setStatus('load-error');
          return;
        }

        const publicForm = parsePublicForm(data);
        if (!publicForm) {
          setStatus('unavailable');
          return;
        }

        setForm(publicForm);
        const initialAnswers = Object.fromEntries(publicForm.fields.map(field => [
          field.key,
          field.key === 'guest_count'
            ? '1'
            : field.key === 'fulfillment_type' || field.key === 'fulfillment'
              ? 'pickup'
              : field.key === 'tasting' || field.key === 'cake_tasting'
                ? 'false'
                : '',
        ]));
        setAnswers({
          ...initialAnswers,
          guest_count: initialAnswers.guest_count || '1',
          fulfillment_type: initialAnswers.fulfillment_type || initialAnswers.fulfillment || 'pickup',
          pickup_time: initialAnswers.pickup_time || '',
          delivery_time: initialAnswers.delivery_time || '',
          event_date: initialAnswers.event_date || '',
          event_time: initialAnswers.event_time || '',
          occasion: initialAnswers.occasion || '',
          services: initialAnswers.services || initialAnswers.service || '',
          venue: initialAnswers.venue || '',
          address: initialAnswers.address || '',
          theme: initialAnswers.theme || '',
          colors: initialAnswers.colors || '',
          budget: initialAnswers.budget || initialAnswers.budget_range || '',
          referral: initialAnswers.referral || initialAnswers.hear_about_us || '',
          tasting: initialAnswers.tasting || initialAnswers.cake_tasting || 'false',
          dietary_notes: initialAnswers.dietary_notes || '',
          additional_notes: initialAnswers.additional_notes || '',
        });
        setStatus('ready');
      } catch (error) {
        if (!isCurrent) return;
        setLoadError(error instanceof Error ? error.message : 'An unexpected error occurred.');
        setStatus('load-error');
      }
    };

    void loadForm();
    return () => {
      isCurrent = false;
    };
  }, [slug]);

  const updateAnswer = (key: string, value: string) => {
    setAnswers(previous => ({ ...previous, [key]: value }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form || !supabase || submitting) return;

    const fulfillmentType = answers.fulfillment_type || answers.fulfillment || 'pickup';
    const fulfillmentTime = fulfillmentType === 'delivery'
      ? answers.delivery_time
      : answers.pickup_time;
    const selectedServices = (answers.services ?? '').split(',').map(value => value.trim()).filter(Boolean);
    if (!answers.event_date || !answers.occasion || !selectedServices.length || !fulfillmentType || !fulfillmentTime) {
      setSubmissionError('Please complete the event date, fulfillment type and time, occasion, and requested service.');
      return;
    }

    setSubmitting(true);
    setSubmissionError('');

    try {
      const inquiry = mapPublicAnswers(answers, form, eventType);
      if (!inquiry.email || !inquiry.firstName) {
        setSubmissionError('Please include a name and email address in this form before publishing it.');
        return;
      }

      const inquiryNumber = await createInquiry({ ...inquiry, files: inspirationFiles });

      setSubmittedInquiryNumber(inquiryNumber);
      setStatus('submitted');
    } catch (error) {
      setSubmissionError(error instanceof Error ? error.message : 'An unexpected error occurred.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-full bg-gray-50 px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-3xl rounded-lg bg-white p-6 shadow-sm sm:p-8">
        {status === 'loading' && <p role="status">Loading form...</p>}

        {status === 'unavailable' && (
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">This form isn&apos;t available</h1>
            <p className="mt-2 text-gray-600">Please check the link or contact us for help.</p>
          </div>
        )}

        {status === 'load-error' && (
          <div role="alert">
            <h1 className="text-2xl font-semibold text-gray-900">We couldn&apos;t load this form</h1>
            <p className="mt-2 text-gray-600">{loadError}</p>
          </div>
        )}

        {status === 'submitted' && (
          <div role="status">
            <h1 className="text-2xl font-semibold text-gray-900">Thank you!</h1>
            <p className="mt-2 text-gray-600">Your inquiry has been submitted successfully.</p>
            {submittedInquiryNumber && (
              <p className="mt-2 text-sm font-medium text-gray-700">
                Inquiry number: {submittedInquiryNumber}
              </p>
            )}
          </div>
        )}

        {status === 'ready' && form && (
          <>
            <div className="rounded-lg border border-gray-200 bg-white p-5 sm:p-7">
              <div className="mb-6 space-y-3 text-sm leading-6 text-gray-700">
                <p>We are thrilled to bring your vision to life with our exquisite custom event desserts, including but not limited to bespoke cakes.</p>
                <p>To check our availability and ensure we&apos;re a good fit for your special day, please complete the form below with the details of your request.</p>
                <p className="font-semibold text-gray-900">Booking and Availability:</p>
                <ul className="list-disc space-y-1 pl-5">
                  <li>We typically book orders 1-3 weeks in advance.</li>
                  <li>For requests needed within a week, kindly call us at 813-444-8477 to confirm availability.</li>
                  <li>Orders with less than two weeks&apos; notice incur a $25 rush fee.</li>
                </ul>
                <p className="font-semibold text-gray-900">Response Time:</p>
                <ul className="list-disc space-y-1 pl-5">
                  <li>We normally respond within 2-3 business days.</li>
                  <li>During peak times, it may take up to 5-7 business days for us to respond.</li>
                </ul>
              </div>

              <form onSubmit={handleSubmit}>
                <h1 className="mb-6 text-center text-xl font-bold text-gray-900">CUSTOM CAKE INQUIRY</h1>

                <h2 className="mb-4 text-base font-bold text-gray-900">Contact Details</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  {form.fields.filter(field => ['first_name', 'firstname', 'name', 'full_name', 'customer_name', 'last_name', 'lastname', 'email', 'phone'].includes(field.key)).map(field => (
                    <div key={field.key}>
                      <label className="block text-sm font-medium text-gray-700" htmlFor={`inquiry-${field.key}`}>
                        {field.label}{field.required && <span aria-hidden="true"> *</span>}
                      </label>
                      <input
                        id={`inquiry-${field.key}`}
                        name={field.key}
                        type={field.type}
                        required={
                          field.required ||
                          ['first_name', 'firstname', 'name', 'full_name', 'customer_name', 'last_name', 'lastname', 'email', 'phone'].includes(field.key)
                        }
                        value={answers[field.key]}
                        onChange={event => updateAnswer(field.key, event.target.value)}
                        className={inputClassName}
                      />
                    </div>
                  ))}
                </div>

                <h2 className="mb-4 mt-7 text-base font-bold text-gray-900">Event Details</h2>
                <div className="space-y-4">
                  <div>
                    <p className="mb-2 text-sm font-medium text-gray-700">Event Type</p>
                    <div className="flex max-w-md rounded-lg bg-gray-100 p-1">
                      {(['celebration', 'wedding', 'corporate'] as const).map(type => (
                        <button
                          key={type}
                          type="button"
                          onClick={() => {
                            setEventType(type);
                            updateAnswer('occasion', '');
                          }}
                          className={`flex-1 rounded-md px-3 py-2 text-sm font-medium capitalize transition-colors ${
                            eventType === type
                              ? 'bg-white text-coral-600 shadow-sm'
                              : 'text-gray-600 hover:text-gray-900'
                          }`}
                        >
                          {type}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-sm font-medium text-gray-700" htmlFor="inquiry-event_date">
                        Order Date <span aria-hidden="true">*</span>
                      </label>
                      <input
                        id="inquiry-event_date"
                        name="event_date"
                        type="date"
                        required
                        min={new Date().toISOString().slice(0, 10)}
                        value={answers.event_date}
                        onChange={event => {
                          updateAnswer('event_date', event.target.value);
                          updateAnswer('event_time', '');
                        }}
                        className={inputClassName}
                      />
                    </div>
                  </div>

                  <fieldset>
                    <legend className="mb-2 text-sm font-medium text-gray-700">
                      Fulfillment Type <span aria-hidden="true">*</span>
                    </legend>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {(['pickup', 'delivery'] as const).map(type => (
                        <label
                          key={type}
                          className={`flex cursor-pointer items-center rounded-lg border p-3 transition-colors ${
                            answers.fulfillment_type === type
                              ? type === 'pickup'
                                ? 'border-mint-500 bg-mint-50'
                                : 'border-coral-500 bg-coral-50'
                              : 'border-gray-300 hover:border-gray-400'
                          }`}
                        >
                          <input
                            type="radio"
                            name="fulfillment_type"
                            value={type}
                            checked={answers.fulfillment_type === type}
                            onChange={event => updateAnswer('fulfillment_type', event.target.value)}
                            className="sr-only"
                          />
                          <span className="font-medium capitalize text-gray-900">{type}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  {answers.fulfillment_type === 'pickup' ? (
                    <div>
                      <label className="block text-sm font-medium text-gray-700" htmlFor="inquiry-pickup_time">
                        Pickup Time <span aria-hidden="true">*</span>
                      </label>
                      <EventTimePicker
                        id="inquiry-pickup_time"
                        label="Pickup Time"
                        value={answers.pickup_time}
                        disabled={!answers.event_date}
                        required
                        onChange={value => updateAnswer('pickup_time', value)}
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="block text-sm font-medium text-gray-700" htmlFor="inquiry-delivery_time">
                        Delivery Time <span aria-hidden="true">*</span>
                      </label>
                      <EventTimePicker
                        id="inquiry-delivery_time"
                        label="Delivery Time"
                        value={answers.delivery_time}
                        disabled={!answers.event_date}
                        required
                        onChange={value => updateAnswer('delivery_time', value)}
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-medium text-gray-700" htmlFor="inquiry-event_time">
                      Event Time
                    </label>
                    <EventTimePicker
                      id="inquiry-event_time"
                      label="Event Time"
                      value={answers.event_time}
                      disabled={!answers.event_date}
                      required={false}
                      onChange={value => updateAnswer('event_time', value)}
                    />
                    <p className="mt-1 text-xs text-gray-500">Optional; provide this if the order is for an event.</p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-sm font-medium text-gray-700" htmlFor="inquiry-venue">
                        Venue Name
                      </label>
                      <input
                        id="inquiry-venue"
                        name="venue"
                        type="text"
                        value={answers.venue}
                        onChange={event => updateAnswer('venue', event.target.value)}
                        className={inputClassName}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700" htmlFor="inquiry-address">
                        Venue / Delivery Address
                      </label>
                      <input
                        id="inquiry-address"
                        name="address"
                        type="text"
                        value={answers.address}
                        onChange={event => updateAnswer('address', event.target.value)}
                        className={inputClassName}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700" htmlFor="inquiry-occasion">
                      What&apos;s the Occasion? <span aria-hidden="true">*</span>
                    </label>
                    <select
                      id="inquiry-occasion"
                      name="occasion"
                      required
                      value={answers.occasion}
                      onChange={event => updateAnswer('occasion', event.target.value)}
                      className={inputClassName}
                    >
                      <option value="">Select an occasion</option>
                      {occasionOptions[eventType].map(option => <option key={option} value={option}>{option}</option>)}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700" htmlFor="inquiry-guest_count">
                      Estimated Guest Count
                    </label>
                    <input
                      id="inquiry-guest_count"
                      name="guest_count"
                      type="number"
                      min="1"
                      step="1"
                      value={answers.guest_count}
                      onChange={event => {
                        const value = event.target.value;
                        updateAnswer('guest_count', value !== '' && Number(value) < 1 ? '1' : value);
                      }}
                      className={inputClassName}
                    />
                  </div>

                  <fieldset>
                    <legend className="mb-2 text-sm font-medium text-gray-700">
                      What Service are you interested in? <span aria-hidden="true">*</span>
                    </legend>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {serviceOptions.map(service => {
                        const selected = answers.services.split(',').map(value => value.trim());
                        return (
                          <label key={service} className="flex items-center gap-2 text-sm text-gray-700">
                            <input
                              type="checkbox"
                              checked={selected.includes(service)}
                              onChange={event => {
                                const next = event.target.checked
                                  ? [...selected.filter(Boolean), service]
                                  : selected.filter(value => value !== service);
                                updateAnswer('services', next.join(','));
                              }}
                              className="h-4 w-4 rounded border-gray-300 text-coral-500 focus:ring-coral-500"
                            />
                            {service}
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-sm font-medium text-gray-700" htmlFor="inquiry-theme">Event Theme</label>
                      <input
                        id="inquiry-theme"
                        name="theme"
                        type="text"
                        value={answers.theme}
                        onChange={event => updateAnswer('theme', event.target.value)}
                        placeholder="e.g., Rustic, Modern, Vintage"
                        className={inputClassName}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700" htmlFor="inquiry-colors">Event Colors</label>
                      <input
                        id="inquiry-colors"
                        name="colors"
                        type="text"
                        value={answers.colors}
                        onChange={event => updateAnswer('colors', event.target.value)}
                        placeholder="e.g., Blush Pink, Gold, Navy"
                        className={inputClassName}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700" htmlFor="inquiry-budget">Budget Range</label>
                      <select
                        id="inquiry-budget"
                        name="budget"
                        value={answers.budget}
                        onChange={event => updateAnswer('budget', event.target.value)}
                        className={inputClassName}
                      >
                        <option value="">Select budget range</option>
                        {budgetOptions.map(option => <option key={option} value={option}>{option}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700" htmlFor="inquiry-referral">
                        How did you hear about us?
                      </label>
                      <select
                        id="inquiry-referral"
                        name="referral"
                        value={answers.referral}
                        onChange={event => updateAnswer('referral', event.target.value)}
                        className={inputClassName}
                      >
                        <option value="">Select source</option>
                        {referralOptions.map(option => <option key={option} value={option}>{option}</option>)}
                      </select>
                    </div>
                  </div>

                  <label className="flex items-center gap-2 text-sm text-gray-700">
                    <input
                      type="checkbox"
                      name="tasting"
                      checked={['yes', 'true', '1', 'requested'].includes(answers.tasting.toLowerCase())}
                      onChange={event => updateAnswer('tasting', String(event.target.checked))}
                      className="h-4 w-4 rounded border-gray-300 text-coral-500 focus:ring-coral-500"
                    />
                    Would you like to set up a cake tasting?
                  </label>

                  {form.fields.filter(field =>
                    ![
                      'first_name', 'firstname', 'name', 'full_name', 'customer_name', 'last_name', 'lastname',
                      'email', 'phone', 'event_date', 'event_time', 'fulfillment_type', 'fulfillment',
                      'pickup_time', 'delivery_time', 'venue', 'address', 'delivery_address',
                      'occasion', 'services', 'service', 'requested_items', 'products', 'guest_count',
                      'budget', 'budget_range', 'theme', 'colors', 'color', 'tasting', 'cake_tasting',
                      'referral', 'referral_source', 'hear_about_us', 'dietary_notes', 'dietary_restrictions',
                      'allergies', 'additional_notes', 'notes', 'special_requests',
                    ].includes(field.key)
                  ).map(field => {
                    return (
                      <div key={field.key}>
                        <label className="block text-sm font-medium text-gray-700" htmlFor={`inquiry-${field.key}`}>
                          {field.label}{field.required && <span aria-hidden="true"> *</span>}
                        </label>
                        {field.type === 'textarea' ? (
                          <textarea
                            id={`inquiry-${field.key}`}
                            name={field.key}
                            required={field.required}
                            value={answers[field.key]}
                            onChange={event => updateAnswer(field.key, event.target.value)}
                            className={inputClassName}
                            rows={4}
                          />
                        ) : field.type === 'select' ? (
                          <select
                            id={`inquiry-${field.key}`}
                            name={field.key}
                            required={field.required}
                            value={answers[field.key]}
                            onChange={event => updateAnswer(field.key, event.target.value)}
                            className={inputClassName}
                          >
                            <option value="">Select an option</option>
                            {field.options.map(option => <option key={`${field.key}-${option.value}`} value={option.value}>{option.label}</option>)}
                          </select>
                        ) : (
                          <input
                            id={`inquiry-${field.key}`}
                            name={field.key}
                            type={field.type}
                            required={field.required}
                            min={field.key === 'guest_count' ? 1 : undefined}
                            step={field.key === 'guest_count' ? 1 : undefined}
                            value={answers[field.key]}
                            onChange={event => {
                              const value = event.target.value;
                              if (field.key === 'guest_count' && value !== '' && Number(value) < 1) {
                                updateAnswer(field.key, '1');
                                return;
                              }
                              updateAnswer(field.key, value);
                            }}
                            className={inputClassName}
                          />
                        )}
                      </div>
                    );
                  })}

                  <div>
                    <h2 className="mb-2 text-base font-bold text-gray-900">Please attach any inspiration photos here.</h2>
                    <label className="flex min-h-24 cursor-pointer items-center justify-center rounded-md border-2 border-dashed border-gray-300 bg-gray-50 px-4 text-center text-sm text-gray-600 hover:border-coral-400">
                      <input
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/gif,image/webp,application/pdf"
                        className="sr-only"
                        onChange={event => setInspirationFiles(Array.from(event.target.files ?? []))}
                      />
                      {inspirationFiles.length
                        ? `${inspirationFiles.length} file${inspirationFiles.length === 1 ? '' : 's'} selected`
                        : 'Choose file(s) to upload or drag files here'}
                    </label>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700" htmlFor="inquiry-dietary_notes">
                      Dietary Requirements or Allergies
                    </label>
                    <textarea
                      id="inquiry-dietary_notes"
                      name="dietary_notes"
                      rows={2}
                      value={answers.dietary_notes}
                      onChange={event => updateAnswer('dietary_notes', event.target.value)}
                      placeholder="List any allergies or dietary requirements"
                      className={inputClassName}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700" htmlFor="inquiry-additional_notes">
                      Additional Notes or Special Requests
                    </label>
                    <textarea
                      id="inquiry-additional_notes"
                      name="additional_notes"
                      rows={4}
                      value={answers.additional_notes}
                      onChange={event => updateAnswer('additional_notes', event.target.value)}
                      placeholder="Tell us anything else you'd like us to know about your vision..."
                      className={inputClassName}
                    />
                  </div>
                </div>

                {submissionError && (
                  <p className="mt-5 text-sm text-red-700" role="alert">
                    We couldn&apos;t save your inquiry: {submissionError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-5 rounded-md bg-coral-500 px-5 py-2.5 font-medium text-white hover:bg-coral-600 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? 'Submitting...' : 'Submit'}
                </button>
              </form>
            </div>
          </>
        )}
      </div>
    </main>
  );
};

export default PublicInquiryPage;
