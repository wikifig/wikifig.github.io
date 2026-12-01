# WikiFig

根目录的 `index.html` 发布为网站首页，配套样式、地球动画、卫星影像和翻译放在 `pages/home/`。新增教程时，将正文放在 `tutorials/<主题名>/index.html`，该篇专用图片和脚本放在同一目录。读者可通过 `/tutorials/<主题名>/` 直接访问。

地球纹理使用 NASA Goddard Space Flight Center 的卫星合成影像。来源为 [NASA Earth Observatory · Blue Marble (2002)](https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/)。

首页的翻译随站点静态发布在 `pages/home/languages.json`。初稿使用 Google 翻译，部分界面文案已人工调整。语言自称优先使用浏览器的 Intl 数据，备用名称参考 [Wikimedia language-data](https://github.com/wikimedia/language-data)。添加译文时按现有条目填写全部字段。
