GRANT SELECT, INSERT (id, email, pen_name, pen_name_key, password_hash)
    ON TABLE public.accounts TO writesphere_api;
GRANT SELECT, INSERT, UPDATE ON TABLE public.works TO writesphere_api;
GRANT SELECT ON TABLE public.published_works TO writesphere_api;
GRANT SELECT, INSERT (account_id, work_id), DELETE ON TABLE public.bookmarks TO writesphere_api;
GRANT SELECT, INSERT (id, work_id, reporter_id, reason, created_at), UPDATE (decision, resolved_at, moderator_id)
    ON TABLE public.reports TO writesphere_api;
GRANT SELECT, INSERT, UPDATE (name, display_name) ON TABLE public.user_entities TO writesphere_api;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_credentials TO writesphere_api;
GRANT SELECT, INSERT (id, owner_id, name), UPDATE (name, shared), DELETE
    ON TABLE public.reading_collections TO writesphere_api;
GRANT SELECT, INSERT (collection_id, work_id), DELETE ON TABLE public.collection_items TO writesphere_api;
GRANT SELECT, INSERT (reader_id, author_id), DELETE ON TABLE public.author_follows TO writesphere_api;
GRANT SELECT, INSERT (recipient_id, work_id), UPDATE (read_at)
    ON TABLE public.publication_notifications TO writesphere_api;
GRANT SELECT, INSERT (work_id, author_id, body), UPDATE (removed_at, hidden_at)
    ON TABLE public.work_comments TO writesphere_api;
GRANT INSERT (comment_id) ON TABLE public.reports TO writesphere_api;
GRANT SELECT, INSERT (account_id, work_id, kind), DELETE ON TABLE public.work_reactions TO writesphere_api;
