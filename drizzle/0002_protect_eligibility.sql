CREATE OR REPLACE FUNCTION protect_eligibility()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.eligibility IS DISTINCT FROM OLD.eligibility
       AND EXISTS (
           SELECT 1
           FROM receipt
           WHERE enrollment_id = OLD.id
       )
    THEN
        RAISE EXCEPTION
            'Eligibility cannot be changed after aid receipt.';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

--> statement-breakpoint

CREATE TRIGGER prevent_eligibility_change
BEFORE UPDATE OF eligibility ON enrollment
FOR EACH ROW
EXECUTE FUNCTION protect_eligibility();
--> statement-breakpoint

CREATE OR REPLACE FUNCTION lock_receipt_enrollment()
RETURNS TRIGGER AS $$
BEGIN
    PERFORM 1
    FROM enrollment
    WHERE id = NEW.enrollment_id
    FOR UPDATE;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

--> statement-breakpoint

CREATE TRIGGER lock_enrollment_before_receipt
BEFORE INSERT OR UPDATE OF enrollment_id ON receipt
FOR EACH ROW
EXECUTE FUNCTION lock_receipt_enrollment();