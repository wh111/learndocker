"""
【第 3 层】models.py — 数据表结构（ORM 模型）

干什么？
    用 Python 类描述 MySQL 里「tasks 表」有哪些列、什么类型。
    业务代码通过 Session 操作 Task 对象，SQLAlchemy 自动生成 SQL。

为什么要单独一个文件？
    1. 「表结构」和「HTTP 接口」是两件事：API 用 Pydantic（main.py），存库用 ORM（这里）
    2. 表多了以后（User、Comment…）集中管理，main.py 保持简洁
    3. 迁移工具 Alembic 通常也是围绕 models 工作

依赖关系：
    只 import database.Base（不 import main、cache）
    被 main.py import Task

注意：
    models.py 不写路由、不连 Redis、不读环境变量。
    它只回答：数据库里一张表长什么样。

下一层：cache.py 与 models 平行；main.py 同时使用 Task 和 cache 函数。
"""

from datetime import datetime

from sqlalchemy import Boolean, DateTime, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Task(Base):
    """
    任务表 ORM 模型 ↔ MySQL 表 tasks

    一次 CRUD 在 main.py 中的典型流程：
        task = Task(title="...")  # 构造 ORM 对象
        db.add(task)              # 放入 Session
        db.commit()               # 写入 MySQL
        db.refresh(task)          # 读回 id、created_at 等数据库生成的字段
    """

    __tablename__ = "tasks"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    done: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),  # INSERT 时由 MySQL 填当前时间
        nullable=False,
    )
