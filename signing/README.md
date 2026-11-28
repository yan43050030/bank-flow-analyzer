# 安卓签名

`debug.keystore` 是本项目固定的安装包签名（Android 调试签名格式：密码 `android`，别名 `androiddebugkey`）。
CI 打包时会用它签名，这样新安装包可以直接覆盖安装旧的，存档不丢。

不要删除或更换它：换了签名之后，已安装的 App 必须先卸载才能装新包（存档会丢）。
