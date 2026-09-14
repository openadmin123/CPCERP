# Surgical Business Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 修复已确认的业务阻断和数据口径问题，以最小代码改动恢复出库、仪表盘、基础校验和批量导入的稳定行为。

**Architecture:** 保持现有 React + Express + Knex 架构和现有接口模型。只在现有前端调用、现有路由校验和现有计算表达式处做局部修补，不新增依赖、不重构数据库、不改变核销后不更新基础材料价格、库存允许为负数、单人操作无需并发唯一约束这三项业务规则。

**Tech Stack:** React 19, TypeScript, Express, Knex, SQLite/MySQL, Axios, BigNumber.js, XLSX。

**Spec:** 用户在当前对话中确认的最小改动修复范围。

## Global Constraints

- 不修改网络安全策略和上传安全策略。
- 不让核销流程更新 `materials.price`；只保留产品最新采购价和价格历史。
- 不增加库存充足性拦截；库存可以为负数。
- 不增加 `order_sequence_no` 唯一约束或复杂并发机制。
- 不做大面积重构，不修改无关底层代码。
- 每个任务先补最小回归验证，再修改生产代码；完成后运行新验证和可执行的构建/类型检查。

---

### Task 1: 恢复出库页面的明细查询和财务撤回

**Files:**
- Modify: `src/components/OutboundModule.tsx:106-232,311-326`
- Test: `tests/surgical-business-fixes.test.mjs`

**Interfaces:**
- 继续使用现有后端 `GET /api/orders/:id/items`，其参数可直接传 `orderSequenceNo`。
- `handleRevokeFin` 在函数内部计算 `seqNo`，不改变后端接口。

- [x] **Step 1: Write the failing test**

在测试文件中断言源码不再包含 `/orders/sequence/`，并断言撤回函数在自身作用域计算序号。

- [x] **Step 2: Run test to verify it fails**

Run: `node --test tests/surgical-business-fixes.test.mjs`

Expected: FAIL，指出旧路径和未定义 `seqNo`。

- [x] **Step 3: Write minimal implementation**

将三处：

```ts
api.get(`/orders/sequence/${po.id}/items`)
```

改为：

```ts
api.get(`/orders/${encodeURIComponent(String(po.orderSequenceNo || po.id || '').trim())}/items`)
```

并在 `handleRevokeFin` 开头加入：

```ts
const seqNo = String(finTargetPO.orderSequenceNo || finTargetPO.id || '').trim();
if (!seqNo) {
  showToast('缺少订单序号，无法撤回财务信息', 'err');
  return;
}
```

- [x] **Step 4: Run test to verify it passes**

Run: `node --test tests/surgical-business-fixes.test.mjs`

Expected: Task 1 assertions PASS。

---

### Task 2: 修复 Dashboard Hook、统计过滤和成本图依赖

**Files:**
- Modify: `src/components/DashboardModule.tsx:18-232`
- Modify: `server/routes/dashboard.ts:16-65`
- Test: `tests/surgical-business-fixes.test.mjs`

**Interfaces:**
- API 返回字段名称保持不变。
- Dashboard 继续使用当前材料成本、产品附加成本和产品价格历史，不引入新统计接口。

- [x] **Step 1: Write the failing test**

增加源码级回归断言：`searchQuery` Hook 必须位于错误分支之前；`monthlyPurchaseData` 依赖必须包含 `poDetails`；`chartData` 依赖必须包含 `boms`；后端 `poDetails` 必须排除已归档/取消采购单并转换金额为数字。

- [x] **Step 2: Run test to verify it fails**

Run: `node --test tests/surgical-business-fixes.test.mjs`

Expected: FAIL，指出当前 Hook 和依赖缺失。

- [x] **Step 3: Write minimal implementation**

1. 将 `const [searchQuery, setSearchQuery] = useState('')` 移到 `if (error)` 之前。
2. `monthlyPurchaseData` 的依赖改为 `[purchases, poDetails]`。
3. `chartData` 的依赖改为 `[selectedProducts, materials, boms]`。
4. Dashboard 后端：
   - `materials` 过滤 `is_archived = false`；
   - `poDetails` join `purchase_orders` 并过滤 `is_archived = false`、排除 `canceled`；
   - `totalCost` 使用 `parseFloat(...) || 0`；
   - 产品金额字段继续在前端维持现有口径，不修改核销规则。

