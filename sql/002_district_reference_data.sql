-- Public, non-sensitive district reference data used by the application.
-- INSERT IGNORE preserves any existing reference rows.
INSERT IGNORE INTO districts (district_code, name, division) VALUES
  ('DHK', 'Dhaka', 'Dhaka'),
  ('CTG', 'Chattogram', 'Chattogram'),
  ('RAJ', 'Rajshahi', 'Rajshahi'),
  ('KHL', 'Khulna', 'Khulna'),
  ('SYL', 'Sylhet', 'Sylhet'),
  ('BAR', 'Barishal', 'Barishal'),
  ('RNG', 'Rangpur', 'Rangpur'),
  ('MYM', 'Mymensingh', 'Mymensingh'),
  ('COM', 'Cumilla', 'Chattogram'),
  ('NAR', 'Narayanganj', 'Dhaka'),
  ('GAZ', 'Gazipur', 'Dhaka'),
  ('BOG', 'Bogura', 'Rajshahi');
