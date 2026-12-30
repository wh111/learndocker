# =============================================================================
# 后端容器镜像：Python 3.12 + FastAPI 依赖 + 应用代码
# =============================================================================
# 构建：docker build -t my-backend ./backend
# 运行：docker run -p 8000:8000 my-backend
# compose 中由 build.context: ./backend 触发此文件
# =============================================================================

FROM python:3.12-slim

WORKDIR /app

# 【层缓存】先只 COPY requirements.txt 再 pip install：
# 仅改 app/*.py 时，Docker 复用已缓存的 pip 层，构建更快
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# 应用源码（生产模式：代码在镜像内；开发模式 compose 会用 volume 覆盖 /app/app）
COPY app ./app

# 文档用途，实际映射由 compose ports: "8000:8000" 决定
EXPOSE 8000

# 容器主进程：uvicorn 加载 app.main 里的 app 对象
# compose / dev 可通过 command: 覆盖（例如加 --reload）
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
