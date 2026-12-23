CREATE TABLE articles (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  description text NOT NULL,
  body text NOT NULL,
  image_id integer REFERENCES images (id) ON DELETE RESTRICT,
  published boolean NOT NULL DEFAULT false,
  published_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE article_images (
  article_id integer NOT NULL REFERENCES articles (id) ON DELETE CASCADE,
  image_id integer NOT NULL REFERENCES images (id) ON DELETE RESTRICT,
  PRIMARY KEY (article_id, image_id)
);
