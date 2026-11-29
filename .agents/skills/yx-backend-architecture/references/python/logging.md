# 日志

本文件是日志的权威定义：库与应用的分层、应用层的统一出口、uvicorn 日志的接管、请求 ID 与脱敏。不覆盖：日志代码的归属目录见[项目结构](structure.md)，asyncio 任务里的上下文传递见 [asyncio](asyncio.md)，lifespan 里何时初始化见 [FastAPI](fastapi.md)。跨语言的“日志不输出敏感对象”原则见[通用原则](../common/common.md)，本文只引用不重复。

## 库与应用分层

- 库代码（会被其他服务导入的包）MUST 只用标准库 `logging.getLogger(__name__)`，MUST NOT 添加 handler、写 root logger 或自定义级别（官方 “strongly advised”，[logging howto](https://docs.python.org/3/howto/logging.html#configuring-logging-for-a-library)），至多挂一个 `NullHandler`。团队约定：库 MUST NOT 引入 loguru、structlog 等第三方日志门面，由应用决定后端（loguru 官方同样要求库不添加 sink，[loguru overview](https://loguru.readthedocs.io/en/stable/overview.html)）。
- 应用层 MUST 独占 handler 配置：一次 `dictConfig`，显式 `disable_existing_loggers=False`（否则导入期已创建的 logger 被禁用）；输出到 stdout/stderr，MUST NOT 自行写文件或轮转，由平台收集与路由（[12-Factor 日志](https://12factor.net/logs)）；生产 SHOULD `logging.raiseExceptions = False`（[logging 文档](https://docs.python.org/3/library/logging.html#logging.raiseExceptions)）并输出 JSON 结构化日志，开发 SHOULD 输出可读控制台，按输出流的 `isatty` 切换（[structlog 最佳实践](https://www.structlog.org/en/stable/logging-best-practices.html)）。团队约定：应用层 SHOULD 用 structlog 包裹标准库后端（[定位](https://www.structlog.org/en/stable/getting-started.html)），理由是 uvicorn、httpx 等第三方仍走标准库 `logging`，`ProcessorFormatter` 让两类记录经同一组处理器渲染，格式与请求 ID 才一致（[标准库集成](https://www.structlog.org/en/stable/standard-library.html)；实测 26.1.0）。
- 接管 uvicorn：默认 `uvicorn` 写 stderr、`uvicorn.access` 写 stdout 且 `propagate=False`，root 收不到（实测 0.55.0，[LOGGING_CONFIG](https://github.com/encode/uvicorn/blob/master/uvicorn/config.py)）。在应用的 dictConfig 里给两者 `handlers=[]`、`propagate=True`，并在 `main.py` 导入时调用 `configure_logging()`，即可覆盖 uvicorn 先应用的默认配置，CLI 启动不必再传 `--log-config`（实测 0.55.0）。MAY 把同一 dict 传给 `uvicorn.run(log_config=...)`，此时 MUST NOT 再传 `use_colors`：uvicorn 会改写 `formatters.default/access` 而抛 `KeyError`（实测 0.55.0）。
- 请求 ID MUST 存在 contextvars 并随每条事件输出：中间件读/写 `X-Request-ID` 并 `bind_contextvars`，`merge_contextvars` 放在共享链里，标准库与 `uvicorn.access` 记录同样带上（实测 26.1.0）。边界（实测 3.12.13）：任务创建时拷贝上下文，创建后再 bind 的值该任务看不到；`asyncio.to_thread` 看到调用时的当前值。跨进程（worker、消息队列）MUST 显式写进请求头或消息体（[asgi-correlation-id](https://github.com/snok/asgi-correlation-id)，MAY 直接用其中间件）。
- 脱敏 MUST：密码、令牌、会话 ID、连接串、密钥、PII 不直接记录；用户输入 MUST NOT 作为格式串；外部可控内容处理 CR/LF 防日志注入（[OWASP Logging Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)）。生产 MUST 关闭会回显变量值的诊断：loguru 的 `diagnose` 默认开启，出错行上变量（含调用实参）的值会写进日志（实测 0.8.0）；structlog 的 `ConsoleRenderer` 装有 rich 时默认显示 locals（26.1.0 源码，未实测，按所用版本核实），只用于开发终端。团队约定：loguru 不推荐用于新项目——独立的 sink 体系，uvicorn 等第三方记录要另写桥接，`diagnose` 默认回显变量；存量使用 MUST `diagnose=False`。精简骨架（`core/logging.py`，实测 26.1.0 / 0.55.0）：

```python
import logging.config
import sys

import structlog
from structlog.dev import ConsoleRenderer
from structlog.processors import JSONRenderer
from structlog.stdlib import ProcessorFormatter

shared: list[structlog.typing.Processor] = [  # 两条链共用
    structlog.contextvars.merge_contextvars,
    structlog.stdlib.add_logger_name,
    structlog.stdlib.add_log_level,
    structlog.processors.TimeStamper(fmt="iso", utc=True),
    structlog.processors.format_exc_info,
]


def configure_logging() -> None:
    use_json = not sys.stdout.isatty()  # 无 tty（容器、重定向）→ JSON
    renderer = JSONRenderer() if use_json else ConsoleRenderer()
    logging.config.dictConfig(
        {
            "version": 1,
            "disable_existing_loggers": False,
            "formatters": {
                "default": {
                    "()": ProcessorFormatter,
                    "processors": [ProcessorFormatter.remove_processors_meta, renderer],
                    "foreign_pre_chain": shared,
                }
            },
            "handlers": {
                "default": {
                    "class": "logging.StreamHandler",
                    "stream": "ext://sys.stdout",
                    "formatter": "default",
                }
            },
            "loggers": {  # 接管 uvicorn：清空自带 handler，交给 root 统一渲染
                "uvicorn": {"handlers": [], "propagate": True},
                "uvicorn.access": {"handlers": [], "propagate": True},
            },
            "root": {"handlers": ["default"], "level": "INFO"},
        }
    )
    structlog.configure(
        processors=[
            structlog.stdlib.filter_by_level,
            *shared,
            ProcessorFormatter.wrap_for_formatter,
        ],
        logger_factory=structlog.stdlib.LoggerFactory(),
        wrapper_class=structlog.stdlib.BoundLogger,
        cache_logger_on_first_use=True,
    )
    logging.raiseExceptions = not use_json  # 生产：日志系统自身的错误不写 stderr
```

## 检查项

日志改动在无 tty 下运行，确认每行都是合法 JSON、uvicorn 行被接管、敏感字段不出现；证据选择见[验证指南](verification.md)。
