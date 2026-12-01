# Python 最小编码基线

每次 Python 变更必读。本文件是排版、工具链、类型标注、命名、导入与异常处理的权威定义；项目结构与模块公开面见 [项目结构](structure.md)，配置见[配置管理](config.md)，日志初始化见[日志](logging.md)，路由与响应模型见 [FastAPI](fastapi.md)，Session 与事务见 [SQLAlchemy](sqlalchemy.md)，异步取消与停机见 [asyncio](asyncio.md)，测试与 CI 命令见 [验证指南](verification.md)。跨语言原则只在 [通用原则](../common/common.md) 与 [简洁设计](../common/clean-design.md) 定义，本文只留指针。

## 版本基线

- 新项目 `requires-python` MUST `>= 3.11`，SHOULD `>= 3.13`：3.10 已于 2026-10-01 停止维护，3.11 安全维护到 2027-10、3.12 到 2028-10、3.13 到 2029-10、3.14 到 2030-10，3.15 于 2026-10-09 发布（[Python 版本状态](https://www.python.org/downloads/)）。存量 3.10 项目不因本基线强制升级；团队约定：升级运行时是独立任务，不混入业务改动，理由是升级牵动依赖与锁文件，难以与功能改动一起评审。
- 本专题示例保证 3.11 可运行。团队约定：3.12+ 语法（PEP 695 的 `type` 语句与泛型简写 `class Repo[T]`，PEP 701 的 f-string 嵌套）只在 `requires-python >= 3.12` 的项目或单独标注后使用，理由是实测 Python 3.11.15 对这些写法直接 `SyntaxError`。

## pyproject 与锁文件

- 元数据用 PEP 621 `[project]` 静态声明（[PEP 621](https://peps.python.org/pep-0621/)）；开发依赖放 PEP 735 `[dependency-groups]`，实测 uv 0.11.12 的 `uv add --dev` 即写入 `[dependency-groups] dev`，构建后端 `uv_build`。
- `uv.lock` MUST 入库；`uv run` 自动加锁并同步环境，CI 用 `uv sync --locked`（断言 `uv.lock` 不会变化）或 `--frozen`（不更新锁文件直接同步）（[uv 项目同步](https://docs.astral.sh/uv/concepts/projects/sync/)）。`requirements.txt` 仅作导出格式（`uv export --format requirements.txt`），MUST NOT 手工维护第二份依赖清单。
- 镜像构建固定 uv 版本或摘要、启用 cache mount、设 `UV_LINK_MODE=copy` 与 `UV_COMPILE_BYTECODE=1`，先 `uv sync --frozen --no-install-project` 装依赖，复制源码后再 `uv sync --locked`（[uv Docker 指南](https://docs.astral.sh/uv/guides/integration/docker/)）。
- 发布到 PyPI 的库 MUST 带 `py.typed` 标记文件，否则下游类型检查器把它视为无类型包（[PEP 561](https://peps.python.org/pep-0561/)）。

最小可运行配置（uv 项目里 `uv run ruff check .`、`uv run mypy src`、`uv run pytest` 即可运行）：

```toml
[project]
name = "shop"
version = "0.1.0"
requires-python = ">=3.11"
dependencies = ["fastapi>=0.165"]

[dependency-groups]
dev = ["mypy>=2.4.1", "pytest>=9.2.0", "ruff>=0.17.6"]

[tool.ruff]
target-version = "py311"          # 跟随 requires-python

[tool.ruff.lint]
select = ["E", "W", "F", "I", "B", "C4", "UP"]
ignore = ["E501"]

[tool.mypy]
strict = true
plugins = ["pydantic.mypy"]   # 用 Pydantic 或 pydantic-settings 的项目
files = ["src"]
```

## ruff：格式化与 lint

- 排版 MUST 交给 `ruff format`，不手工对齐；它与 Black 输出 >99.9% 一致，定位为 Black 的替代，MUST NOT 与 Black 持续混用（[ruff formatter](https://docs.astral.sh/ruff/formatter/)）。团队约定：ruff 同时替代 isort 与 flake8，不再单独安装这三者，理由是同一套规则由一个工具执行，避免配置漂移。
- `target-version` MUST 跟随 `requires-python`；`UP` 规则据此建议新语法（实测 ruff 0.17.6 在 `py311` 下把 `List[int]`→`list[int]`、`Optional[X]`→`X | None`，见 [PEP 585](https://peps.python.org/pep-0585/)、[PEP 604](https://peps.python.org/pep-0604/)）。
- 推荐 `select = ["E", "W", "F", "I", "B", "C4", "UP"]`，与 FastAPI [官方模板](https://github.com/fastapi/full-stack-fastapi-template/blob/master/backend/pyproject.toml)一致；模板另含 `ARG001,T201` 并忽略 `E501,B008,W191,B904`，按项目需要 MAY 追加。
- MUST NOT 启用与 formatter 冲突的规则：`W191`、`E111`、`E114`、`E117`、`D203`、`D206`、`D300`、`Q*`、`COM812`、`COM819`、`ISC002`；`E501` 慎用，实测 ruff 0.17.6 的 formatter 不拆长字符串，开了会留下无法自动修复的告警（同 [formatter 文档](https://docs.astral.sh/ruff/formatter/)）。团队约定：行宽沿用 ruff 默认 88，项目既有值保持不变。

## mypy 与类型标注

- 类型检查默认 mypy，`strict = true` 开启全部可选检查（[mypy 配置](https://mypy.readthedocs.io/en/stable/config_file.html)），实测 mypy 2.4.1 对未标注函数报 `no-untyped-def`；pyright 是替代，需显式 `typeCheckingMode = "strict"`，其默认为 standard（[pyright 配置](https://github.com/microsoft/pyright/blob/main/docs/configuration.md)）。团队约定：一个项目只用其中一个作为门禁，理由是两套检查器诊断口径不同，双门禁会把时间花在调和差异上。使用 Pydantic 或 pydantic-settings 的项目 MUST 启用官方插件 `plugins = ["pydantic.mypy"]`：实测 mypy 2.4.1 下不开插件时 `Settings()` 报 `Missing named argument`，开启后通过（[pydantic mypy 插件](https://docs.pydantic.dev/latest/integrations/mypy/)）。
- strict 之下所有函数（含内部函数）MUST 标注参数与返回值，这是 `disallow_untyped_defs` 的效果（同上 mypy 文档）；局部变量 MAY 省略，交给推断。团队约定：不再使用 `Optional`/`List` 等 typing 旧写法，一律 `X | None`、`list[int]`（ruff `UP` 强制），理由是 3.11 起运行时原生支持，旧写法只是噪音。

## 同文件放哪些类型

Python 不要求一文件一类；[PEP 8 的空行约定](https://peps.python.org/pep-0008/#blank-lines)就涵盖了同模块的顶层函数和类。团队约定：多类 MAY 同文件，只要属于同一职责、通常一起演进。例如同一用例的请求和响应模型可以共处，领域实体也可与专用枚举、值对象或异常共处；不因都叫“模型”就把 Pydantic、SQLAlchemy 和领域对象混在一起。某组类型已有独立消费者或独立变化原因时，SHOULD 按资源或能力拆模块，不机械地一类一文件，也不等到超限才拆。数量不设独立硬指标，规模按[文件与函数行数建议](../common/code-size.md)评审。

## 命名与导入

- 命名遵循 PEP 8：函数与变量 `snake_case`、类 `PascalCase`、常量 `UPPER_SNAKE_CASE`、内部名字前缀 `_`（[PEP 8 命名约定](https://peps.python.org/pep-0008/#prescriptive-naming-conventions)）。名称要表达的业务意图与单位由 [简洁设计](../common/clean-design.md) 定义，本文不重复。
- 团队约定：绝对导入加显式模块名，如 `from shop.orders import service as order_service`；MUST NOT `import *`（[PEP 8 导入](https://peps.python.org/pep-0008/#imports)）。理由与包边界的对应关系见 [项目结构](structure.md)。导入顺序交给 `I` 规则，`ruff check --fix` 自动整理。
- 包级再导出 MUST 声明 `__all__`：实测 ruff 0.17.6 对 `__init__.py` 中未列入 `__all__` 的再导出报 `F401`，加入后通过；`__all__` 只约束 `from 包 import *`（[Python 教程](https://docs.python.org/3/tutorial/modules.html#importing-from-a-package)）。

```python
# src/shop/orders/__init__.py —— 再导出必须列入 __all__
from shop.orders.service import place_order

__all__ = ["place_order"]
```

## 异常

- MUST 抛出与捕获具体异常类型（如 `OrderNotFound`、`ValueError`）；MUST NOT 裸 `except:`（ruff `E722`），MUST NOT 捕获 `BaseException` 后不重新抛出（ruff `BLE001`，不在默认 select，MAY 追加）；`asyncio.CancelledError` 继承自 `BaseException`（实测 Python 3.12），吞掉它会破坏取消且 lint 不覆盖，靠评审，取消语义见 [asyncio](asyncio.md)。
- MUST NOT 吞异常后返回虚假成功：捕获后要么记录带业务上下文的日志并继续，要么重新抛出；包装成新异常 SHOULD 用 `raise ... from err` 保留因果链（[PEP 3134](https://peps.python.org/pep-3134/)），ruff `B904` 对应。
- 领域异常放在领域包的 `exceptions.py`（见 [项目结构](structure.md)），映射为 HTTP 错误的方式见 [FastAPI](fastapi.md)。

## 金额、可变默认值与模型

- 金额 MUST 用 `decimal.Decimal` 或整数最小单位，MUST NOT 用 `float`（[decimal 模块](https://docs.python.org/3/library/decimal.html)）；数据库列类型见 [SQLAlchemy](sqlalchemy.md)。
- 函数默认值 MUST NOT 用可变对象：`def f(tags: list[str] = [])` 被 ruff `B006` 拦截；dataclass 用 `field(default_factory=list)`（[dataclasses](https://docs.python.org/3/library/dataclasses.html#default-factory-functions)）。Pydantic 字段默认值按实例深拷贝（[Pydantic 默认值](https://docs.pydantic.dev/latest/concepts/fields/#default-values)，实测 Pydantic 2.14.4 两个实例的 `=[]` 默认值互不共享），`tags: list[str] = []` 是允许的写法。
- 模型分工一句话：dataclass 承载领域对象、Pydantic 守 API 边界、TypedDict 只描述字典形状不做运行时校验（[typing 文档](https://docs.python.org/3/library/typing.html#typing.TypedDict)），细则见 [项目结构](structure.md)。

## 外部规范与团队覆盖项

- 外部规范：排版与命名以 [PEP 8](https://peps.python.org/pep-0008/) 为参考，由 ruff `E/W/I` 执行；格式化以 Black 兼容的 `ruff format` 为准；类型以 [PEP 484](https://peps.python.org/pep-0484/) 为参考，由 mypy strict 执行；元数据以 PEP 621/735/561 为准。PEP 8 的 79 字符行宽不作为团队要求。
- 团队选择（非外部规范原文）：Python >= 3.11、SHOULD 3.13；uv 与 `uv.lock`；ruff 替代 Black/isort/flake8；mypy strict 默认、pyright 替代；绝对导入与显式模块名；Decimal 金额；领域 `exceptions.py`。每项理由见上文对应小节，偏离时说明场景。

## 执行检查

在项目根目录运行 `uv run ruff format .`、`uv run ruff check .`、`uv run mypy src`、`uv run pytest`；CI 与 pre-commit 的完整清单见 [验证指南](verification.md)。项目未配置某项工具时如实说明，MUST NOT 自动把整套工具装进存量项目。lint 与类型检查通过只证明静态一致性，不等于行为验证通过；行为证据按验证指南选取，不把本文件的加载当成验证。
