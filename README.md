# WikiFig

根目录的 `index.html` 发布为网站首页，配套样式、地球动画、卫星影像和翻译放在 `pages/home/`。新增教程时，将正文放在 `tutorials/<主题名>/index.html`，该篇专用图片和脚本放在同一目录。读者可通过 `/tutorials/<主题名>/` 直接访问。

地球纹理使用 NASA Goddard Space Flight Center 的卫星合成影像。来源为 [NASA Earth Observatory · Blue Marble (2002)](https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/)。

首页的翻译随站点静态发布在 `pages/home/languages.json`。初稿使用 Google 翻译，部分界面文案已人工调整。语言自称优先使用浏览器的 Intl 数据，备用名称参考 [Wikimedia language-data](https://github.com/wikimedia/language-data)。添加译文时按现有条目填写全部字段。

## W3School 图解课程

HTML 课程顺序、入门实验与测验在 `w3school/courses/html/course.json`。分主题的图解、示例源码与参考链接按章放在同目录的 `atlas/`，正文译文放在 `locales/`。中文和英文是原创稿，其他版本主要来自机器翻译。代码关键字和示例中的手册名称保留原文。选题参考 [W3Schools HTML 教程](https://www.w3schools.com/html/default.asp)。

修改课程源文件后执行 `python3 w3school/build.py`，将生成的静态页面和源文件一起发布。课程入口 `/w3school/html/` 沿用站点语言，分享 `/w3school/zh-Hans/html/dom-tree/` 则直接打开简体中文的 DOM 树课。所有课程使用 `shared/i18n/` 中的语言选择器。

项目主页 `/w3school/` 读取 `w3school/courses/*/course.json` 生成课程卡片，课时数由清单计算。规划中的课程只在 `w3school/catalog/planned.json` 登记名称；同名课程发布后，构建会自动把它从规划区移到可学习的课程列表。总览文案在 `w3school/catalog/languages.json`，与各门课程的正文分别维护。

C、C++、Go 和 Rust 课程分别维护在 `w3school/courses/c/`、`cpp/`、`go/` 和 `rust/`。各自的 `course.json` 保存中英文讲解、可运行的完整程序、样例输入输出和逐步状态。每一步的 `at` 对应源码中的表达式，`cells` 记录该步完成时的值。其他语言的静态译文在同目录的 `locales/`，包括课程简介、章节标题和逐步讲解。运行同一条构建命令即可更新课程页及可下载源码。安装 C17、C++17 编译器、Go 1.21 或更高版本以及支持 2024 edition 的 Rust 工具链后，可执行 `python3 w3school/check_programs.py` 逐例核对输出。

目录中的九门课程均提供语言菜单中 250 个语言选项的静态正文。新增译文主要使用机器翻译；示例源码、命令和程序输出沿用原文。语言菜单可以在同一课时内切换版本。

课程目录按 `course.json` 的 `category` 分组，`symbol` 和 `terms` 分别设置图标文字与知识点。新增分类的名称放在 `w3school/catalog/subjects.json`。Kubernetes 课程使用 `diagram` 格式，每个步骤包含讲解、资源关系图和示例，实操清单位于 `w3school/courses/k8s/web.yaml`。

Docker 课程的练习项目位于 `w3school/courses/docker/web-lab/`。站点构建时按课程清单中的 `labFiles` 生成下载包。解压后在该目录运行 `docker compose up -d --build --wait`，浏览器可访问 `http://127.0.0.1:8080/`；运行 `docker compose run --rm reader` 可从项目网络访问同一网页。

## Games 游戏厅

游戏厅入口为 `/games/`。每款游戏使用独立目录 `games/<游戏名>/`，将入口保存为 `index.html`，图片、音频和脚本随游戏一起发布。新增游戏后，在 `games/index.html` 添加入口并补齐 `games/locale.js` 的目录文案。执行 `python3 w3school/build.py` 会将游戏子目录的入口加入站点地图。引入开源游戏时，核对代码和素材的许可，保留相应的许可证及署名。

《魔塔》入口为 `/games/magic-tower/`。楼层布局、战斗数值和道具在 `games/magic-tower/engine.js`。修改关卡后，运行 `node --test tests/magic-tower*.test.mjs`，从新存档逐层验证三色门、商店、五个守卫和最终结局。

《坦克大战》入口为 `/games/tank-battle/`。35 张地图每轮重复，下一轮提升敌军速度与增援强度。每次过关后，本机保存下一关的起点和分数。修改关卡或碰撞规则后，运行 `node --test tests/tank-battle.test.mjs`。
