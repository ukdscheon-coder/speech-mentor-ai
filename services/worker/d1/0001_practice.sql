CREATE TABLE practice_attempts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  scene_title TEXT NOT NULL,
  wpm INTEGER NOT NULL,
  energy TEXT NOT NULL,
  feedback TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX practice_attempts_owner_date ON practice_attempts(user_id, created_at DESC);

CREATE TABLE speech_profiles (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  purpose TEXT NOT NULL,
  language TEXT NOT NULL,
  goals TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX speech_profiles_owner_date ON speech_profiles(user_id, updated_at DESC);
