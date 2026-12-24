WITH removed AS (
  DELETE FROM services AS s
  WHERE s.name = 'Teste de mecha' AND s.category = 'TESTES'
    AND s.manager_only AND s.price = 0
    AND NOT EXISTS (SELECT 1 FROM bookings b WHERE s.id = ANY(b.service_ids))
  RETURNING id
)
UPDATE professionals p
SET service_ids = ARRAY(SELECT unnest(p.service_ids) EXCEPT SELECT id FROM removed)
WHERE EXISTS (SELECT 1 FROM removed r WHERE r.id = ANY(p.service_ids));

UPDATE services SET active = false
WHERE name = 'Teste de mecha' AND category = 'TESTES' AND manager_only AND price = 0;
