-- Carnet tactique : base Supabase (comptes, ligues de pronos entre amis, alertes)
-- À coller une fois dans Supabase > SQL Editor > New query > Run.

-- Matchs (tenus à jour par la fonction « alertes », toutes les minutes)
create table if not exists matchs (
  id text primary key,
  comp text not null,
  debut timestamptz not null,
  dom text not null,
  ext text not null,
  bd int, be int,
  etat text not null default 'pre',       -- pre / in / post
  maj timestamptz default now()
);

-- Profil public (pseudo affiché dans les ligues)
create table if not exists profils (
  id uuid primary key references auth.users on delete cascade,
  pseudo text not null unique check (char_length(pseudo) between 2 and 24),
  club text,
  cree timestamptz default now()
);

-- Ligues entre amis : on rejoint avec un code à 6 caractères
create table if not exists ligues (
  id uuid primary key default gen_random_uuid(),
  nom text not null check (char_length(nom) between 2 and 40),
  code text not null unique,
  createur uuid not null references profils on delete cascade,
  cree timestamptz default now()
);
create table if not exists membres (
  ligue uuid references ligues on delete cascade,
  joueur uuid references profils on delete cascade,
  rejoint timestamptz default now(),
  primary key (ligue, joueur)
);

-- Pronostics : modifiables jusqu'au coup d'envoi seulement
create table if not exists pronos (
  joueur uuid references profils on delete cascade,
  match text references matchs on delete cascade,
  bd int not null check (bd between 0 and 20),
  be int not null check (be between 0 and 20),
  maj timestamptz default now(),
  primary key (joueur, match)
);

-- Abonnements aux alertes (notifications même appli fermée)
create table if not exists abonnements (
  endpoint text primary key,
  joueur uuid references profils on delete cascade,
  p256dh text not null,
  auth text not null,
  clubs text[] not null default '{}',
  cree timestamptz default now()
);
-- Événements déjà envoyés (pas de doublon)
create table if not exists alertes_envoyees (cle text primary key, cree timestamptz default now());

-- Points : 3 score exact, 1 bon résultat
create or replace view points as
select p.joueur, p.match, case
  when m.etat <> 'post' then null
  when p.bd = m.bd and p.be = m.be then 3
  when sign(p.bd - p.be) = sign(m.bd - m.be) then 1 else 0 end as pts
from pronos p join matchs m on m.id = p.match;

create or replace view classement_ligues as
select mb.ligue, pr.pseudo, mb.joueur,
  coalesce(sum(pt.pts), 0) as points,
  count(*) filter (where pt.pts = 3) as exacts,
  count(*) filter (where pt.pts is not null) as joues
from membres mb join profils pr on pr.id = mb.joueur
left join points pt on pt.joueur = mb.joueur
group by mb.ligue, pr.pseudo, mb.joueur;

-- Sécurité (RLS) : chacun ne touche qu'à ses données
alter table matchs enable row level security;
alter table profils enable row level security;
alter table ligues enable row level security;
alter table membres enable row level security;
alter table pronos enable row level security;
alter table abonnements enable row level security;
alter table alertes_envoyees enable row level security;

create policy "matchs lisibles" on matchs for select using (true);
create policy "profils lisibles" on profils for select using (true);
create policy "mon profil" on profils for insert with check (auth.uid() = id);
create policy "mon profil maj" on profils for update using (auth.uid() = id);

create policy "ligues lisibles" on ligues for select using (true);
create policy "créer une ligue" on ligues for insert with check (auth.uid() = createur);
create policy "supprimer ma ligue" on ligues for delete using (auth.uid() = createur);

create policy "membres lisibles" on membres for select using (true);
create policy "rejoindre" on membres for insert with check (auth.uid() = joueur);
create policy "quitter" on membres for delete using (auth.uid() = joueur);

-- Mes pronos : toujours visibles ; ceux des autres : seulement après le coup d'envoi
create policy "pronos visibles" on pronos for select using (
  auth.uid() = joueur or exists (select 1 from matchs m where m.id = match and m.debut <= now()));
create policy "pronoster avant le match" on pronos for insert with check (
  auth.uid() = joueur and exists (select 1 from matchs m where m.id = match and m.debut > now()));
create policy "modifier avant le match" on pronos for update using (
  auth.uid() = joueur and exists (select 1 from matchs m where m.id = match and m.debut > now()));

create policy "mes abonnements" on abonnements for all using (auth.uid() = joueur) with check (auth.uid() = joueur);
-- (la fonction serveur utilise la clé « service_role », qui passe outre ces règles)

-- Droits explicites (les projets Supabase récents n'en donnent pas par défaut)
grant usage on schema public to anon, authenticated;
grant select on matchs, profils, ligues, membres, points, classement_ligues to anon, authenticated;
grant select, insert, update on profils to authenticated;
grant select, insert, delete on ligues, membres to authenticated;
grant select, insert, update on pronos to authenticated;
grant select, insert, update, delete on abonnements to authenticated;
grant all on all tables in schema public to service_role;

-- Ajout football-data : noms des équipes, identifiant football-data, calendrier envoyé par l'appli
alter table matchs add column if not exists dom_nom text;
alter table matchs add column if not exists ext_nom text;
alter table matchs add column if not exists fd_id bigint;
create or replace function semer_matchs(l jsonb) returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if jsonb_array_length(l) > 600 then raise exception 'trop de matchs'; end if;
  insert into matchs (id, comp, debut, dom, ext, dom_nom, ext_nom, etat)
  select x->>'id', x->>'comp', (x->>'debut')::timestamptz, x->>'dom', x->>'ext', x->>'dom_nom', x->>'ext_nom', 'pre'
  from jsonb_array_elements(l) x
  where (x->>'debut')::timestamptz between now() - interval '2 days' and now() + interval '31 days'
  on conflict (id) do update set dom_nom = excluded.dom_nom, ext_nom = excluded.ext_nom,
    debut = case when matchs.fd_id is null and matchs.etat = 'pre' then excluded.debut else matchs.debut end;
  get diagnostics n = row_count; return n;
end $$;
revoke all on function semer_matchs(jsonb) from public, anon;
grant execute on function semer_matchs(jsonb) to authenticated;
