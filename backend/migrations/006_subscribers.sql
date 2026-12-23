CREATE TABLE subscription_requests (
  token_hash text PRIMARY KEY,
  email text NOT NULL,
  name text,
  wants_articles boolean NOT NULL,
  project_ids integer[] NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE subscribers (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email text NOT NULL UNIQUE,
  name text,
  wants_articles boolean NOT NULL DEFAULT true,
  unsubscribe_token text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE follows (
  subscriber_id integer NOT NULL REFERENCES subscribers (id) ON DELETE CASCADE,
  project_id integer NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
  PRIMARY KEY (subscriber_id, project_id)
);
