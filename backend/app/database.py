from pathlib import Path
from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from app.config import get_settings

settings = get_settings()

connect_args = {}
if settings.database_url.startswith("sqlite"):
    db_file = settings.database_url.replace("sqlite:///", "")
    if db_file and db_file != ":memory:":
        Path(db_file).parent.mkdir(parents=True, exist_ok=True)
    connect_args = {"check_same_thread": False}

engine = create_engine(
    settings.database_url,
    connect_args=connect_args,
    future=True,
)

if settings.database_url.startswith("sqlite"):
    @event.listens_for(engine, "connect")
    def _set_sqlite_pragma(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    from sqlalchemy import inspect, text
    from app import models  # noqa: F401
    Base.metadata.create_all(bind=engine)

    # Safe incremental column upgrades for existing local SQLite dev databases
    if settings.database_url.startswith("sqlite"):
        inspector = inspect(engine)
        alter_statements = []
        if inspector.has_table("creator_profiles"):
            cols = {c["name"] for c in inspector.get_columns("creator_profiles")}
            for col_name, ddl in [
                ("age_range", "TEXT DEFAULT ''"),
                ("qualification", "TEXT DEFAULT ''"),
                ("target_audience", "TEXT DEFAULT ''"),
            ]:
                if col_name not in cols:
                    alter_statements.append(f"ALTER TABLE creator_profiles ADD COLUMN {col_name} {ddl}")
        if inspector.has_table("project_scenes"):
            cols = {c["name"] for c in inspector.get_columns("project_scenes")}
            for col_name, ddl in [
                ("start_sec", "REAL DEFAULT 0.0"),
                ("end_sec", "REAL DEFAULT 5.0"),
            ]:
                if col_name not in cols:
                    alter_statements.append(f"ALTER TABLE project_scenes ADD COLUMN {col_name} {ddl}")
        if alter_statements:
            with engine.begin() as conn:
                for stmt in alter_statements:
                    conn.execute(text(stmt))
