# boya_helper

博雅助手微信小程序。

A WeChat mini-program for team coordination: manage member access, create/join training sign-ups (接龙), log check-ins (打卡), and export attendance records. Built with serverless cloud functions and cloud database.

<table>
  <tr>
    <td><img src="./demo1.png" width="80%"></td>
    <td><img src="./demo2.png" width="80%"></td>
    <td><img src="./demo3.png" width="80%"></td>
  </tr>
</table>

## 项目结构

```
/miniprogram
|-- app.json / app.ts / app.less   # app.ts 内 wx.cloud.init 初始化云环境
|-- models/              # 业务数据类型
|   |-- day.ts
|   |-- relay.ts
|   |-- checkin.ts
|   |-- auth.ts
|   |-- user.ts
|-- services/            # 云函数调用封装（小程序侧统一入口）
|   |-- cloud.ts         # callCloud / uploadAvatar
|   |-- auth.ts
|   |-- member.ts
|   |-- day.ts
|   |-- admin.ts
|-- utils/
|   |-- dateUtil.ts
|   |-- dayList.ts       # 从 dataset 生成首页日期列表
|   |-- authGuard.ts
|   |-- memberProfile.ts
|   |-- checkinStats.ts
|   |-- checkinFormat.ts
|-- pages/
|   |-- auth/            # 启动页：登录 + 准入
|   |-- home/            # 首页：团队日程、接龙、打卡
|   |-- user/            # 用户设置
|   |-- activities/      # 活动（如队服订购）
|-- components/
|   |-- navigation-bar/
|-- mock/                # 已废弃，仅保留作参考；运行时不再引用

/cloudfunctions          # 微信云开发云函数（Node.js）
|-- auth/                # 登录、准入申请
|-- member/              # 队员档案
|-- day/                 # 接龙 / 打卡读写
|-- admin/               # 管理员导出打卡数据
```

`project.config.json` 需配置 `"cloudfunctionRoot": "cloudfunctions/"`。

底部 tab：首页（home）、活动（activities）、用户（user）。

---

## 微信云开发

后端采用**微信云开发**（云函数 + 云数据库 + 云存储），小程序通过 `services/` 调用云函数，不再使用本地 mock 数据。

### 架构

```
小程序 pages
    → services/{auth,member,day,admin}.ts
        → wx.cloud.callFunction
            → cloudfunctions/{auth,member,day,admin}
                → 云数据库 collections
```

- **鉴权**：云函数内通过 `cloud.getWXContext().OPENID` 获取真实 openId；业务写操作要求 `members.memberStatus === 'approved'`
- **前端守卫**：`ensureApproved()` 仅为 User Experience；权限以云函数校验为准
- **数据形状**：云函数返回结构与 `models/`、`DayDataset` 保持一致，页面与工具函数改动最小

### 云环境配置

1. 开发者工具 → **云开发** → 开通环境，记下环境 ID
2. 右键 **`cloudfunctions`**（根目录，非子文件夹）→ **选择云环境**
3. `miniprogram/app.ts` 中 `CLOUD_ENV_ID` 与上述环境 ID 一致
4. 右键各云函数 → **上传并部署：云端安装依赖**

### 云函数一览

| 云函数 | action | 作用 |
|--------|--------|------|
| `auth` | `bootstrap` / `refresh` | 查 `members`，返回 `AuthSession` |
| `auth` | `apply` | 提交入队申请 → `pending`；头像先上传云存储 |
| `member` | `getProfile` | 返回 `MemberProfile`（须已 approved） |
| `day` | `getDataset` | `{ startDate, endDate }` → `DayDataset` |
| `day` | `createRelay` / `joinRelay` / `editParticipant` / `manageRelay` | 接龙 CRUD |
| `day` | `createCheck` / `editCheck` | 打卡 CRUD |
| `admin` | `exportCheckIns` | 管理员导出全队打卡 Excel（须 `members.isAdmin`） |

云函数统一返回 `{ ok: boolean, data?, error? }`；小程序侧由 `services/cloud.ts` 的 `callCloud` 解析。

### 云数据库集合

| 集合 | 用途 |
|------|------|
| `members` | 准入状态、昵称头像、实名、role、joinDate |
| `relay_entries` | 接龙条目（含嵌套 `participants[]`） |
| `check_ins` | 打卡记录（含嵌套 `training[]`） |

