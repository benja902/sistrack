from collections.abc import Generator
from functools import lru_cache

from fastapi import HTTPException, status
from sqlalchemy import Engine, create_engine, event
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import NullPool

from app.core.config import get_settings


class CampoNotConfiguredError(RuntimeError):
    pass


@lru_cache(maxsize=1)
def get_campo_engine() -> Engine | None:
    """Engine for the field system's admin_read views, or None when it is not configured.

    Every transaction is opened read-only as a second line of defence: the PostgreSQL role is
    already limited to SELECT on the views, and `SET TRANSACTION` also works behind the
    Supabase transaction pooler (which rejects startup options).
    """
    settings = get_settings()
    if not settings.campo_database_url:
        return None

    if settings.database_pool_mode == "transaction":
        engine = create_engine(
            settings.campo_database_url,
            poolclass=NullPool,
            connect_args={"prepare_threshold": None},
        )
    else:
        engine = create_engine(settings.campo_database_url, pool_pre_ping=True)

    @event.listens_for(engine, "begin")
    def _read_only(connection) -> None:  # noqa: ANN001
        connection.exec_driver_sql("SET TRANSACTION READ ONLY")

    return engine


@lru_cache(maxsize=1)
def get_campo_session_factory() -> sessionmaker[Session] | None:
    engine = get_campo_engine()
    if engine is None:
        return None
    return sessionmaker(bind=engine, autocommit=False, autoflush=False)


def get_campo_session() -> Generator[Session, None, None]:
    factory = get_campo_session_factory()
    if factory is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="La conexión con el sistema de campo no está configurada.",
        )
    with factory() as session:
        yield session


def get_campo_session_if_enabled() -> Generator[Session | None, None, None]:
    """Yield a field-system session only when DATA_SOURCE=campo; otherwise None."""
    if not uses_campo_data():
        yield None
        return
    yield from get_campo_session()


def uses_campo_data() -> bool:
    return get_settings().data_source == "campo"


def reject_writes_with_campo() -> None:
    """Dependency for local write routes: with field data the screens are read-only (D-28, D-29)."""
    if uses_campo_data():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Con datos de campo esta información es de consulta: se registra en campo.",
        )


def dispose_campo() -> None:
    engine = get_campo_engine()
    if engine is not None:
        engine.dispose()
    get_campo_session_factory.cache_clear()
    get_campo_engine.cache_clear()
