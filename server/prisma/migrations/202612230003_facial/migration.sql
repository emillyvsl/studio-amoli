ALTER TABLE "services" ALTER COLUMN "price" DROP NOT NULL;
INSERT INTO "categories" ("name") VALUES ('Facial') ON CONFLICT ("name") DO NOTHING;
WITH inserted AS (
  INSERT INTO "services" ("name","category","description","duration","price")
  SELECT 'Limpeza de pele','Facial','Procedimento de cuidado facial voltado à limpeza da pele. Consulte Sarah Matana para conhecer as etapas.',90,NULL
  WHERE NOT EXISTS (SELECT 1 FROM "services" WHERE lower("name") = 'limpeza de pele')
  RETURNING id
)
UPDATE "professionals" SET service_ids = array_append(service_ids,inserted.id)
FROM inserted WHERE lower("professionals".name)='sarah matana' AND NOT all_services;
