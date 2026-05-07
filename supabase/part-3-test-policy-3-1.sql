-- Part 3.1: Test policy "Authors can view comments on their posts" (including draft posts)
-- Replace the UUID below with YOUR auth user id (same as profiles.id)
-- You can find it in Table Editor -> public.profiles -> column id

-- 0) CONFIG: set your user id here
-- Example: 'bb624496-1776-440d-aa0c-82a8f8f82e99'

-- 1) Create a DRAFT post + a comment on that post (run as admin/postgres)
reset role;

with new_post as (
  insert into public.posts (author_id, title, slug, status)
  values (
    'REPLACE_WITH_YOUR_USER_ID',
    'Draft test post',
    'draft-test-post-001',
    'draft'
  )
  returning id
), new_comment as (
  insert into public.comments (post_id, author_id, content)
  select id, 'REPLACE_WITH_YOUR_USER_ID', 'Comment on draft'
  from new_post
  returning post_id, id
)
select * from new_comment;

-- Copy the returned post_id for the next steps.

-- 2) Test: anonymous must NOT see comments of draft posts
set role anon;
select *
from public.comments
where post_id = '<PASTE_DRAFT_POST_ID_HERE>';
reset role;

-- 3) Test: authenticated as the AUTHOR must see that comment
-- Provide a fake JWT so auth.uid() returns your user id.
select set_config(
  'request.jwt.claims',
  '{"sub":"REPLACE_WITH_YOUR_USER_ID","role":"authenticated"}',
  true
);

set role authenticated;
select *
from public.comments
where post_id = '<PASTE_DRAFT_POST_ID_HERE>';
reset role;

-- 4) Optional cleanup
-- reset role;
-- delete from public.comments where content = 'Comment on draft';
-- delete from public.posts where slug = 'draft-test-post-001';
