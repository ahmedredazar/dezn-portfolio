-- ==========================================================================
-- DEZN portfolio — projects that live in the database.
--
-- Run this ONCE in the Supabase SQL editor of the project that already serves
-- the Red Zone site. It creates one table of its own, public.portfolio_projects,
-- with the same access discipline as the news tables: the public reads published
-- projects only, and only an editor may write. It does not touch any Red Zone
-- table, and it does not create users.
--
-- Images go into the bucket that already exists (covers), under the prefix
-- portfolio/, so nothing new has to be provisioned for storage.
-- ==========================================================================

create table if not exists public.portfolio_projects (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique,
  title        text not null,
  title_en     text default '',
  category     text not null default 'residential',
  cat_label    text default '',
  cat_label_en text default '',
  meta         text default '',
  meta_en      text default '',
  specs        jsonb not null default '[]'::jsonb,
  specs_en     jsonb not null default '[]'::jsonb,
  body         text default '',
  body_en      text default '',
  cover        text default '',
  thumb        text default '',
  gallery      jsonb not null default '[]'::jsonb,
  published    boolean not null default false,
  sort         integer not null default 100,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- the policies decide which rows a role may see or change; these grants decide
-- whether the role may touch the table at all. Without them PostgREST answers
-- "permission denied for table portfolio_projects" even though the policies are
-- right, so they belong with the table.
grant usage on schema public to anon, authenticated;
grant select on public.portfolio_projects to anon, authenticated;
grant insert, update, delete on public.portfolio_projects to authenticated;

alter table public.portfolio_projects enable row level security;

-- the public reads what is published; an editor reads everything, drafts included
drop policy if exists portfolio_read on public.portfolio_projects;
create policy portfolio_read on public.portfolio_projects
  for select using (published or public.is_editor());

drop policy if exists portfolio_insert on public.portfolio_projects;
create policy portfolio_insert on public.portfolio_projects
  for insert to authenticated with check (public.is_editor());

drop policy if exists portfolio_update on public.portfolio_projects;
create policy portfolio_update on public.portfolio_projects
  for update to authenticated using (public.is_editor()) with check (public.is_editor());

drop policy if exists portfolio_delete on public.portfolio_projects;
create policy portfolio_delete on public.portfolio_projects
  for delete to authenticated using (public.is_editor());

-- ------------------------------------------------------------------ the eight
-- The projects the site carries today, with the text and the images it already
-- shows, so nothing disappears when the pages start reading from here.
-- Re-running this file is safe: an existing slug is left alone.
insert into public.portfolio_projects
  (slug, title, title_en, category, cat_label, cat_label_en, meta, meta_en,
   specs, specs_en, body, body_en, cover, thumb, gallery, published, sort)
values
(
  $t$villa$t$, $t$فيلا سكنية حديثة$t$, $t$Modern Residential Villa$t$, $t$residential$t$,
  $t$سكني$t$, $t$Residential$t$,
  $t$Residential Architecture · 2025 · 450 م²$t$, $t$Residential Architecture · 2025 · 450 m²$t$,
  $j$[["المساحة","450 م²"],["السنة","2025"],["النوع","فيلا مستقلة"],["الموقع","القاهرة"],["الحالة","تصميم"]]$j$::jsonb, $j$[["Area","450 m²"],["Year","2025"],["Type","Detached villa"],["Location","Cairo"],["Status","Design"]]$j$::jsonb,
  $t$
        <p>مشروع فيلا سكنية مستقلة بمساحة 450 متر مربع، مصممة لعائلة معاصرة مع تركيز على الإضاءة الطبيعية والمساحات المفتوحة.</p>
        <p>التصميم يعتمد على خطوط بسيطة ونظيفة، مع استخدام مواد طبيعية مثل الحجر والخرسانة المكشوفة والزجاج الكبير. الواجهة الجنوبية تحتوي على فتحات واسعة لتعظيم دخول الشمس شتاءً وتقليلها صيفاً.</p>
        <p><strong>البرنامج الوظيفي:</strong></p>
        <ul>
          <li>طابق أرضي: صالة معيشة مفتوحة + مطبخ + غرفة ضيوف + حمام</li>
          <li>طابق أول: 3 غرف نوم + حمامين + تراس</li>
          <li>سطح: منطقة جلوس خارجية مع إطلالة</li>
        </ul>
        <p>التصميم الداخلي يتبع نفس روح الواجهة: ألوان محايدة، خامات طبيعية، وأثاث بسيط. الإضاءة مختلطة بين طبيعية وصناعية مخفية.</p>
        <p>تم التنفيذ باستخدام: AutoCAD · Revit · 3ds Max</p>
      $t$, $t$<p>A 450 m² detached residential villa designed for a contemporary family, with a focus on natural light and open spaces.</p><p>Clean lines, natural materials such as stone, exposed concrete, and large glass. The south facade maximizes winter sun and limits summer heat.</p><p><strong>Program:</strong></p><ul><li>Ground: open living + kitchen + guest room + bath</li><li>First: 3 bedrooms + 2 baths + terrace</li><li>Roof: outdoor seating with views</li></ul><p>Tools: AutoCAD · Revit · 3ds Max</p>$t$,
  $t$assets/img/1487958449943-2429e8be8624-1400x900.jpg$t$, $t$assets/img/1487958449943-2429e8be8624-800x600.jpg$t$, $j$["assets/img/1600585154340-be6161a56a0c-800x600.jpg","assets/img/1600607687939-ce8a6c25118c-800x600.jpg","assets/img/1600596542815-ffad4c1539a9-800x600.jpg"]$j$::jsonb,
  true, 10
),
(
  $t$complex$t$, $t$مجمع سكني فاخر$t$, $t$Luxury Residential Complex$t$, $t$residential$t$,
  $t$سكني$t$, $t$Residential$t$,
  $t$Multi-family · 2024$t$, $t$Multi-family · 2024$t$,
  $j$[["المساحة","12000 م²"],["السنة","2024"],["النوع","مجمع سكني"],["الوحدات","48"],["الموقع","القاهرة"]]$j$::jsonb, $j$[["Area","12,000 m²"],["Year","2024"],["Type","Residential complex"],["Units","48"],["Location","Cairo"]]$j$::jsonb,
  $t$<p>مجمع سكني منظم حول أفنية خضراء مشتركة. كل وحدة تحتفظ بخصوصيتها مع إحساس بالمجتمع في المساحات المشتركة.</p><p>الممرات والفراغات العامة مصممة لتقليل الحركة العابرة وزيادة الأمان والخصوصية.</p>$t$, $t$<p>A residential complex organized around shared green courtyards. Each unit keeps privacy while common spaces build community.</p>$t$,
  $t$assets/img/1600585154340-be6161a56a0c-1400x900.jpg$t$, $t$assets/img/1600585154340-be6161a56a0c-800x600.jpg$t$, $j$["assets/img/1487958449943-2429e8be8624-800x600.jpg","assets/img/1600047509807-ba8f99d2cdde-800x600.jpg"]$j$::jsonb,
  true, 20
),
(
  $t$apartment$t$, $t$تصميم داخلي - شقة$t$, $t$Interior Design — Apartment$t$, $t$interior$t$,
  $t$داخلي$t$, $t$Interior$t$,
  $t$Interior Design · 2025$t$, $t$Interior Design · 2025$t$,
  $j$[["المساحة","180 م²"],["السنة","2025"],["النوع","تصميم داخلي"],["الغرف","3+1"]]$j$::jsonb, $j$[["Area","180 m²"],["Year","2025"],["Type","Interior"],["Rooms","3+1"]]$j$::jsonb,
  $t$<p>تصميم داخلي هادئ لشقة سكنية: خامات طبيعية، إضاءة ناعمة، وتكوين بسيط للأثاث والمساحات.</p><p>الألوان محايدة مع لمسات خشبية ومعدنية خفيفة لخلق جو مريح للعائلة.</p>$t$, $t$<p>A calm interior for a family apartment: natural materials, soft lighting, and simple furniture layout.</p>$t$,
  $t$assets/img/1600607687939-ce8a6c25118c-1400x900.jpg$t$, $t$assets/img/1600607687939-ce8a6c25118c-800x600.jpg$t$, $j$["assets/img/1600566753190-17f0baa2a6c3-800x600.jpg","assets/img/1497366754035-f200968a6e72-800x600.jpg"]$j$::jsonb,
  true, 30
),
(
  $t$office$t$, $t$مبنى إداري حديث$t$, $t$Modern Office Building$t$, $t$commercial$t$,
  $t$تجاري$t$, $t$Commercial$t$,
  $t$Commercial · 2024$t$, $t$Commercial · 2024$t$,
  $j$[["المساحة","8500 م²"],["السنة","2024"],["النوع","مكاتب"],["الأدوار","12"]]$j$::jsonb, $j$[["Area","8,500 m²"],["Year","2024"],["Type","Offices"],["Floors","12"]]$j$::jsonb,
  $t$<p>مبنى إداري بواجهة زجاجية وأدوار مرنة تناسب فرق العمل المتغيرة. التركيز على الإضاءة الطبيعية والتهوية والوضوح في الحركة الرأسية والأفقية.</p>$t$, $t$<p>An office building with a glass facade and flexible floors for changing teams, focusing on daylight, ventilation, and clear circulation.</p>$t$,
  $t$assets/img/1497366216548-37526070297c-1400x900.jpg$t$, $t$assets/img/1497366216548-37526070297c-800x600.jpg$t$, $j$["assets/img/1486406146926-c627a92ad1ab-800x600.jpg","assets/img/1497366754035-f200968a6e72-800x600.jpg"]$j$::jsonb,
  true, 40
),
(
  $t$museum$t$, $t$مركز ثقافي ومتحف$t$, $t$Cultural Center & Museum$t$, $t$public$t$,
  $t$عام / ثقافي$t$, $t$Public / Cultural$t$,
  $t$Cultural · 2023$t$, $t$Cultural · 2023$t$,
  $j$[["المساحة","6000 م²"],["السنة","2023"],["النوع","ثقافي"],["الموقع","القاهرة"]]$j$::jsonb, $j$[["Area","6,000 m²"],["Year","2023"],["Type","Cultural"],["Location","Cairo"]]$j$::jsonb,
  $t$<p>مركز ثقافي ومتحف بكتلة نحتية ومدخل مفتوح يستقبل الجمهور. المسار الداخلي يربط قاعات العرض بفراغات الاستراحة والإطلالات الخارجية.</p>$t$, $t$<p>A cultural center and museum with a sculptural mass and open entrance. The interior path links galleries to rest areas and outdoor views.</p>$t$,
  $t$assets/img/1600566753086-00f18fb6b3ea-1400x900.jpg$t$, $t$assets/img/1600566753086-00f18fb6b3ea-800x600.jpg$t$, $j$["assets/img/1487958449943-2429e8be8624-800x600.jpg","assets/img/1600047509807-ba8f99d2cdde-800x600.jpg"]$j$::jsonb,
  true, 50
),
(
  $t$resort$t$, $t$منتجع سياحي$t$, $t$Tourist Resort$t$, $t$landscape$t$,
  $t$منتجعات$t$, $t$Resorts$t$,
  $t$Hospitality · 2024$t$, $t$Hospitality · 2024$t$,
  $j$[["المساحة","25000 م²"],["السنة","2024"],["النوع","منتجع"],["الوحدات","80"]]$j$::jsonb, $j$[["Area","25,000 m²"],["Year","2024"],["Type","Resort"],["Units","80"]]$j$::jsonb,
  $t$<p>منتجع سياحي بمساحات مفتوحة وإطلالات وخدمات متكاملة. التخطيط يفصل بين حركة الزوار والخدمات مع الحفاظ على الهوية البصرية للمكان.</p>$t$, $t$<p>A tourist resort with open spaces, views, and full services. Planning separates guest flow from services while keeping a clear visual identity.</p>$t$,
  $t$assets/img/1600047509807-ba8f99d2cdde-1400x900.jpg$t$, $t$assets/img/1600047509807-ba8f99d2cdde-800x600.jpg$t$, $j$["assets/img/1600596542815-ffad4c1539a9-800x600.jpg","assets/img/1600585154340-be6161a56a0c-800x600.jpg"]$j$::jsonb,
  true, 60
),
(
  $t$beach$t$, $t$بيت صيفي على البحر$t$, $t$Seaside Summer House$t$, $t$residential$t$,
  $t$سكني$t$, $t$Residential$t$,
  $t$Coastal Residential · 2024$t$, $t$Coastal Residential · 2024$t$,
  $j$[["المساحة","320 م²"],["السنة","2024"],["النوع","بيت صيفي"],["الموقع","ساحل"]]$j$::jsonb, $j$[["Area","320 m²"],["Year","2024"],["Type","Summer house"],["Location","Coast"]]$j$::jsonb,
  $t$<p>بيت صيفي مفتوح على البحر مع تراسات مظللة وخامات مناسبة للمناخ الساحلي. المخطط يتابع خط الأفق ويقلل من التعرض المباشر للشمس في أوقات الذروة.</p>$t$, $t$<p>A summer house open to the sea with shaded terraces and coastal-appropriate materials.</p>$t$,
  $t$assets/img/1600596542815-ffad4c1539a9-1400x900.jpg$t$, $t$assets/img/1600596542815-ffad4c1539a9-800x600.jpg$t$, $j$["assets/img/1600047509807-ba8f99d2cdde-800x600.jpg","assets/img/1487958449943-2429e8be8624-800x600.jpg"]$j$::jsonb,
  true, 70
),
(
  $t$mall$t$, $t$مركز تسوق حديث$t$, $t$Modern Shopping Center$t$, $t$commercial$t$,
  $t$تجاري$t$, $t$Commercial$t$,
  $t$Retail · 2024$t$, $t$Retail · 2024$t$,
  $j$[["المساحة","18000 م²"],["السنة","2024"],["النوع","تجزئة"],["المحاور","3"]]$j$::jsonb, $j$[["Area","18,000 m²"],["Year","2024"],["Type","Retail"],["Axes","3"]]$j$::jsonb,
  $t$<p>مركز تسوق بواجهة حضرية واضحة ومسارات حركة سلسة بين المحلات والفراغات العامة. التصميم يوازن بين الجاذبية التجارية وسهولة التشغيل.</p>$t$, $t$<p>A shopping center with a clear urban facade and smooth paths between shops and public spaces.</p>$t$,
  $t$assets/img/1486406146926-c627a92ad1ab-1400x900.jpg$t$, $t$assets/img/1486406146926-c627a92ad1ab-800x600.jpg$t$, $j$["assets/img/1497366216548-37526070297c-800x600.jpg","assets/img/1600566753086-00f18fb6b3ea-800x600.jpg"]$j$::jsonb,
  true, 80
),
(
  $t$workspace$t$, $t$تصميم مكتب حديث$t$, $t$Modern Office Interior$t$, $t$interior$t$,
  $t$داخلي$t$, $t$Interior$t$,
  $t$Workspace · 2025$t$, $t$Workspace · 2025$t$,
  $j$[["المساحة","450 م²"],["السنة","2025"],["النوع","مكتب"],["محطات","40"]]$j$::jsonb, $j$[["Area","450 m²"],["Year","2025"],["Type","Office"],["Stations","40"]]$j$::jsonb,
  $t$<p>مساحة عمل مرنة بإضاءة طبيعية وتخطيط مفتوح مع مناطق اجتماعات هادئة. الخامات والألوان تدعم التركيز والراحة لفترات العمل الطويلة.</p>$t$, $t$<p>A flexible workspace with natural light, open planning, and quiet meeting zones.</p>$t$,
  $t$assets/img/1497366754035-f200968a6e72-1400x900.jpg$t$, $t$assets/img/1497366754035-f200968a6e72-800x600.jpg$t$, $j$["assets/img/1497366216548-37526070297c-800x600.jpg","assets/img/1600607687939-ce8a6c25118c-800x600.jpg"]$j$::jsonb,
  true, 90
)
on conflict (slug) do nothing;

-- ------------------------------------------------------------------ check
-- Should print 9 published rows and 0 unpublished.
select
  (select count(*) from public.portfolio_projects where published) as published,
  (select count(*) from public.portfolio_projects where not published) as drafts;