**推荐索引**

| 集合 | 字段 | 唯一 |
|------|------|------|
| `members` | `_openid` | 是 |
| `relay_entries` | `date` | 否 |
| `relay_entries` | `entryId` | 是 |
| `check_ins` | `date` | 否 |
| `check_ins` | `checkId` | 是 |

**权限建议**：三集合均设为「所有用户不可读写」，强制经云函数访问。

**字段约定**（与 `models/` 对齐）

- `members`：`memberStatus`、`nickName`、`avatarUrl`（云存储 fileID）、`displayName`、`role`、`joinDate`、`submittedAt`、**`isAdmin`**（布尔，管理员 openid）
- `relay_entries`：`entryId`、`date`（`YYYY-MM-DD`）、`training`、`creatorOpenId`、`participants[]`
- `check_ins`：`checkId`、`date`、`openId`、`displayName`、`training[]`

### 云存储

准入申请时，`services/auth.ts` 会将 `chooseAvatar` 的临时路径上传到 `avatars/` 目录，再将 `fileID` 写入 `members.avatarUrl`。

### 管理员审核（开发期）

云开发控制台 → 数据库 → `members` → 编辑对应记录：

```json
"memberStatus": "approved",
"role": "formal",
"joinDate": "2025-01-01"
```

用户在准入页点「刷新审核状态」后即可进入 tab 页。

### 管理员与打卡导出

管理员身份由云数据库 `members` 记录的 **`isAdmin: true`** 决定（对应微信 **openid**，即 `_openid` 字段）。

**设置管理员**（云开发控制台 → 数据库 → `members` → 编辑对应记录）：

```json
"memberStatus": "approved",
"isAdmin": true
```

已登录的管理员在 **用户页** 底部会看到「管理员 · 打卡导出」卡片（位于个人打卡统计下方）：

1. 选择日期范围（默认近 7 天）
2. 点击「导出并打开 Excel」
3. 云函数 `admin.exportCheckIns` 汇总 `check_ins` 并生成 `.xlsx`，上传云存储后由小程序 `wx.openDocument` 打开

Excel 为**矩阵格式**：列为队员实名，前几行为微信昵称/队员身份，之后每行一天；未打卡单元格为空（同一天同一姓名多次打卡会合并，与统计逻辑一致）。

**部署**：右键 `cloudfunctions/admin` → **上传并部署：云端安装依赖**（依赖 `xlsx`）。

审核后台（审批 pending 申请）尚未实现；除导出外仍可在控制台手动改 `memberStatus`。

### 部署与验证清单

- [ ] `cloudfunctions` 已绑定云环境
- [ ] `auth` / `member` / `day` / **`admin`** 已上传部署
- [ ] 三集合已创建，索引与权限已配置
- [ ] `app.ts` 环境 ID 正确
- [ ] 提交申请 → 控制台改 `approved` → 首页可读写接龙/打卡

### 提交审核失败排查

点击「提交审核」后若失败，请打开开发者工具 **Console** 查看 `submitApplication failed` 后的具体报错；页面上也会显示红色 `submitError` 文案。

| 现象 / 报错关键词 | 常见原因 | 处理 |
|-------------------|----------|------|
| `FunctionName parameter could not be found` / 云函数无返回 | `auth` 未部署 | 右键 `cloudfunctions/auth` → **上传并部署：云端安装依赖** |
| `cloud init` / 环境错误 | 云环境未绑定或 ID 不一致 | 右键 `cloudfunctions` 选环境；核对 `app.ts` 的 `CLOUD_ENV_ID` |
| `头像上传失败` | 云存储未开通或权限异常 | 云开发控制台 → 存储 → 确认已开通；重新编译 |
| `collection not exists` / 数据库 | 无 `members` 集合 | 控制台 → 数据库 → 新建集合 `members` |
| `permission denied` | 集合权限阻止云函数写入 | 权限设为「所有用户不可读写」（云函数仍可写） |
| 提交后状态仍为申请表单 | 旧版 auth 未写 `_openid` | 重新部署 auth；删除错误 members 记录后重试 |

**按钮底部闪烁**：多为 `loading` 状态切换 + 旧逻辑把 `error` 设为非空后整页切到「重试」区块；现已改为表单内 `submitError`，失败时保留已填内容。

