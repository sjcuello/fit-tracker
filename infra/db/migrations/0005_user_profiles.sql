-- Each person's own data, for later calories and distance. Every value is optional: NULL is "not given", never 0.
-- Only in this account: nothing here is written to the band.
CREATE TABLE user_profiles (
  user_id    uuid PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  height_cm  smallint CHECK (height_cm BETWEEN 100 AND 250),
  weight_kg  numeric(4, 1) CHECK (weight_kg BETWEEN 20 AND 300),
  -- The upper bound (the current year) is checked by the API: a CHECK cannot depend on the date.
  birth_year smallint CHECK (birth_year >= 1900),
  sex        text CHECK (sex IN ('female', 'male'))
);
