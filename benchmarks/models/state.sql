SELECT printf('%d/%d/%d/%d/%d',count(*),sum(id),sum(last_status='down'),
    sum(CASE WHEN last_status='down' THEN id ELSE 0 END),
    sum(name='new-'||(id-2000) AND enabled AND last_status='up' AND owner_id IS NULL)),
    sqlite_source_id() FROM monitors;