**云函数日志**：云开发控制台 → 云函数 → `auth` → 日志，可看到 `apply` 的数据库报错详情。

---

## 首页（home）设计说明

首页展示**团队日程**：按日期折叠列出接龙与打卡。用户可在**今天及过去若干天**内新建或编辑记录（便于补登前几天）。

### 页面布局

- 顶部：自定义 `navigation-bar`
- 主体：可滚动日期列表，从新到旧排列
- 每天可展开/收起；**今天默认展开**，其余默认收起
- 展开后分两块：**接龙**、**打卡**
- 底部 tabBar 占位，避免内容被遮挡

### 日期列表规则

- 显示窗口：**今天起往前 7 天**（`DEFAULT_PAST_DAYS_COUNT = 6`，可在 `utils/dayList.ts` 调整）
- **无论当天是否有记录，都会显示该日期**（空日也可新建接龙/打卡）
- 数据来自 `services/day.ts` → `fetchDayDataset()`，云函数聚合为 `DayDataset`（`YYYY-MM-DD` → 当日接龙与打卡），再经 `buildDateListFromDataset` 生成 `dateList`

### 展示格式

**接龙**（每条 entry 一行训练描述 + 多个参与者）：

```
【五四操场 1k*3@330】张三 李四
【绕校园 10k@400】（暂无人）
```

**打卡**（按条编号，每人可有多项运动）：

```
1. 张三 强度跑 1k*5@330
2. 李四 力量训练 40min
```

---

## 数据模型

### 接龙 `RelayEntry`

| 字段 | 说明 |
|------|------|
| `entryId` | 接龙条目唯一 id |
| `training` | 训练描述，如 `五四操场 1k*3@330` |
| `creatorOpenId` | 创建该 entry 的用户 |
| `participants` | 参与者列表 |

### 参与者 `RelayParticipant`

| 字段 | 说明 |
|------|------|
| `participantId` | 参与记录唯一 id |
| `openId` | 对应用户（权限判断依据） |
| `displayName` | 展示用名字（可自定义，不必与微信昵称相同） |
| `note` | 可选注释 |

### 打卡 `CheckIn`

| 字段 | 说明 |
|------|------|
| `checkId` | 打卡记录唯一 id |
| `openId` | 提交者 |
| `displayName` | 展示用名字 |
| `training` | `Training[]`，每项含 `activityId`（项目）与 `intensity`（强度） |

---

## 接龙：操作与逻辑

所有接龙编辑通过**统一弹窗**完成（`modalType` 区分场景）。权限以 `openId` 为准，不以 `displayName` 为准。提交后调用 `day` 云函数，成功则 `initDateList()` 刷新列表。

### 新建接龙（`+ 参与` → `createRelay`）

- **入口**：某天接龙区「+ 参与」
- **表单**：训练内容（必填）、名字（可选，默认预填用户昵称）、注释（可选，仅在与名字一并填写时写入参与记录）
- **提交结果**：
  - 新建一条 `RelayEntry`，`creatorOpenId` = 当前用户 `openId`
  - 若填写了名字 → 创建者同时成为首个 `participant`
  - 若未填名字 → `participants` 为空，创建者可之后通过「加入」或「编辑」自行加入

### 加入已有接龙（`加入` → `joinRelay`）

- **入口**：某条 entry 下的「加入」
- **表单**：名字（必填）、注释（可选）
- **约束**：
  - 同一用户在同一 entry 中**只能有一条**参与记录
  - 可加入**多个不同** entry
- **异常**：entry 已被删除 → 提示「该接龙已被删除」并关闭弹窗（前端预检 + 云函数二次校验）

### 编辑自己的参与（`编辑` → `editParticipant`）

- **入口**：仅当 `participant.openId === currentOpenId` 时显示「编辑」
- **表单**：预填当前名字与注释
- **提交结果**：
  - 名字非空 → 更新 `displayName` / `note`
  - **名字留空并确定 → 视为退出该 entry**（删除自己的 `participant` 记录，不删整条 entry）

### 管理接龙（`管理` → `manageRelay`）

- **入口**：仅 entry **创建者**（`creatorOpenId === currentOpenId`）可见
- **表单**：预填 `training`
- **提交结果**：
  - 训练内容非空 → 仅更新该 entry 的 `training`
  - **训练内容留空并确定 → 二次确认后删除整条 entry**（含其下所有参与者）

