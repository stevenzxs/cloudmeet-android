# CloudMeet Android Keychain TurboModule 修复设计

## 意图

修复 CloudMeet Android 1.0.3 登录门控启动时因 `RNKeychainManager` 未注册而崩溃的问题，使未登录用户能看到登录页，并继续使用安全存储恢复移动会话。

## 根因与证据

`react-native-keychain` 11.0.0 的 `KeychainPackage` 将 `RNKeychainManager` 声明为 Java TurboModule。Release APK 含有 Keychain 类，CI 也执行了依赖构建，但 `ReactHostHolder.getReactNativePackages()` 手工维护的包列表没有 `new com.oblador.keychain.KeychainPackage()`。运行时通过包列表发现 Java TurboModule，因此 C++ autolinking provider 并不能代替该 Java 包的注册。设备日志记录到 `RNKeychainManager could not be found`，随后登录门控在调用 `restoreSession` 时崩溃。

## 方案

1. **推荐：最小注册修复。** 将 `KeychainPackage` 加入 `ReactHostHolder.getReactNativePackages()`，并增加回归检查，确认关键认证 TurboModule 在包列表中注册。保留当前 SDK 手工包列表和其余模块行为。
2. **改为全量生成 ReactPackage 列表。** 降低未来手工遗漏概率，但涉及包生成方式、特殊 libre 模块和既有自定义包，改动及回归范围显著扩大；本次不采用。

## 目标与非目标

- 目标：启动时能解析 `RNKeychainManager`；未登录门控正常显示；Keychain 会话读写能力可供登录流程使用。
- 非目标：更换 Keychain 库、重构所有 Android 包注册、调整登录界面或主题、触发 GitHub 发布。

## 约束与验证

- 只改动必要的 Android SDK 包注册和对应测试/检查。
- 运行相关回归检查及 Android Release 构建。
- 安装测试 APK 到当前连接设备，验证应用启动后出现登录页且不再出现 `RNKeychainManager` 缺失异常。
- 不覆盖已发布的 1.0.3 Release；是否发布修复版本另行处理。

## 留给实施者的决定

按现有包列表格式新增 Keychain 包；测试应使用仓库现有可持续运行的静态/单元验证方式，避免要求 CI 连接实体设备。设备验证作为构建后的人工/本地集成检查。
