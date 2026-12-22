PRAGMA journal_mode=WAL;
BEGIN IMMEDIATE;
CREATE TABLE IF NOT EXISTS configuration(id INTEGER PRIMARY KEY CHECK(id=1),mode TEXT, settings TEXT, version INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS jobs(
 id TEXT PRIMARY KEY, created INTEGER, due INTEGER, market TEXT, contact TEXT, customer TEXT,
 snapshot TEXT, fingerprint TEXT, state TEXT, tries INTEGER DEFAULT 0, errors INTEGER DEFAULT 0,
 claim TEXT, lease INTEGER, attempt TEXT, reason TEXT DEFAULT '');
CREATE INDEX IF NOT EXISTS ready ON jobs(state,due);
CREATE INDEX IF NOT EXISTS nearby ON jobs(contact,created);
CREATE TABLE IF NOT EXISTS attempts(
 id TEXT PRIMARY KEY, orders TEXT, contact TEXT, started INTEGER, state TEXT, conversation TEXT UNIQUE,
 carrier TEXT, seconds INTEGER, reserved INTEGER, provider TEXT, day TEXT, agent TEXT);
CREATE UNIQUE INDEX IF NOT EXISTS active ON attempts(contact) WHERE state IN ('sending','active','unknown');
CREATE TABLE IF NOT EXISTS provider_events(event TEXT PRIMARY KEY, received INTEGER);
CREATE TABLE IF NOT EXISTS outcomes(attempt TEXT PRIMARY KEY, orders TEXT, result TEXT, confidence REAL, reason TEXT, action TEXT, finished INTEGER);
CREATE TABLE IF NOT EXISTS human_review(job TEXT PRIMARY KEY REFERENCES jobs(id) ON DELETE CASCADE, opened INTEGER, closed INTEGER, verdict TEXT, delivery TEXT);
CREATE TABLE IF NOT EXISTS opt_outs(contact TEXT PRIMARY KEY, recorded INTEGER);
CREATE TABLE IF NOT EXISTS cost_events(attempt TEXT PRIMARY KEY, actual_micros INTEGER, recorded INTEGER);
CREATE TABLE IF NOT EXISTS audit(at INTEGER, actor TEXT, action TEXT, target TEXT);
CREATE TABLE IF NOT EXISTS clearance(job TEXT PRIMARY KEY REFERENCES jobs(id) ON DELETE CASCADE, revision TEXT, eta TEXT, expires INTEGER);
PRAGMA user_version=1;
COMMIT;
