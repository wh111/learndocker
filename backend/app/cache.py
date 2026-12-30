"""
【第 4 层】cache.py — Redis 缓存（可选加速层）

干什么？
    把 GET /api/tasks 的结果临时存进 Redis，减少重复查 MySQL。
    提供三个函数：读缓存、写缓存、删缓存。

为什么要单独一个文件？
    1. 缓存是「横切能力」，不应和 SQL 查询、HTTP 路由搅在一起
    2. 以后换 Memcached 或改 key 规则，只改本文件
    3. main.py 只调用 get/set/invalidate，不关心 Redis 命令细节

依赖关系：
    import config.settings（读 redis_host、cache_ttl）
    不 import models / database（缓存里存的是 JSON dict，不是 ORM 对象）
    被 main.py 在 list_tasks / 写操作后调用

缓存策略（Cache-Aside，旁路缓存）：
    读：先 Redis → miss 再 MySQL → 回填 Redis
    写：只写 MySQL → 删除 Redis（不直接改缓存，避免与 DB 不一致）

与 models 的关系：
    MySQL 是「真相来源」；Redis 只是副本，丢了可以重建。

下一层：main.py 编排「先 cache 还是先 db」。
"""

import json
from typing import Any

import redis

from app.config import settings

# 进程启动时建立 Redis 连接（与 database.engine 类似，属于基础设施）
redis_client = redis.Redis(
    host=settings.redis_host,
    port=settings.redis_port,
    decode_responses=True,  # GET 得到 str，可直接 json.loads
)

# 全量任务列表只用这一个 key；复杂项目会按 user_id、page 等拆分 key
TASKS_CACHE_KEY = "tasks:all"


def get_cached_tasks() -> list[dict[str, Any]] | None:
    """
    读缓存。
    返回 None = 未命中（key 不存在或 TTL 过期），main.py 应去查 MySQL。
    """
    raw = redis_client.get(TASKS_CACHE_KEY)
    if raw is None:
        return None
    return json.loads(raw)


def set_cached_tasks(tasks: list[dict[str, Any]]) -> None:
    """
    写缓存：整份任务列表 JSON + 过期时间。
    数据来自 MySQL 查询结果经 task_to_dict 转换后的 list[dict]。
    """
    redis_client.setex(
        TASKS_CACHE_KEY,
        settings.cache_ttl_seconds,
        json.dumps(tasks, default=str),
    )


def invalidate_tasks_cache() -> None:
    """
    写操作（POST/PATCH/DELETE）成功后必须调用。
    删除旧列表，迫使下次 GET 从 MySQL 重新加载，避免返回过时数据。
    """
    redis_client.delete(TASKS_CACHE_KEY)