- [x] **Step 4: Run test to verify it passes**

Run: `node --test tests/surgical-business-fixes.test.mjs`

Expected: Task 2 assertions PASS。

---

### Task 3: 补齐后端最小业务校验和用户密码规则

**Files:**
- Modify: `server/routes/materials.ts:27-37,115-125`
- Modify: `server/routes/products.ts:37-88,145-168,179-197`
- Modify: `server/routes/orders.ts:91-116`
- Modify: `server/routes/users.ts:57-68`
- Test: `tests/surgical-business-fixes.test.mjs`

**Interfaces:**
- 保持现有响应格式和中文错误消息风格。
- 不增加库存不足拦截。
- 普通用户仅能修改自己的密码，管理员仍可修改任意用户密码。

- [x] **Step 1: Write the failing test**

增加源码级断言，要求：订单数量必须为正整数；材料和产品价格/数量不能被 `NaN` 静默转成 0；产品删除查询排除 `canceled`；密码接口允许管理员或当前用户。

- [x] **Step 2: Run test to verify it fails**

Run: `node --test tests/surgical-business-fixes.test.mjs`

Expected: FAIL，指出当前 `parseInt`/`|| 0` 和管理员专用密码接口。

- [x] **Step 3: Write minimal implementation**

1. 订单创建：将 `quantityPairs` 转成数字，要求 `Number.isInteger(...) && > 0`；无效时返回 400。保留库存可为负数。
2. 材料新增/更新：校验 SKU、名称、单位、有限正价格；库存仅要求有限数字，允许负数。
3. 产品新增/更新及 BOM：校验金额/数量为有限数字；BOM 数量要求大于 0；不改变核销价格逻辑。
4. 产品删除：活动订单查询增加 `whereNot('status', 'canceled')`。
5. 密码更新：增加中间件判断 `role === 'admin' || req.user.id === req.params.id`。

- [x] **Step 4: Run test to verify it passes**

Run: `node --test tests/surgical-business-fixes.test.mjs`

Expected: Task 3 assertions PASS。

---

### Task 4: 修复批量导入和表单残留问题

**Files:**
- Modify: `src/components/MaterialModule.tsx:70-79,187-267`
- Modify: `src/components/ProductModule.tsx:397-485,495-535`
- Test: `tests/surgical-business-fixes.test.mjs`

**Interfaces:**
- 不新增批量导入后端接口。
- 保持现有导入模板和用户界面，只改变失败反馈和状态清理。

- [x] **Step 1: Write the failing test**

增加源码断言：批量导入不可继续声明“原子性”；新增材料必须重置库存；本地 BOM 导入不可按第一条材料/数量删除真实行。

- [x] **Step 2: Run test to verify it fails**

Run: `node --test tests/surgical-business-fixes.test.mjs`

Expected: FAIL，指出 `Promise.all` 分步写入和占位项误删逻辑。

- [x] **Step 3: Write minimal implementation**

1. 新增材料弹窗中显式 `setStockStr('0')`。
2. 材料和产品批量导入改为顺序 `for...of`，遇到失败立即停止并报告已成功数量；日志文案去掉“原子性”。这不是数据库事务，只消除“假原子性”提示。
3. 全局 BOM 导入先在前端检测重复产品+材料组合，并报告无效行；不改变后端 BOM 接口。
4. 本地 BOM 导入移除基于 `materials[0]` 和 `1.0` 的占位项过滤，直接保留所有有效导入行。

- [x] **Step 4: Run test to verify it passes**

Run: `node --test tests/surgical-business-fixes.test.mjs`

Expected: Task 4 assertions PASS。

---

### Final Verification

- [x] Run: `node --test tests/surgical-business-fixes.test.mjs`
- [x] Run: `npx --yes -p typescript@5.8.2 tsc --noEmit --noResolve false` (记录依赖缺失与真实源码错误)
- [x] Run: `npx --yes esbuild@0.25.0 src/components/OutboundModule.tsx --loader:.tsx=tsx --bundle --external:react --external:lucide-react --external:bignumber.js --external:axios --outfile=tmp-outbound.js`
- [x] 删除临时构建文件 `tmp-outbound.js`，确认工作区只保留本次必要修改。
- [x] 对照 Global Constraints，确认没有修改材料价格核销规则、库存负数规则或并发唯一约束。
