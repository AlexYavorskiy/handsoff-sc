# Handsoff SC 星际公民 5.0 控制面板

[Русский](ru.md) · [English](../README.md) · [Deutsch](de.md) · **简体中文**

本项目免费且独立开发，提供本地语音控制、按飞船型号切换的按钮布局和服务器遥测功能。项目未经 RSI 或 Cloud Imperium Games 认可或支持。

[下载安卓版 APK](https://github.com/AlexYavorskiy/handsoff-sc/releases/download/v0.14.0/Handsoff-SC-0.14.0-Android.apk) · [下载 Windows 版 ZIP](https://github.com/AlexYavorskiy/handsoff-sc/releases/download/v0.14.0/Handsoff-SC-0.14.0-Windows-x64.zip) · [校验值](https://github.com/AlexYavorskiy/handsoff-sc/releases/download/v0.14.0/SHA256SUMS-0.14.0.txt) · [Crew 浏览器版](https://github.com/AlexYavorskiy/handsoff-sc/releases/download/v0.14.0/Handsoff-Crew-0.14.0.html) · [0.14.0 更新说明](https://github.com/AlexYavorskiy/handsoff-sc/releases/tag/v0.14.0)

![演示模式下的飞行面板](handsoff-zh.jpg)

## 安装前须知

这是预览版。目前已通过本地模拟服务和合成语音测试，尚未在真实游戏和实际麦克风上验证。语音识别可能出错。请先使用演示模式，执行操作后查看驾驶舱中的实际状态。

- 安卓需要 Android 9 或更高版本及最新的 Android System WebView。下载并安装已签名的 APK。
- Windows 10/11 x64 需要 .NET Framework 4.8 和 [WebView2 Runtime](https://developer.microsoft.com/en-us/microsoft-edge/webview2/)。核对校验值后解压整个 ZIP，运行 `Handsoff SC.exe`。EXE 未使用 Authenticode 签名。已包含 Java，无需手机。

首次启动时选择简体中文，界面和普通话语音识别将同时切换。以后可以在连接设置中的 Language 选项更改语言，更改后需要重新连接。

## 免提模式和自定义指令

在演示模式中点击麦克风，选择**免提**并允许使用麦克风。图标变绿后说**“向量，开灯”**。等处理结束后再说下一句。此时仍可使用按钮和查看遥测数据。单次指令无需唤醒词。

点击飞船名称旁的铅笔，选择按钮和**语音**，分别填写开启和关闭操作的短语，无需填写“向量”，然后保存。应用会按照飞船型号自动加载布局，同一型号共用配置。不同语言的短语分别保存。演示配置与游戏配置相互独立。高风险操作需要在屏幕上确认。

再次点击麦克风可停止录音。Windows 使用系统默认麦克风，窗口最小化后仍可使用，点击通知区域的应用图标即可停止。安卓应用进入后台时会停止录音并断开连接。更换飞船、离开驾驶席或断开连接也会停止免提模式。

## 连接游戏

在游戏中打开 **Options → Comms, FOIP, VR & Head Tracking**，启用 **Game Telemetry**。如需查看服务器帧率、延迟和丢包率，请同时开启 **Game Telemetry Debug Info**。点击应用右上角的“演示”，输入 Game Telemetry Passphrase。请勿输入 RSI 账户密码。

- 同一电脑上的 Windows 版或安卓 USB 连接请选择 **Local Only**。使用 USB 时，在可信电脑上授权手机并执行 `adb reverse tcp:2942 tcp:2942`。结束后执行 `adb reverse --remove tcp:2942` 并关闭 USB 调试。
- 安卓 Wi-Fi 连接使用 **External** 和游戏电脑的局域网 IPv4 地址。连接码和数据以明文传输，仅在可信家庭网络中使用。请勿在路由器上转发端口，结束后恢复 **Local Only**。

请先使用只读模式。需要控制飞船时，在游戏中开启 **Game Telemetry Actions**，在应用中勾选**允许指令**，重新连接，坐上驾驶席并关闭游戏菜单。

## 将笔记本电脑作为第二控制面板

两台电脑通过网线或 Wi-Fi 连接同一可信路由器。在游戏电脑上启用 **External** 并运行 `ipconfig`，获取游戏电脑的局域网 IPv4 地址。游戏电脑无需额外软件。在笔记本电脑中选择**演示 → 局域网游戏电脑**，输入游戏电脑的 IPv4 地址和遥测连接码。连接使用明文，请勿将 2942 端口转发到互联网。结束后恢复 **Local Only**。若游戏与面板在同一台电脑，请选择**本机**。

可以使用笔记本电脑的触摸屏、鼠标和默认麦克风。面板窗口处于活动状态时，**1–9** 对应按钮编号，**F1–F5** 切换分区，**M** 打开语音或停止录音。对话框中禁用快捷键。连续驾驶操作和瞄准仍由游戏电脑控制。

## 撤离救援

在应用内打开 **船员 → 常驻房间 → 星系**，也可以直接打开[网页版地图](https://rooms-production-b6be8285.up.railway.app/)。创建常驻房间需要专用密钥。受邀成员只需链接或房间码。

免提模式下，说“全员，求救 Levski”，再说“全员，确认”即可发出撤离请求。救援者说“全员，接受撤离”，核对呼号和地点后说“全员，确认”。若有多个请求，请附上地点或呼号。地图显示“救援者 → 求救者”。到达后说“全员，救援已抵达”，放弃任务时说“全员，取消出动”并确认。求救者可以撤回报告。游戏位置只在本机显示，房间共享玩家主动报告的地点。各设备可以单独关闭语音播报。

[版本记录](../CHANGELOG.md)

## 临时房间

打开 **船员 → 创建 → 互联网**，输入呼号、选择角色并创建房间。只把八位房间码发给朋友。其他人可选 **加入 → 互联网**，也可以下载 [Crew 单文件客户端](https://github.com/AlexYavorskiy/handsoff-sc/releases/download/v0.14.0/Handsoff-Crew-0.14.0.html)，用支持 WebRTC 的浏览器打开。每个房间最多容纳 16 台设备，含房主。房主需要保持应用或浏览器标签页开启。人员到齐后，锁定房间并发起准备检查。

浏览器支持角色分配、准备检查和手动请求。使用语音需要完整应用，并在 15 秒内确认指令。船员请求由玩家执行，不会自动操作飞船。房间运行在房主的设备上。互联网模式通过 PeerJS 建立连接，WebRTC 可能使用中继，参与者也可能看到彼此的网络地址。网络限制可能导致连接失败。练习模式和局域网模式无需外部信令服务。请勿向互联网开放 2942–2944 端口，也不要分享游戏口令或配置配对码。

## 同步配置、分屏与着陆

在一台 Windows 电脑上打开 **同步配置 → 本机共享**，选择家庭网络地址，开始共享并显示配对码。仅在同一可信局域网内配对自己的设备。各机型的按键布局、名称和各语言的语音指令会同步。显示模式由每台设备单独保存。笔记本电脑可选 **仪表**，手机可选 **按键**。

打开 **着陆**（F5），查看垂直速度和最近 15 秒的高度曲线。可在演示模式中试用 **模拟下降**。语音报高使用雷达测得的离地高度，可能与起落架距平台的距离不同。数据缺失或过期时，播报会停止。下降过程由驾驶员控制。

## 隐私和支持

Telegram TinyASR 在本地处理音频。应用不保存录音、转写文本、遥测历史或连接码。游戏只接收操作标识。要删除本地配置，请清除安卓应用数据，或退出 Windows 应用并删除 `%LOCALAPPDATA%\HandsoffSC` 文件夹。请参阅[隐私说明](../PRIVACY.md)。如需帮助或有隐私问题，请使用 [Issues](https://github.com/AlexYavorskiy/handsoff-sc/issues)，请勿公开个人信息、连接码或原始遥测数据。[私下报告安全漏洞](https://github.com/AlexYavorskiy/handsoff-sc/security/advisories/new)。
