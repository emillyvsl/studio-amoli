UPDATE services
SET duration = 20,
    details = CASE WHEN details IS NULL THEN NULL
                   ELSE jsonb_set(details, '{durations}', '{}'::jsonb) END
WHERE name = 'Remoção da extensão' AND category = 'Cílios';
