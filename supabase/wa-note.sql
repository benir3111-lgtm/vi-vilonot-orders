-- וואטסאפ דרך הטלפון: MacroDroid שולח לכאן כל התראה של וואטסאפ עסקי, כטקסט פשוט:
--   שורה 1: הקוד הסודי (waToken בהגדרות העסק), רווח, ואז + להודעה חדשה או - להתראה שנסגרה
--   שורה 2: שם השולח · משורה 3: ההודעה
-- נשמרת רק ההודעה האחרונה מכל איש קשר, עד 140 תווים, ל-14 יום. קבוצות והודעות פרטיות לא נשמרות. שום מידע לא מוחזר.
-- רק הודעות שקשורות לווילונות: מילה מהתחום, לקוח או ספק שרשום באפליקציה, או מספר לא שמור ששואל על הזמנה. כל השאר לא נשמר.
create or replace function public.wa_related(w uuid, ttl text, msg text) returns boolean language sql stable set search_path = public as $$
  with t as (select trim(regexp_replace(regexp_replace(ttl, '["''״׳]', '', 'g'), '[^א-תa-zA-Z0-9]+', ' ', 'g')) as s, regexp_replace(ttl, '[^0-9]', '', 'g') as d, ttl !~ '[א-תa-zA-Z]' as unsaved),
  p as (select trim(regexp_replace(regexp_replace(regexp_replace(coalesce(data->>'name', ''), '\([^)]*\)|משפחת', ' ', 'g'), '["''״׳]', '', 'g'), '[^א-תa-zA-Z0-9]+', ' ', 'g')) as n, right(regexp_replace(coalesce(data->>'phone', ''), '[^0-9]', '', 'g'), 9) as ph
    from public.records where workspace_id = w and table_name in ('customers', 'suppliers', 'visits', 'install_jobs'))
  select ttl || ' ' || msg ~* 'ויל(ון|ונ)|קרפ|זברה|גלילה|רומאי|וניציאני|ונציאני|מסיל(ה|ות|ת)|קפלים|האפלה|הצללה|בלק ?אאוט|פשתן|בדים|תפיר|מתפר|מתקינ|התקנ|להתקין|הצעת מחיר|מדיד(ה|ות)|למדוד|curtain|blinds'
    or exists (select 1 from t where unsaved and msg ~ 'מחיר|עולה|עלות|הצעה|הזמנ|פרטים|חלון|חלונ|סלון|לתאם|ביקור|מתי (אתם|אתה|תגיע|מגיע)|תשלום|שילמ|העברתי|קבלה|חשבונית|לא נענ')
    or exists (select 1 from t, p where length(p.ph) = 9 and right(t.d, 9) = p.ph)
    or exists (select 1 from t, p where p.n <> '' and (t.s = p.n
      or (p.n like '% %' and string_to_array(p.n, ' ') <@ string_to_array(t.s, ' '))
      or (p.n !~ ' ' and length(p.n) > 2 and p.n not in ('כהן', 'לוי', 'אלי', 'משה', 'רחלי') and t.s like '% ' || p.n)));
$$;
revoke all on function public.wa_related(uuid, text, text) from public, anon, authenticated;

create or replace function public.wa_note(text)
returns boolean language plpgsql volatile security definer set search_path = public as $$
declare b text := replace(coalesce($1, ''), chr(13), ''); tok text; op text; ttl text; msg text; w uuid; rid uuid; old jsonb;
begin
  if length(b) > 20000 then return false; end if;
  tok := split_part(split_part(b, chr(10), 1), ' ', 1); op := split_part(split_part(b, chr(10), 1), ' ', 2);
  if length(tok) < 32 or op not in ('+', '-') then return false; end if;
  select id into w from public.workspaces where settings ->> 'waToken' = tok limit 1;
  if w is null then return false; end if;
  insert into public.records (id, workspace_id, table_name, data) values (md5('agent-wa-state-' || w)::uuid, w, 'agent_wa_state', jsonb_build_object('at', now()))
    on conflict (id) do update set data = excluded.data, updated_at = now();
  delete from public.records where workspace_id = w and table_name = 'agent_wa' and updated_at < now() - interval '14 days';

  ttl := translate(split_part(b, chr(10), 2), U&'\200E\200F\202A\202B\202C\202D\202E\2066\2067\2068\2069', '');
  ttl := left(trim(regexp_replace(ttl, '\s*\(\d+ [^)]*\)', '', 'g')), 80);
  msg := array_to_string((string_to_array(b, chr(10)))[3:], ' ');
  msg := left(trim(regexp_replace(translate(msg, U&'\200E\200F\202A\202B\202C\202D\202E\2066\2067\2068\2069', ''), '\s+', ' ', 'g')), 140);
  -- הפעלת ניסיון, הודעות של וואטסאפ עצמה, וקבוצות ("קבוצה: שולח")
  if ttl = '' or ttl like '%{%' or ttl ~* '^(whatsapp|wa business|וואטסאפ|ווטסאפ)' or ttl ~ ':\s' or ttl like '% @ %' then return true; end if;
  rid := md5('agent-wa-' || w || lower(ttl))::uuid;
  if op = '-' then delete from public.records where id = rid and workspace_id = w and table_name = 'agent_wa'; return true; end if;
  if msg = '' or msg ~* '^(\d+ (new )?messages|\d+ הודעות|checking for|incoming|ongoing|ringing|calling|שיחה (קולית |וידאו |וידיאו )?(נכנסת|פעילה)|מתקשר|מצלצל|בודק)' then return true; end if;
  select data into old from public.records where id = rid;
  if old is null and not public.wa_related(w, ttl, array_to_string((string_to_array(b, chr(10)))[3:], ' ')) then return true; end if;
  -- אנדרואיד מציג שוב את אותה התראה. זו לא הודעה חדשה
  if old ->> 'text' = msg and (old ->> 'at')::timestamptz > now() - interval '12 hours' then return true; end if;
  if old is null and (select count(*) from public.records where workspace_id = w and table_name = 'agent_wa') >= 300 then return false; end if;
  insert into public.records (id, workspace_id, table_name, data) values (rid, w, 'agent_wa', jsonb_build_object('name', ttl, 'text', msg, 'at', now()))
    on conflict (id) do update set data = excluded.data, updated_at = now();
  return true;
end;
$$;
revoke all on function public.wa_note(text) from public;
grant execute on function public.wa_note(text) to anon, authenticated;
