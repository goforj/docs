CREATE TABLE monitors (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    enabled BOOLEAN NOT NULL,
    last_status TEXT NOT NULL,
    owner_id INTEGER
);
CREATE TABLE checks (id INTEGER PRIMARY KEY, monitor_id INTEGER NOT NULL, status TEXT NOT NULL);
CREATE INDEX checks_monitor ON checks(monitor_id);
WITH RECURSIVE ids(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM ids WHERE i<2000)
INSERT INTO monitors SELECT i,'site-'||i,i%2,'up',NULL FROM ids;
INSERT INTO checks SELECT id*2-1,id,'up' FROM monitors;
INSERT INTO checks SELECT id*2,id,'down' FROM monitors;
