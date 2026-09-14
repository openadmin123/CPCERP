# 项目代码结构与架构说明

当前项目已经从纯前端沙盒升级为全栈架构（即带有真实 Node.js API 层的架构），采用了 **React + Express + SQLite (模拟 MySQL)** 的组合。以下是项目中各个文件的核心作用和整体架构说明：

## 整体架构

项目目前分为两大层：
1. **Frontend（前端界面）**：基于 React 18, Vite 和 Tailwind CSS 构建的 SPA（单页应用）。前端负责用户交互，将请求发送至 `/api/...` 后端接口。
2. **Backend（后端网关及数据管理）**：基于 Express 和 Knex.js 构建的 RESTful API 服务，直接处理 HTTP 请求以及与本地 SQLite 数据文件的数据交互（目前使用 SQLite 作为轻量级沙盒替代真实的 MySQL，方便开发环境运行并进行 SQL 事务测试）。

## 核心文件结构及作用

### 1. 根目录与配置
*   **`package.json`**: 整个项目的依赖管理和脚本运行配置文件。我们刚刚更新了其中的 `dev` 和 `build` 脚本，从单纯启动 Vite 变为了启动 `server.ts` 进而处理全栈请求。
*   **`server.ts`**: **[全栈网络中枢]** 这是后端服务器的主入口点。它不仅启动了一个绑定 `3000` 端口的 Express 服务器，还：
    *   挂载了后端 API 路由器（例如 `/api/materials`, `/api/products`）。
    *   使用 Vite Middleware，在开发模式下直接承接前端页面的热更新和访问请求。
    *   在服务器启动时自动调用数据库初始化逻辑（建表操作）。
*   **`vite.config.ts`**: 前端构建工具 Vite 的配置档，其中集成了 Tailwind CSS 和 React 插件。在这套架构里，Vite 被集成到了 Express 中，由 `server.ts` 统一接管前端与后端的端口。

### 2. Backend 端 (Node.js + Express)
*   **`server/db.ts`**: **[数据库配置中心]**。在这个文件里：
    *   我们配置了 Knex.js，让其连接由 `dev.sqlite3` 驱动的本地关系型数据库。
    *   包含了 `initDb()` 初始化脚本，此函数负责在应用启动时自动检测并建表（包含 `materials`, `products`, `boms` 三张核心表），所有的 schema (架构)，都精确落实了要求中的 DECIMAL(12,4) 等设定。
*   **`server/routes/materials.ts`**: **[材料模块后端路由]**。定义并导出了与材料字典相关的四个接口（增、删、改、查，分别对应 `GET`, `POST`, `PUT`, `DELETE`），它负责软性存档（is_archived = true），并不进行物理删除。
*   **`server/routes/products.ts`**: **[产品与 BOM 模块后端路由]**。这是本阶段核心引入的文件，它暴露了 `/api/products` 与 `/api/products/:productId/boms` 接口。核心包括了基于 Knex Transaction（数据库事务）的 BOM 同步逻辑：更新 BOM 时，开启事务，旧数据做软删除，插入新数据，最后提交，确保结构不产生异常或碎片。

### 3. Frontend 端 (React)
前端代码全数归于 `/src` 文件夹下。
*   **`src/api.ts`**: **[前端网络中枢 Axios]**。全家桶内部发出请求的中介，配置了统一定向 `/api`。所有的前台组件未来都会渐渐抛弃本地 Sandbox 工具，转用这个 Axios 拦截器发送请求。
*   **`src/main.tsx` & `src/App.tsx`**: 前端主入口和应用根组件，构建了整个微型 ERP 的宏观 Layout 与选项卡切换逻辑。
*   **`src/components/MaterialModule.tsx`**: 材料模块的具体展示页面。在之前的升级中，我们已经对它进行了异步和远端直连改造（Canary 灰度测试阶段），将数据拉取与 Axios 完全对接，处理并解包网络数据。
*   *其他模块* (如 `ProductModule.tsx`, `PurchasingModule.tsx`等): 虽然仍在使用本地沙盒存储 (`src/utils/db.ts`) 作为临时桥梁，但它们的界面和业务逻辑在接下来都会跟随类似的架构逐步迁移到全栈模式。
*   **`src/types.ts`**: 跨端公用的 TypeScript 类型与 Interface。包含 `Material`, `Product` 和 `BOM` 定义。确保我们前后端类型严丝合缝。

---
这份说明概括了我们所建立的 "单点切入沙盒走向生产全链路" 的整体系统设计。所有的配置已经完成并成功运行在应用代码库中。
