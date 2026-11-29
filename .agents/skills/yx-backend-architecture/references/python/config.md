# 配置管理

本文件是 Python 服务配置（pydantic-settings）的权威定义：启动时校验、取值优先级、密钥来源与 settings 实例。不覆盖：配置代码的归属目录见[项目结构](structure.md)，排版与命名见[编码基线](coding-style.md)，`Depends` 与 lifespan 的框架写法见 [FastAPI](fastapi.md)，日志见[日志](logging.md)。跨语言的“凭据不入源码”原则见[通用原则](../common/common.md)，本文只引用不重复。

## pydantic-settings

- MUST 用 `BaseSettings` 集中承载全部配置并强类型，构造即校验；必填项 MUST NOT 给默认值，缺失在启动时抛 `ValidationError`（实测 2.16.3）。环境变量是部署差异的载体，检验标准是代码库可随时开源而不泄露凭据（[12-Factor 配置](https://12factor.net/config)）。取值优先级从高到低：初始化参数 > 环境变量 > `.env` > `secrets_dir` > 字段默认值（[pydantic-settings](https://pydantic.dev/docs/validation/latest/concepts/pydantic_settings/)；实测 2.16.3 全链）。复杂类型（list/dict/嵌套模型）的环境变量按 JSON 解析，嵌套用 `env_nested_delimiter="__"`（`LOG__LEVEL=DEBUG`）；值不是合法 JSON 抛 `SettingsError`（`ValueError` 子类，不是 `ValidationError`，实测 2.16.3），启动检查别只捕获后者。
- `extra` 的取舍：默认 `forbid`，`.env` 里出现未定义键（如其他工具的变量）即 `ValidationError`（实测 2.16.3）；共享 `.env` 时用 `extra="ignore"`（[官方模板](https://github.com/fastapi/full-stack-fastapi-template)亦如此），代价是 `.env` 里拼错的可选键静默回落默认值。真实环境变量拼错在任何 `extra` 下都不报 `extra_forbidden`（环境变量源只按字段名查找，实测 2.16.3），必填项是唯一可靠防线。
- 密钥 MUST 只经环境变量或 `secrets_dir`（Compose 挂到 `/run/secrets`，[Docker secrets](https://docs.docker.com/compose/how-tos/use-secrets/)）进入进程，MUST NOT 写进仓库；环境变量对容器内所有进程可见，能用 secrets 时优先。`secrets_dir` 目录不存在只发 `UserWarning`，存在时按字段名读文件（实测 2.16.3）。非开发环境 MUST 在启动时拒绝示例密钥（`model_validator`，[官方模板](https://github.com/fastapi/full-stack-fastapi-template)的做法；实测 2.16.3 `production`/`staging` 下 `changethis` 抛错、`development` 放行）。团队约定：提交只含占位符的 `.env.example`，`.env` 加入 `.gitignore`。
- settings 实例：小服务 MAY 模块级 `settings = Settings()`；需要在测试里覆盖时 SHOULD 用 `@lru_cache` 的 `get_settings()` + `Depends(get_settings)`（[FastAPI settings](https://fastapi.tiangolo.com/advanced/settings/)），测试用 `app.dependency_overrides[get_settings]` 注入（实测 0.165.0）。2.16.3 起也可用 `Settings.settings_cached()`（配套 `settings_clear_cache()`），缓存后忽略环境变化（实测 2.16.3）。mypy strict 需启用 `pydantic.mypy` 插件，否则 `Settings()` 报缺参（实测 mypy 2.4.1）。
- `env_file`、`secrets_dir` 等路径 MUST 锚定项目根（由 `__file__` 推导）或由环境变量给绝对路径，MUST NOT 依赖 cwd：相对路径的 `.env` 不存在时静默跳过（实测 2.16.3），换目录启动只会少加载几项而不报错。精简示例（`core/config.py`，实测 2.16.3）：

```python
from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[3]  # 项目根，不依赖 cwd


class LogSettings(BaseModel):
    level: str = "INFO"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=ROOT / ".env", env_nested_delimiter="__", extra="ignore"
    )

    environment: Literal["development", "staging", "production"]
    database_url: str  # 必填项不给默认值
    secret_key: str
    cors_origins: list[str] = []  # JSON: CORS_ORIGINS='["https://a.com"]'
    log: LogSettings = LogSettings()  # 嵌套：LOG__LEVEL=DEBUG

    @model_validator(mode="after")
    def _reject_example_secret(self) -> "Settings":
        if self.environment != "development" and self.secret_key == "changethis":
            raise ValueError("非开发环境必须替换示例密钥")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
```

## 检查项

配置改动覆盖三类启动失败（缺必填项、`forbid` 下 `.env` 未知键、非开发环境示例密钥）与 JSON 解析失败；证据选择见[验证指南](verification.md)。
