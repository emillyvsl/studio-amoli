INSERT INTO categories (name) VALUES ('Cílios') ON CONFLICT (name) DO NOTHING;

INSERT INTO services (name, category, description, duration, price, image, active)
SELECT 'Remoção da extensão', 'Cílios',
       'A remoção é feita exclusivamente no Studio Amoli, com produto próprio para retirar as extensões de cílios.',
       30, 50, '/images/catalog/remocao.webp', true
WHERE NOT EXISTS (SELECT 1 FROM services WHERE name='Remoção da extensão' AND category='Cílios');

UPDATE services SET duration=30,price=50,active=true,manager_only=false
WHERE name='Remoção da extensão' AND category='Cílios';

UPDATE professionals p SET service_ids=array_append(p.service_ids,s.id)
FROM services s WHERE s.name='Remoção da extensão' AND s.category='Cílios'
  AND p.name IN ('Andressa','Sarah Matana') AND NOT p.all_services
  AND NOT (s.id=ANY(p.service_ids));
