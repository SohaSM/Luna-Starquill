-- Run this once in Supabase: SQL Editor, New query, paste, Run.
-- It makes the picture list and a public folder ("bucket") for the picture files.

create table if not exists public.backgrounds (
  id bigint generated always as identity primary key,
  name text not null unique,
  description text not null default '',
  moving text, -- file name of the GIF in the bucket
  wide text,   -- file name of the still computer picture
  tall text,   -- file name of the phone picture
  position int not null default 100,
  created_at timestamptz not null default now()
);

-- Visitors can look, but only you (in the Supabase dashboard) can add, change or delete.
alter table public.backgrounds enable row level security;
drop policy if exists "Anyone can see backgrounds" on public.backgrounds;
create policy "Anyone can see backgrounds" on public.backgrounds for select to anon, authenticated using (true);
revoke all on public.backgrounds from anon, authenticated;
grant select on public.backgrounds to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('backgrounds', 'backgrounds', true, 20971520, array['image/gif', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

insert into public.backgrounds (name, description, moving, wide, tall, position) values
  ('Cozy Desk', 'A black kitten on a notebook beside a cat mug and iced coffee', 'cozy-desk-moving.gif', 'cozy-desk-wide.jpg', 'cozy-desk-tall.jpg', 1),
  ('Frog Pond', 'A frog on a lily pad under a toadstool in the rain', 'frog-pond-moving.gif', 'frog-pond-wide.jpg', 'frog-pond-tall.jpg', 2),
  ('Sea Dragon', 'A small blue dragon on soft blue waves', 'sea-dragon-moving.gif', 'sea-dragon-wide.jpg', 'sea-dragon-tall.jpg', 3),
  ('Box Drifter', 'A pink space kitten drifting in a box', 'box-drifter-moving.gif', 'box-drifter-wide.jpg', 'box-drifter-tall.jpg', 4),
  ('Moon Nap', 'A baby dragon asleep on a crescent moon', 'moon-nap-moving.gif', 'moon-nap-wide.jpg', 'moon-nap-tall.jpg', 5),
  ('Pocket Planet', 'A bunny on a tiny planet', 'pocket-planet-moving.gif', 'pocket-planet-wide.jpg', 'pocket-planet-tall.jpg', 6),
  ('Dragon Flight', 'A purple dragon flying past the moon', 'dragon-flight-moving.gif', 'dragon-flight-wide.jpg', 'dragon-flight-tall.jpg', 7),
  ('Star Fishing', 'An orange cat on a cloud fishing for stars', 'star-fishing-moving.gif', 'star-fishing-wide.jpg', 'star-fishing-tall.jpg', 8),
  ('Teacup Saucer', 'A little alien in a flying teacup', 'teacup-saucer-moving.gif', 'teacup-saucer-wide.jpg', 'teacup-saucer-tall.jpg', 9),
  ('Jelly Drift', 'Glowing jellyfish among the stars', 'jelly-drift-moving.gif', 'jelly-drift-wide.jpg', 'jelly-drift-tall.jpg', 10),
  ('Sky Whale', 'A whale with a house and trees on its back', 'sky-whale-moving.gif', 'sky-whale-wide.jpg', 'sky-whale-tall.jpg', 11),
  ('Balloon Bear', 'A bear waving from a hot air balloon', 'balloon-bear-moving.gif', 'balloon-bear-wide.jpg', 'balloon-bear-tall.jpg', 12),
  ('Donut Float', 'An axolotl floating in a donut', 'donut-float-moving.gif', 'donut-float-wide.jpg', 'donut-float-tall.jpg', 13)
on conflict (name) do nothing;
