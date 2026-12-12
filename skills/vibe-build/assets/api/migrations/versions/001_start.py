"""Initial public catalog, request receipts and transactional delivery."""
from alembic import op

revision = "001"
down_revision = None


def upgrade():
    op.execute("""
        CREATE TABLE catalog (
          id serial PRIMARY KEY, title text NOT NULL,
          price_minor bigint NOT NULL CHECK (price_minor > 0)
        );
        INSERT INTO catalog(title,price_minor) VALUES
          ('Книга',149000),('Постер',75000),('Открытки',39000);
        CREATE TABLE receipts (
          scope text NOT NULL, token uuid NOT NULL, digest text NOT NULL,
          result jsonb, created_at timestamptz NOT NULL DEFAULT now(),
          PRIMARY KEY (scope,token)
        );
        CREATE TABLE orders (
          id uuid PRIMARY KEY, owner_id uuid NOT NULL,
          amount_minor bigint NOT NULL CHECK (amount_minor > 0),
          currency text NOT NULL CHECK (currency = 'RUB'),
          transaction_id uuid UNIQUE,
          paid_at timestamptz
        );
        CREATE TABLE outbox (
          id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
          event_key text UNIQUE NOT NULL, payload jsonb NOT NULL,
          attempts int NOT NULL DEFAULT 0, available_at timestamptz NOT NULL DEFAULT now(),
          lease uuid, sent_at timestamptz
        );
        CREATE INDEX pending ON outbox(available_at,id) WHERE sent_at IS NULL;
    """)


def downgrade():
    raise RuntimeError("Restore a verified backup instead of deleting orders.")
