"""
【第 2 层】database.py — 数据库连接与会话

干什么？
    1. 用 config.settings.database_url 创建 SQLAlchemy Engine（连接池）
    2. 提供 SessionLocal 工厂，每次请求创建一个 Session
    3. 定义 ORM 基类 Base（models.py 里的表模型都继承它）
    4. 提供 get_db() 给 FastAPI 做依赖注入

为什么要单独一个文件？
    1. 连接池、Session 生命周期是「基础设施」，不应写在 main.py 路由里
    2. models.py 只描述「表长什么样」，不负责「怎么连 MySQL」
    3. 以后换 PostgreSQL 或加读写分离，主要改这一文件

依赖关系：
    import config.settings
    被 models.py import Base
    被 main.py import engine, get_db, Base

下一层：models.py 在 Base 上定义 Task 表。
"""

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.config import settings

# Engine = 到 MySQL 的连接池（进程启动时创建一次，多请求复用连接）
engine = create_engine(
    settings.database_url,
    pool_pre_ping=True,   # 从池里取连接前先探测是否存活
    pool_recycle=3600,    # 定期回收连接，避免 MySQL wait_timeout 断连
)

# SessionLocal = 会话工厂；每个 HTTP 请求应使用独立的 Session
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


class Base(DeclarativeBase):
    """
    声明式 ORM 基类。
    models.Task 继承 Base 后，表结构会登记到 Base.metadata，
    main.py 启动时用 Base.metadata.create_all(engine) 自动建表。
    """


def get_db():
    """
    FastAPI 依赖注入：每个请求分配一个 Session，请求结束必须 close。

    为什么用 yield？
        FastAPI 会在请求结束后执行 yield 之后的 finally，保证连接归还连接池。

    main.py 用法：
        DbSession = Annotated[Session, Depends(get_db)]
        def list_tasks(db: DbSession): ...
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
