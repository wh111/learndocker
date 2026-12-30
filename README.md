# Docker 学习项目

与 `anyverse` 平级的练手项目：**前端（React + Vite）+ 后端（Python FastAPI + SQLAlchemy）+ MySQL + Redis + Docker Compose**。

功能：简单的任务清单 CRUD；列表接口走 Redis 缓存 60 秒，写操作后清缓存。

## 项目结构

```
docker-learn/
├── docker-compose.yml          # 主编排：4 个服务 + volume + network
├── docker-compose.dev.yml      # 开发模式：bind mount + 热重载
├── .env.example                # 环境变量模板
├── backend/
│   ├── Dockerfile              # 后端镜像构建
│   ├── requirements.txt
│   └── app/
│       ├── main.py             # FastAPI 路由
│       ├── models.py           # SQLAlchemy 模型
│       ├── database.py         # 数据库连接
│       ├── cache.py            # Redis 缓存
│       └── config.py           # 从环境变量读取配置
└── frontend/
    ├── Dockerfile              # 生产：多阶段 build（Node → nginx）
    ├── Dockerfile.dev          # 开发：Vite dev server
    ├── nginx.conf              # 生产：SPA + /api 反向代理
    ├── package.json
    ├── vite.config.js
    ├── index.html
    └── src/
        ├── main.jsx
        ├── App.jsx
        ├── App.css
        ├── index.css
        └── api.js
```

## 快速开始

```bash
cd /home/wujie/work/docker-learn

# 1. 复制环境变量（可选，默认值已能跑）
cp .env.example .env

# 2. 构建并启动全部服务
docker compose up -d --build

# 3. 打开浏览器
# 前端页面: http://localhost:8080
# 后端 API: http://localhost:8000/api/health
# API 文档: http://localhost:8000/docs
```

停止并删除容器（**MySQL 数据保留在 volume 里**）：

```bash
docker compose down
```

彻底删除包括 MySQL 数据：

```bash
docker compose down -v
```

## 服务说明

| 服务 | 容器名 | 端口 | 说明 |
|------|--------|------|------|
| frontend | docker-learn-frontend | 8080（生产 nginx） | React 构建产物 `dist/` + 代理 `/api` |
| backend | docker-learn-backend | 8000 | FastAPI + SQLAlchemy |
| mysql | docker-learn-mysql | 3307（宿主机） | 任务持久化（**volume**） |
| redis | docker-learn-redis | 6380（宿主机） | 列表缓存 |

容器间通过 **服务名** 通信（Compose 内置 DNS）：

- 后端连 MySQL：`mysql:3306`
- 后端连 Redis：`redis:6379`
- nginx 代理后端：`http://backend:8000`

## 对照 Anyverse 学 Docker

| 概念 | 本项目 | Anyverse |
|------|--------|----------|
| 编排方式 | `docker compose` 多服务 | 主流程单开发容器 `docker_run.sh` |
| 代码挂载 | `docker-compose.dev.yml` bind mount | 仓库根 → `/anyverse` bind mount |
| 数据持久化 | MySQL 用 **named volume** | 编译缓存在 `~/.cache` bind mount |
| 镜像来源 | 本地 `build` + 官方 `mysql/redis` | Harbor 拉预构建镜像 |
| 网络 | bridge + 服务名 | `--network host` |
| 进容器调试 | `docker exec` | `docker_into.sh` |

## 常用命令（建议逐个试）

```bash
# 查看运行中的容器
docker compose ps

# 查看日志
docker compose logs -f backend
docker compose logs -f mysql

# 进入后端容器
docker exec -it docker-learn-backend bash

# 进入 MySQL（宿主机端口 3307）
docker exec -it docker-learn-mysql mysql -uappuser -papppass appdb

# Redis CLI
docker exec -it docker-learn-redis redis-cli

# 只重建并重启 backend
docker compose up -d --build backend

# 开发模式（Vite HMR + uvicorn --reload）
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --build
# 开发前端: http://localhost:5173
```

## API 接口

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/health` | 健康检查（MySQL + Redis） |
| GET | `/api/tasks` | 任务列表（Redis 缓存） |
| POST | `/api/tasks` | 创建任务 `{"title":"..."}` |
| PATCH | `/api/tasks/{id}` | 切换完成状态 |
| DELETE | `/api/tasks/{id}` | 删除任务 |

验证缓存：连续两次 GET `/api/tasks`，第二次若很快返回且 Redis 有 key `tasks:all` 即命中缓存。

```bash
docker exec docker-learn-redis redis-cli GET tasks:all
```

## 学习路线建议

1. **先跑起来**：`docker compose up --build`，浏览器添加几条任务。
2. **看 volume**：`docker volume inspect docker-learn_mysql_data`，理解 MySQL 数据存在哪。
3. **对比 bind mount**：用 dev compose 改 `frontend/src/App.jsx`，保存后浏览器自动热更新。
4. **删容器不删数据**：`docker compose down` 再 `up`，任务是否还在。
5. **删 volume**：`docker compose down -v` 再 `up`，数据是否清空。
6. **读 Dockerfile**：对比 `backend/Dockerfile` 与 `frontend/Dockerfile`（多阶段 Node build + nginx）。
7. **读 nginx.conf**：理解为何浏览器只访问 8080 却能调 API。
8. **改环境变量**：编辑 `.env` 改端口，重启 compose。

## 本地不用 Docker 跑后端（可选）

需要本机已装 MySQL、Redis，并改 `config.py` 里的 host 为 `localhost`。

```bash
cd backend
pip install -r requirements.txt
export MYSQL_HOST=localhost REDIS_HOST=localhost
uvicorn app.main:app --reload
```

前端需在本机 `cd frontend && npm install && npm run dev`，Vite 会把 `/api` 代理到 `http://localhost:8000`（见 `vite.config.js`）。

## 故障排查

- **backend 启动失败**：`docker compose logs backend`，常见是 MySQL 未 ready；compose 已配 `depends_on` + healthcheck。
- **8080 打不开**：`docker compose ps` 看 frontend 是否 Up。
- **API 502**：backend 未启动或 nginx 代理目标错误，检查 `frontend/nginx.conf` 里 `backend:8000`。
