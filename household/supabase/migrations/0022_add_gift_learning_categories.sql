insert into public.categories (name, icon, default_split_daniel, default_split_adel, is_personal)
select seed.name, seed.icon, seed.split_daniel, seed.split_adel, true
from (values
  ('Gift Daniel', '🎁', 100, 0),
  ('Gift Adel', '🎁', 0, 100),
  ('Learning Daniel', '📚', 100, 0),
  ('Learning Adel', '📚', 0, 100)
) as seed (name, icon, split_daniel, split_adel)
where not exists (select 1 from public.categories where name = seed.name);
