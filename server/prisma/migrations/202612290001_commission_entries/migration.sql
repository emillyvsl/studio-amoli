CREATE TABLE commission_entries (
  id SERIAL PRIMARY KEY,
  booking_id INTEGER NOT NULL REFERENCES bookings(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  kind TEXT NOT NULL CHECK (kind IN ('deposit','direct','payout','reversal')),
  recipient TEXT NOT NULL CHECK (recipient IN ('studio','professional')),
  method TEXT NOT NULL,
  cents INTEGER NOT NULL CHECK (cents > 0),
  rate_bps INTEGER CHECK (rate_bps BETWEEN 0 AND 10000),
  reverses INTEGER REFERENCES commission_entries(id),
  operation TEXT NOT NULL UNIQUE,
  actor_id INTEGER,
  created_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ((kind='reversal') = (reverses IS NOT NULL)),
  CHECK ((kind='payout') = (rate_bps IS NOT NULL))
);
CREATE INDEX commission_entries_booking_id_idx ON commission_entries(booking_id);

-- Only allocate historic checkouts whose approved amount matches the saved shares.
-- Unattributed manual receipts require confirmation by the operator.
WITH shares AS (
  SELECT p.id, p.amount, p.created_at, b.id AS booking_id, round(b.deposit*100)::int AS cents,
    sum(round(b.deposit*100)) OVER (PARTITION BY p.id) AS allocated
  FROM payments p JOIN bookings anchor ON anchor.id=p.booking_id
  JOIN bookings b ON b.id=anchor.id OR b.group_id=anchor.group_id
  WHERE p.status='Aprovado' AND NOT b.is_test
)
INSERT INTO commission_entries(booking_id,kind,recipient,method,cents,operation,created_at)
SELECT DISTINCT ON (booking_id) booking_id,'deposit','studio','InfinitePay',cents,
  'checkout:'||id||':'||booking_id,created_at
FROM shares WHERE allocated=amount AND cents>0 ORDER BY booking_id,created_at,id;
