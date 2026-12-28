USE kitten_pet_care;

UPDATE users
SET status_aktif = FALSE
WHERE email IN (
  'dokter@kittenpetcare.id',
  'kasir@kittenpetcare.id',
  'pelanggan@kittenpetcare.id'
)
  AND password = '$2a$10$JCsiAJXDlkiJY3cXq1w9CuX2iBic5i9LoCSGRIieRbpWzyQAZUsoS';
