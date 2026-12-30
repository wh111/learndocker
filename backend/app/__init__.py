"""
docker-learn 后端应用包（app/）

推荐阅读与依赖顺序（由底向上，上层依赖下层）：

    config.py      ← 第 1 层：环境变量，不依赖项目内其他模块
         ↓
    database.py    ← 第 2 层：MySQL 连接池 + Session，依赖 config
         ↓
    models.py      ← 第 3 层：表结构 ORM，依赖 database.Base
         ↓
    cache.py       ← 第 4 层：Redis 缓存，依赖 config（与 models 平行，互不 import）
         ↓
    main.py        ← 第 5 层：HTTP 路由，组装 database + models + cache

为什么要拆成多个文件？
- 单一职责：改 Redis 不用动 ORM，改表结构不用动路由
- 可测试：可以单独测 cache、单独测 DB
- 可维护：项目变大时不会在 main.py 里堆几千行

入口：uvicorn 加载 app.main:app
"""
