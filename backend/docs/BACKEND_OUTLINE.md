# docker-learn 后端知识大纲

本文档对应 `backend/` 目录，按建议学习顺序排列。

---

## 1. 整体架构

```
浏览器 / React
    │  HTTP /api/*
    ▼
FastAPI (uvicorn)          ← main.py
    ├── Pydantic 校验
    ├── 依赖注入 get_db
    │
    ├── MySQL ← SQLAlchemy ORM ← models.py / database.py
    └── Redis ← cache.py（列表缓存）
```

**对应文件**：`app/main.py`、`docker-compose.yml` 中 `backend` 服务

---

## 2. Web 层：FastAPI + Uvicorn

| 知识点 | 说明 | 代码位置 |
|--------|------|----------|
| ASGI / HTTP | 异步 Web 标准，Uvicorn 为 ASGI 服务器 | `Dockerfile` CMD |
| 路由装饰器 | `@app.get/post/patch/delete` | `main.py` |
| 路径参数 | `{task_id}` | `toggle_task`, `delete_task` |
| 请求体 | `TaskCreate` JSON → Pydantic 自动校验 | `create_task` |
| 响应模型 | `response_model=TaskRead` | 各路由 |
| HTTP 状态码 | 200 / 201 / 204 / 404 | `status_code=`, `HTTPException` |
| 自动文档 | 访问 `/docs` Swagger UI | FastAPI 内置 |
| CORS | 跨域中间件 | `CORSMiddleware` |
| 生命周期 | 启动时建表 `lifespan` | `create_all` |

---

## 3. 数据校验：Pydantic

| 知识点 | 说明 | 代码位置 |
|--------|------|----------|
| BaseModel | 定义 API 输入/输出结构 | `TaskCreate`, `TaskRead` |
| Field 约束 | `min_length`, `max_length` | `TaskCreate.title` |
| 与 ORM 分离 | `Task`（数据库）≠ `TaskRead`（API） | `models.py` vs `main.py` |

---

## 4. 数据库：SQLAlchemy + MySQL

| 知识点 | 说明 | 代码位置 |
|--------|------|----------|
| 连接 URL | `mysql+pymysql://user:pass@host:port/db` | `config.py` |
| Engine | 连接池 | `database.py` |
| Session | 请求级工作单元 | `SessionLocal`, `get_db` |
| DeclarativeBase | ORM 基类 | `database.Base` |
| 模型映射 | 类 ↔ 表 ↔ 列 | `models.Task` |
| Mapped / mapped_column | SQLAlchemy 2.0 类型注解 | `models.py` |
| CRUD | add / commit / refresh / delete | `main.py` |
| 查询 | `select(Task).order_by(...)` | `list_tasks` |
| 建表 | `Base.metadata.create_all` | `lifespan` |

**扩展（本项目未用）**：Alembic 数据库迁移、异步 SQLAlchemy、关系型多表

---

## 5. 缓存：Redis

| 知识点 | 说明 | 代码位置 |
|--------|------|----------|
| Cache-Aside | 读缓存 → miss 读 DB → 写缓存 | `list_tasks` |
| 缓存失效 | 写操作后 `delete` key | `invalidate_tasks_cache` |
| TTL | `setex` 60 秒过期 | `cache.py` |
| JSON 序列化 | 列表存 Redis 字符串 | `json.dumps/loads` |

**扩展**：缓存穿透/雪崩、Redis 集群、Session 存 Redis

---

## 6. 配置与部署

| 知识点 | 说明 | 代码位置 |
|--------|------|----------|
| 环境变量 | 12-Factor，compose 注入 | `config.py`, `docker-compose.yml` |
| 服务发现 | 容器内用服务名 `mysql`/`redis` | `MYSQL_HOST=mysql` |
| Docker 镜像 | Dockerfile 构建 | `backend/Dockerfile` |
| 依赖文件 | requirements.txt  pin 版本 | `requirements.txt` |
| 热重载 | dev compose 覆盖 command | `docker-compose.dev.yml` |

---

## 7. API 一览

| 方法 | 路径 | 作用 |
|------|------|------|
| GET | `/api/health` | MySQL + Redis 健康检查 |
| GET | `/api/tasks` | 列表（带 Redis 缓存） |
| POST | `/api/tasks` | 创建 `{"title":"..."}` |
| PATCH | `/api/tasks/{id}` | 切换 done |
| DELETE | `/api/tasks/{id}` | 删除 |

---

## 8. 建议学习路径

1. 读 `config.py` → 理解环境变量与连接串  
2. 读 `database.py` + `models.py` → ORM 与表结构  
3. 读 `main.py` 一个路由一个路由跟  
4. 读 `cache.py` → 理解为何写后要 invalidate  
5. 浏览器打开 http://localhost:8000/docs 试调 API  
6. `docker exec -it docker-learn-mysql mysql ...` 看 `tasks` 表  
7. `docker exec docker-learn-redis redis-cli GET tasks:all` 看缓存  

---

## 9. 与 Docker 的交叉点

- compose `environment` → `config.py` 的 `os.getenv`
- `depends_on: service_healthy` → MySQL ready 后再启 backend
- `ports: 8000:8000` → 宿主机访问 API
- dev volume `./backend/app:/app/app` → 改代码 + `--reload`
