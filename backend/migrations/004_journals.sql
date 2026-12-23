CREATE TABLE journals (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  project_id integer NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
  slug text NOT NULL,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  body text NOT NULL,
  image_id integer REFERENCES images (id) ON DELETE RESTRICT,
  published boolean NOT NULL DEFAULT false,
  published_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, slug)
);

CREATE TABLE journal_images (
  journal_id integer NOT NULL REFERENCES journals (id) ON DELETE CASCADE,
  image_id integer NOT NULL REFERENCES images (id) ON DELETE RESTRICT,
  PRIMARY KEY (journal_id, image_id)
);
