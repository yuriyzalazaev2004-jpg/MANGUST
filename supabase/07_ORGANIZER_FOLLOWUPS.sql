-- Status is explicit and shared by organizers. No existing conversations are changed.
alter table public.organizer_messages add column answered_at timestamptz;
revoke update on public.organizer_messages from public, anon, authenticated;
grant update (answered_at) on public.organizer_messages to authenticated;
create policy organizer_messages_admin_answer_status on public.organizer_messages
  for update to authenticated using ((select public.invite_is_admin()))
  with check ((select public.invite_is_admin()));

create function public.stamp_organizer_message_answer()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.answered_at is not null then
    new.answered_at := coalesce(old.answered_at, now());
  end if;
  return new;
end;
$$;
revoke all on function public.stamp_organizer_message_answer() from public, anon, authenticated;
create trigger stamp_organizer_message_answer before update of answered_at on public.organizer_messages
  for each row execute function public.stamp_organizer_message_answer();