### 接龙权限小结

| 操作 | 谁可以 |
|------|--------|
| 新建 entry | 已 approved 的任何人 |
| 加入 entry | 已 approved 的任何人（未在该 entry 中重复加入） |
| 编辑参与（名字/注释） | 仅该条 `participant` 的 `openId` 本人 |
| 退出接龙 | 本人（编辑时名字留空） |
| 改训练描述 / 删整条 entry | 仅 `creatorOpenId` |

---

## 打卡：操作与逻辑

提交后调用 `day` 云函数，成功则 `initDateList()` 刷新列表。

### 新建打卡（`+ 打卡` → `createCheck`）

- **入口**：某天打卡区「+ 打卡」
- **表单**：
  - 名字（必填，默认预填）
  - 训练记录：至少一行 `activityId` + `intensity`，可点「+ 添加」增加多行
- **提交结果**：新增一条 `CheckIn`；同一用户**可多次打卡**（多条 `checkId`）

### 编辑打卡（`编辑` → `editCheck`）

- **入口**：仅当 `check.openId === currentOpenId` 时显示
- **表单**：预填名字与全部训练行
- **提交结果**：
  - 名字非空且至少一条有效训练 → 更新该条打卡
  - **名字留空且所有训练行均为空 → 二次确认后删除本条打卡**
  - 仅名字空或仅训练全空 → 提示补全，不提交

### 训练行处理

- 提交前 `normalizeTrainingPairs`：去掉首尾空格，过滤掉 `activityId` 与 `intensity` 均为空的行
- 弹窗内可删行；删至最后一行时保留一个空行供填写

---

## 弹窗系统（实现要点）

`home.ts` 用一套状态驱动所有编辑：

| `data` 字段 | 用途 |
|-------------|------|
| `modalVisible` | 是否显示 |
| `modalType` | 场景：`createRelay` / `joinRelay` / `editParticipant` / `manageRelay` / `createCheck` / `editCheck` |
| `modalTitle` | 标题 |
| `modalContext` | `date`，及可选 `entryId` / `participantId` / `checkId` |
| `modalForm` | 表单：`training`、`displayName`、`note`、`trainingPairs` |

打开：`openModal`；关闭：`closeModal` / 点遮罩 `closeModalTap`。  
确认：`submitModal` → 按 `modalType` 分发到对应 `submit*` 方法 → 调云函数 → `initDateList()` 刷新（保留各日 `expanded` 状态）。

---

## 当前实现状态与后续

| 项目 | 状态 |
|------|------|
| 首页 UI、折叠、弹窗 | 已实现 |
| 接龙/打卡云端增删改 | 已实现（`day` 云函数 + `services/day.ts`） |
| 用户身份 / openId | 已实现（云函数 `OPENID` + `globalData`） |
| 准入 / 申请 / 会话 | 已实现（`auth` 云函数 + 云数据库 `members`） |
| 队员档案 role / joinDate | 已实现（`member` 云函数；审核时控制台写入） |
| 服务端权限校验 | 已实现（云函数内 `requireApproved` 及业务 openId 校验） |
| 多人实时同步 | **未实现**（可用数据库 `.watch()` 扩展） |
| 管理员审核后台 | **未实现**（开发期控制台手改 `memberStatus`） |
| entry 已删时他人仍操作 | 前端 join 预检 + 云函数返回错误 + 刷新列表 |

---

## 其他规划功能

0. ~~申请进入 boya 助手~~（前端 + 云函数已就绪；缺审核后台）  
1. 每日打卡提醒  
2. 用户身份：预备队员 / 正式队员，满足要求开放转正申请  
3. （待补充）

---

## 成员准入（auth）设计说明

小程序仅对特定队员开放。未通过审核的用户只能看到准入页，无法使用底部 tab 的首页、活动、用户内容。

### 相关文件

```
/miniprogram
|-- models/auth.ts
|-- models/user.ts
|-- services/auth.ts         # callCloud → auth 云函数
|-- services/cloud.ts
|-- utils/authGuard.ts
|-- pages/auth/

/cloudfunctions/auth/
|-- index.js
|-- package.json
```

`app.json` 中 **`pages/auth/auth` 位于 `pages` 数组首位**，作为小程序启动页；三个 tab 页不变。

### 启动与全局状态

`app.ts` 在 `onLaunch` 时 `wx.cloud.init`，并调用 `ensureAuthSession()`：

