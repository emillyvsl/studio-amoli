BEGIN;
INSERT INTO categories (name) VALUES ('Cílios'), ('Sobrancelhas'), ('Facial')
ON CONFLICT (name) DO NOTHING;

CREATE TEMP TABLE amoli_prices ON COMMIT DROP AS
SELECT * FROM (VALUES
  ('Efeito Gringo','Cílios',140,120,''),
  ('Design com tintura','Sobrancelhas',50,90,'Design associado à coloração dos fios da sobrancelha.'),
  ('Depilação do buço','Sobrancelhas',10,10,'Remoção dos pelos da região acima dos lábios.'),
  ('Limpeza de pele','Facial',100,90,'Procedimento de cuidado facial voltado à limpeza da pele. Consulte Sarah Matana para conhecer as etapas.')
) AS data(name,category,price,duration,description);

UPDATE services s SET price=c.price FROM amoli_prices c
WHERE lower(s.name)=lower(c.name) AND s.category=c.category AND NOT s.manager_only;

INSERT INTO services (name,category,price,duration,description,active)
SELECT c.name,c.category,c.price,c.duration,c.description,true FROM amoli_prices c
WHERE NOT EXISTS (SELECT 1 FROM services s WHERE lower(s.name)=lower(c.name) AND s.category=c.category);

UPDATE services SET duration=2,
  details=CASE WHEN details IS NULL THEN NULL ELSE jsonb_set(details,'{durations}','{}'::jsonb) END
WHERE name='Remoção da extensão' AND category='Cílios';

UPDATE professionals p SET service_ids=p.service_ids || ARRAY(
  SELECT s.id FROM services s
  WHERE s.active AND NOT s.manager_only AND NOT (s.id=ANY(p.service_ids))
    AND ((s.category='Cílios' AND s.name='Remoção da extensão')
      OR (s.category='Sobrancelhas' AND lower(s.name)='design com tintura')
      OR (p.name='Andressa' AND s.category='Cílios' AND lower(s.name)='efeito gringo')
      OR (p.name='Sarah Matana' AND ((s.category='Sobrancelhas' AND lower(s.name)='depilação do buço')
        OR (s.category='Facial' AND lower(s.name)='limpeza de pele'))))
)
WHERE p.name IN ('Andressa','Sarah Matana') AND NOT p.all_services;
COMMIT;
