"""
【第 5 层】main.py — HTTP 入口（FastAPI 应用）

干什么？
    1. 定义 REST API 路由（/api/health、/api/tasks…）
    2. 校验请求、组装响应（Pydantic）
    3. 编排 database + models + cache 完成业务
    4. 应用启动时建表（lifespan + create_all）

为什么要单独成「入口层」？
    1. 这一层只关心 HTTP：路径、方法、状态码、JSON 格式
    2. 下面各层可复用：同样 Task 模型以后可以加 CLI、定时任务而不改 models
    3. uvicorn 启动命令 app.main:app 指向这里的 app 对象

依赖关系（汇总）：
    config.py    → 间接通过 database / cache 使用 settings
    database.py  → engine, Base, get_db
    models.py    → Task
    cache.py     → get_cached_tasks, set_cached_tasks, invalidate_tasks_cache

一次 GET /api/tasks 的调用链：
    main.list_tasks
      → cache.get_cached_tasks()     命中则直接返回
      → db.scalars(select(Task)...)  未命中查 MySQL
      → task_to_dict                 ORM 转 dict
      → cache.set_cached_tasks()     回填 Redis
      → 返回 JSON 给浏览器

学习顺序：最后读这个文件，把前面几层串起来。
"""

from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.cache import get_cached_tasks, invalidate_tasks_cache, set_cached_tasks
from app.database import Base, engine, get_db
from app.models import Task

# Depends(get_db)：FastAPI 每个请求自动注入一个 Session，见 database.py
DbSession = Annotated[Session, Depends(get_db)]


# ---------------------------------------------------------------------------
# Pydantic 模型 = API 层的「对外合同」，与 ORM Task 故意分开
# 原因：API 不必暴露表的所有字段；以后表加内部字段也不影响对外 JSON
# ---------------------------------------------------------------------------


class TaskCreate(BaseModel):
    """POST  body：客户端只需传 title。"""

    title: str = Field(min_length=1, max_length=200)


class TaskRead(BaseModel):
    """响应 JSON 形状；response_model 会用于 /docs 文档生成。"""

    id: int
    title: str
    done: bool
    created_at: str


def task_to_dict(task: Task) -> dict:
    """
    ORM → dict，供 JSON 响应和 Redis 缓存共用。
    放在 main 是因为转换规则属于「对外展示」，不是表结构本身。
    """
    return {
        "id": task.id,
        "title": task.title,
        "done": task.done,
        "created_at": task.created_at.isoformat(),
    }


# ---------------------------------------------------------------------------
# 应用生命周期：启动时建表（依赖 models 已注册到 Base.metadata）
# ---------------------------------------------------------------------------


@asynccontextmanager
async def lifespan(_: FastAPI):
    # 根据 models.py 中的 Task 等模型，在 MySQL 创建缺失的表
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title="Docker Learn API", lifespan=lifespan)

# 开发模式 Vite(5173) 直连 backend(8000) 时需要；生产走 nginx 同域可收紧
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# 路由：只做「编排」，具体连 MySQL/Redis 的逻辑在 database/models/cache
# ---------------------------------------------------------------------------


@app.get("/api/health")
def health(db: DbSession):
    """探活：证明 backend 能连上 MySQL 和 Redis（compose healthcheck 之外的应用层检查）。"""
    db.execute(select(1))
    from app.cache import redis_client

    redis_client.ping()
    return {"status": "ok", "mysql": "up", "redis": "up"}


@app.get("/api/tasks", response_model=list[TaskRead])
def list_tasks(db: DbSession):
    """
    列表接口 — Cache-Aside 读路径：
      cache.py → models/database.py → cache.py → 返回
    """
    cached = get_cached_tasks()
    if cached is not None:
        return cached

    tasks = db.scalars(select(Task).order_by(Task.id.desc())).all()
    data = [task_to_dict(t) for t in tasks]
    set_cached_tasks(data)
    return data


@app.post("/api/tasks", response_model=TaskRead, status_code=201)
def create_task(payload: TaskCreate, db: DbSession):
    """
    创建 — 写路径：只写 MySQL，再 invalidate Redis。
    不更新缓存里的 list，而是删掉，让下次 GET 重建。
    """
    task = Task(title=payload.title.strip())
    db.add(task)
    db.commit()
    db.refresh(task)
    invalidate_tasks_cache()
    return task_to_dict(task)


@app.patch("/api/tasks/{task_id}", response_model=TaskRead)
def toggle_task(task_id: int, db: DbSession):
    """部分更新 done 字段；404 表示 id 不存在。"""
    task = db.get(Task, task_id)
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found")
    task.done = not task.done
    db.commit()
    db.refresh(task)
    invalidate_tasks_cache()
    return task_to_dict(task)


@app.delete("/api/tasks/{task_id}", status_code=204)
def delete_task(task_id: int, db: DbSession):
    """删除成功返回 204，无 response body。"""
    task = db.get(Task, task_id)
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found")
    db.delete(task)
    db.commit()
    invalidate_tasks_cache()
