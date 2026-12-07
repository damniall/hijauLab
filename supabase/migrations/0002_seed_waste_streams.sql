-- Waste streams for the AI Idea Generator (B1).
insert into public.waste_streams (slug, name_en, name_ms, icon) values
  ('food', 'Food waste', 'Sisa makanan', '🍲'),
  ('plastic', 'Plastic', 'Plastik', '🧴'),
  ('textile', 'Textile', 'Tekstil', '👕'),
  ('e-waste', 'E-waste', 'E-sisa', '🔌'),
  ('agri-waste', 'Agricultural waste', 'Sisa pertanian', '🌾'),
  ('used-cooking-oil', 'Used cooking oil', 'Minyak masak terpakai', '🛢️'),
  ('energy', 'Energy', 'Tenaga', '⚡')
on conflict (slug) do nothing;
