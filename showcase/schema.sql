CREATE TABLE IF NOT EXISTS frames (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  maker TEXT NOT NULL DEFAULT '',
  recipe TEXT NOT NULL,
  state INTEGER NOT NULL DEFAULT 0, -- 0 waiting, 1 shown
  day TEXT NOT NULL,
  who TEXT NOT NULL DEFAULT ''      -- hashed sender, blanked the next day
);
CREATE INDEX IF NOT EXISTS shown ON frames (state, id);
CREATE INDEX IF NOT EXISTS by_day ON frames (day);
