CREATE TABLE page_views (
  day date NOT NULL,
  path text NOT NULL,
  bot text NOT NULL DEFAULT '',
  views integer NOT NULL DEFAULT 0,
  PRIMARY KEY (day, path, bot)
);

CREATE TABLE daily_visitors (
  day date NOT NULL,
  visitor_hash text NOT NULL,
  PRIMARY KEY (day, visitor_hash)
);