1. `wx.login` 取得临时 `code`（触发登录流程）
2. `services/auth.ts` → `bootstrapSession` → `auth` 云函数 `bootstrap`
3. 云函数以 `OPENID` 查 `members`，组装 `AuthSession`
4. 结果写入 `globalData`：`openId`、`sessionToken`、`memberStatus`、`profile`

| `globalData` 字段 | 说明 |
|-------------------|------|
| `openId` | 微信用户唯一标识（云函数上下文） |
| `sessionToken` | 当前等同 `openId` 占位；鉴权靠微信身份 |
| `memberStatus` | 准入状态，见下表 |
| `profile` | `MemberPublicInfo`：准入时收集的 `nickName`、`avatarUrl`、`displayName` |
| `authReady` | 是否已完成本次 bootstrap |

### 成员状态 `MemberStatus`

| 状态 | 含义 | 准入页展示 |
|------|------|------------|
| `none` | 从未申请（`members` 无记录） | 申请表单 |
| `pending` | 已提交，待管理员审核 | 「审核中」+「刷新审核状态」 |
| `approved` | 已通过 | 自动 `switchTab` 进入首页 |
| `rejected` | 未通过 | 「未通过」+「重新申请」 |

### 申请流程（`memberStatus === 'none'`）

- **微信头像**：`open-type="chooseAvatar"` 授权
- **微信昵称**：`input type="nickname"`
- **实名 `displayName`**：必填，供管理员核对；后续可与打卡统计绑定
- **提交**：`submitApplication` → 头像上传云存储 → `auth` 云函数 `apply` → 写入 `members`，状态 `pending`

### tab 页守卫

`home` / `activities` / `user` 在 `onShow` 中调用 `ensureApproved()`：

- `memberStatus !== 'approved'` → `wx.redirectTo('/pages/auth/auth')`
- 通过后才加载各页业务数据（如 home 的 `initDateList`、`refreshMemberProfile`）

未审核用户停留在准入页时**不显示 tabBar**（非 tab 页）；若通过历史等方式进入 tab 页，守卫会拦回。

**安全**：准入判断与所有业务云函数均须在服务端以 `OPENID` + `memberStatus === 'approved'` 校验；前端守卫仅为 UX。

---

## 用户身份：字段分工与类型整合

auth 准入与用户页曾分别维护 `AuthProfile`、`WechatProfile`、`UserMemberProfile` 等重叠结构；现已统一为**一套字段、分层类型**，避免同一含义多个名字。

### 三个核心字段（语义分工）

| 字段 | 含义 | 何时收集 | 主要用途 |
|------|------|----------|----------|
| **`openId`** | 微信账号唯一 id | 云函数 `getWXContext()` | 权限判断、后台关联；**不在 UI 中编辑** |
| **`nickName` + `avatarUrl`** | 微信昵称与头像 | 准入页注册/申请时 | 用户页资料展示；管理员审核参考 |
| **`displayName`** | 实名 | 准入页申请时必填 | 接龙/打卡展示名；**打卡统计聚合键**（与 `openId` 无关） |

三者不可混用：`nickName` 是社交昵称，`displayName` 是队内实名；打卡统计只认 `displayName`，接龙/打卡编辑权限只认 `openId`。

### 类型层次（`models/user.ts` / `models/auth.ts`）

```
MemberPublicInfo          AuthApplication ─┐
{ nickName,               AuthProfile ────┼─ 同构 alias，准入申请与会话 profile
  avatarUrl,                              │
  displayName }                           │
        │                                 │
        └──────────► MemberProfile        │
                     { ...PublicInfo,    │
                       openId,            │
                       role,              │
                       joinDate }         │
                     完整队员档案（云数据库 members / member 云函数）
```

| 类型 | 定义位置 | 说明 |
|------|----------|------|
| `MemberPublicInfo` | `models/user.ts` | 展示用三元组，**唯一**定义 `nickName` / `avatarUrl` / `displayName` 的组合 |
| `AuthApplication` | `models/auth.ts` | `= MemberPublicInfo`；提交准入申请的 payload |
| `AuthProfile` | `models/auth.ts` | `= MemberPublicInfo`；`AuthSession.profile` / `globalData.profile` 的类型 |
| `MemberProfile` | `models/user.ts` | `MemberPublicInfo` + `openId` + `role` + `joinDate` |
| ~~`WechatProfile`~~ | （已删除） | 原用户页单独 storage 的头像昵称，与准入重复 |
| `UserMemberProfile` | `models/user.ts` | 已 `@deprecated`，alias 为 `MemberProfile` |

