"""
【第 1 层】config.py — 配置（Settings）

干什么？
    从环境变量读取 MySQL、Redis 地址、密码、缓存 TTL 等。
    提供 settings.database_url 给 SQLAlchemy 连接 MySQL。

为什么要单独一个文件？
    1. 配置与业务代码分离（12-Factor：配置不进 Git，由 Docker Compose 注入）
    2. database.py / cache.py 都需要 host/port，集中在一处避免重复写 os.getenv
    3. 换环境（本机 / Docker / 生产）只改变量，不改业务逻辑

依赖关系：
    - 只依赖 Python 标准库 os
    - 不被 main 直接「业务调用」，但被 database.py、cache.py import

Docker 对应：
    docker-compose.yml 里 backend.environment 的 MYSQL_HOST=mysql 等
    会传进容器，这里用 os.getenv 读到。

学习顺序：第一个读这个文件。
"""

import os


class Settings:
    """
    应用配置对象。
    默认值按 docker-compose 服务名编写（mysql / redis），
    在容器网络内 backend 通过服务名访问数据库。
    """

    # --- MySQL ---
    # 容器内：MYSQL_HOST=mysql（compose 服务名，不是 localhost）
    # 宿主机调试 Python：改为 localhost，端口用映射出来的 3307
    mysql_host: str = os.getenv("MYSQL_HOST", "mysql")
    mysql_port: int = int(os.getenv("MYSQL_PORT", "3306"))
    mysql_user: str = os.getenv("MYSQL_USER", "appuser")
    mysql_password: str = os.getenv("MYSQL_PASSWORD", "apppass")
    mysql_database: str = os.getenv("MYSQL_DATABASE", "appdb")

    # --- Redis ---
    redis_host: str = os.getenv("REDIS_HOST", "redis")
    redis_port: int = int(os.getenv("REDIS_PORT", "6379"))

    # 任务列表 JSON 在 Redis 里存多久（秒），见 cache.py setex
    cache_ttl_seconds: int = int(os.getenv("CACHE_TTL_SECONDS", "60"))

    @property
    def database_url(self) -> str:
        """
        SQLAlchemy 用的连接 URL，交给 database.py 的 create_engine()。
        格式：mysql+pymysql://用户:密码@主机:端口/库名
        """
        return (
            f"mysql+pymysql://{self.mysql_user}:{self.mysql_password}"
            f"@{self.mysql_host}:{self.mysql_port}/{self.mysql_database}"
        )


# 全项目共用一个配置实例（模块级单例）
settings = Settings()
