CREATE TABLE IF NOT EXISTS meetings_v2 (
  id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  event_date TEXT NOT NULL,
  event_time TEXT NOT NULL,
  place TEXT NOT NULL,
  memo TEXT DEFAULT '' NOT NULL,
  with_kids INTEGER DEFAULT 0 NOT NULL,
  proposer_id TEXT NOT NULL,
  latitude REAL,
  longitude REAL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS meetings_v2_date_idx ON meetings_v2 (event_date, event_time);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS attendance_v2 (
  meeting_id INTEGER NOT NULL,
  profile_id TEXT NOT NULL,
  response TEXT DEFAULT 'pending' NOT NULL,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL,
  PRIMARY KEY (meeting_id, profile_id),
  FOREIGN KEY (meeting_id) REFERENCES meetings_v2(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS photos_v2 (
  id TEXT PRIMARY KEY NOT NULL,
  meeting_id INTEGER NOT NULL,
  uploader_id TEXT NOT NULL,
  object_key TEXT NOT NULL,
  filename TEXT NOT NULL,
  content_type TEXT NOT NULL,
  captured_at TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL,
  FOREIGN KEY (meeting_id) REFERENCES meetings_v2(id) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS photos_v2_meeting_idx ON photos_v2 (meeting_id, captured_at);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS notification_settings_v2 (
  profile_id TEXT PRIMARY KEY NOT NULL,
  new_meeting INTEGER DEFAULT 1 NOT NULL,
  changed_meeting INTEGER DEFAULT 1 NOT NULL,
  response_reminder INTEGER DEFAULT 1 NOT NULL,
  day_before INTEGER DEFAULT 1 NOT NULL,
  hour_before INTEGER DEFAULT 1 NOT NULL,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS location_shares_v2 (
  meeting_id INTEGER NOT NULL,
  profile_id TEXT NOT NULL,
  latitude REAL NOT NULL,
  longitude REAL NOT NULL,
  expires_at TEXT NOT NULL,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL,
  PRIMARY KEY (meeting_id, profile_id),
  FOREIGN KEY (meeting_id) REFERENCES meetings_v2(id) ON DELETE CASCADE
);
