UPDATE services SET image = '' WHERE image IN ('/images/mechas.jpg', '/images/escova.jpg', '/images/tratamento.jpg', '/images/maquiagem.jpg');
ALTER TABLE salon ALTER COLUMN name SET DEFAULT 'Studio Amoli';
UPDATE salon SET name = 'Studio Amoli' WHERE name = 'Bogéa Glam';
