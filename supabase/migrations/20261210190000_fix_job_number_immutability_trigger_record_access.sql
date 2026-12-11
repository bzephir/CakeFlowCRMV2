CREATE OR REPLACE FUNCTION public.prevent_job_number_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF TG_TABLE_NAME = 'inquiries' THEN
    IF ROW(NEW.job_year, NEW.job_month, NEW.job_seq, NEW.job_base, NEW.inquiry_number)
        IS DISTINCT FROM
       ROW(OLD.job_year, OLD.job_month, OLD.job_seq, OLD.job_base, OLD.inquiry_number) THEN
      RAISE EXCEPTION 'Inquiry job numbers are immutable';
    END IF;
  ELSIF TG_TABLE_NAME = 'quotes' THEN
    IF ROW(NEW.job_year, NEW.job_month, NEW.job_seq, NEW.job_base, NEW.quote_number)
        IS DISTINCT FROM
       ROW(OLD.job_year, OLD.job_month, OLD.job_seq, OLD.job_base, OLD.quote_number) THEN
      RAISE EXCEPTION 'Quote job numbers are immutable';
    END IF;
  ELSIF TG_TABLE_NAME = 'orders' THEN
    IF ROW(NEW.job_year, NEW.job_month, NEW.job_seq, NEW.job_base, NEW.order_number)
         IS DISTINCT FROM
       ROW(OLD.job_year, OLD.job_month, OLD.job_seq, OLD.job_base, OLD.order_number)
       OR NEW.quote_id IS DISTINCT FROM OLD.quote_id THEN
      RAISE EXCEPTION 'Order job numbers and quote links are immutable';
    END IF;
  ELSE
    RAISE EXCEPTION 'Unsupported table for job number immutability trigger: %', TG_TABLE_NAME;
  END IF;

  RETURN NEW;
END;
$$;