### 数据流与统一读取

1. **准入申请**（`pages/auth`）→ `submitApplication` → 云存储 + `members` 集合
2. **登录 bootstrap** → `AuthSession` 带回 `openId`、`memberStatus`、`profile?`
3. **业务页读取** → `utils/memberProfile.ts`：
   - `refreshMemberProfile()`：`member` 云函数拉 `role`、`joinDate` 等
   - `getCurrentMemberProfile()`：合并 `globalData.profile` 与缓存档案

| 消费方 | 读取方式 |
|--------|----------|
| 用户页头像 / 微信昵称 | `getCurrentMemberProfile()` → `avatarUrl`、`nickName` |
| 用户页打卡统计 | `getCurrentMemberProfile()` → `displayName` |
| 首页接龙/打卡默认名字 | `getCurrentMemberProfile()` → `displayName` |
| 接龙/打卡编辑权限 | `globalData.openId` |

---

## 用户页（user）设计说明

用户 tab 展示**个人资料**与**打卡统计**，整体为可滚动页面。

### 页面布局

- 顶部：自定义 `navigation-bar`（标题「我的」）
- **资料区**：微信头像、微信昵称、身份标签
- **打卡统计区**：日期范围选择、打卡次数、打卡明细表
- 底部 tabBar 占位

### 资料区

- **微信头像 / 昵称**：只读展示，来自 `getCurrentMemberProfile()`（session + 云数据库）
- **身份标签**：「正式队员」/「预备队员」；`role` 来自 `members` 集合

### 打卡统计

**日期范围**

- 顶部两个日期 `picker`（起 / 止），可滑动选择
- 可选范围：**入群日**（`joinDate`，来自 `members`）～**今天**
- 快捷：「近 7 天」「全部」

**打卡次数**

- 显示所选时段内、该用户 **`displayName` 对应的不重复打卡天数**
- 数据来源：`fetchDayDatasetRange()` + `utils/checkinStats.ts`

**打卡明细表**

| 列 | 内容 |
|----|------|
| 日期 | 该时段内有过打卡的日期（新→旧） |
| 打卡内容 | 当日训练合并文本，如 `强度跑 1k*3@330 素质 40min` |

### 打卡统计规则

- 统计与 **`displayName`（实名）** 绑定，与提交打卡的 `openId` 无关
- 假定每个用户有 `openId`（微信账号）和 `displayName`（实名）；不论哪条 `openId` 编辑，均计入对应 `displayName`
- **同一 `displayName` 同一天多次打卡，仍计 1 次**；明细中合并当日全部训练项

训练项格式化见 `utils/checkinFormat.ts`（`activityId` + 空格 + `intensity`，多项空格连接）。

### 相关文件

```
/miniprogram
|-- models/user.ts
|-- services/day.ts          # fetchDayDatasetRange
|-- services/member.ts
|-- utils/memberProfile.ts
|-- utils/checkinFormat.ts
|-- utils/checkinStats.ts    # collectCheckInsForDisplayName 可继续复用
|-- pages/user/
```

---

## 准入与用户：当前实现状态

| 项目 | 状态 |
|------|------|
| 准入页 UI、申请 / 待审 / 拒绝 | 已实现（云数据库 `members`） |
| 启动登录、`globalData` 会话 | 已实现（`auth` 云函数 + 真实 `OPENID`） |
| tab 页 `ensureApproved` 守卫 | 已实现 |
| home / user 经 `getCurrentMemberProfile()` 读档案 | 已实现 |
| 用户页展示准入时收集的头像与微信昵称 | 已实现（只读，无二次授权） |
| 接龙/打卡持久化 | 已实现（`relay_entries` / `check_ins`） |
| 打卡统计 UI、按 `displayName` 去重 | 已实现（云端数据） |
| 身份类型整合（MemberPublicInfo / AuthProfile 等） | 已实现 |
| 云函数内业务权限校验 | 已实现 |
| 管理员审核后台 | **未实现**（控制台手动改 `memberStatus`） |
| 多人实时同步 | **未实现** |
