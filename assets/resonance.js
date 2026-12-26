
    (function () {
      "use strict";
      /* ============================================================
         同频真人实时版（2026-12-25 公开版一比一同步个人版简单版）
         首页入口在撕包按钮正下方整条黑金玻璃横条（一句话「找个听歌
         同频的人聊聊」+ 在线人数 + 流动封面带），汇总页同款横条、
         收藏册同款按钮；匹配页一句话标题 + 5 本命卡扇 + 在线人数 +
         两大按钮上下排（金同频匹配 / 玻璃随便配一个），选本命只选
         5 位、风格自动算，等待雷达 30 秒换更快，配到共同金光，
         聊天玻璃头 + 气泡 + 歌卡 + 结束·换一个，聊过的人/改本命/
         规则/举报拉黑收右上抽屉，与个人版 res-* 同结构同文案同动态。
         2026-12-26 流畅与防护：本层拆到 assets/resonance.js 懒加载（首屏不解析）；
         对方图片默认模糊点开才看、举报八类（严重类立刻结束+拉黑+冷却）、
         稳定 clientId 记拉黑/冷却、歌卡链接只认网易云 https。
         2026-12-26 聊天再一比一同步个人版：深黑灰空间玻璃、雾面石墨银
         气泡、图片（手机相册/电脑文件/粘贴/拖放，预览压缩去定位）、
         语音（按住录 60 秒波形、上滑取消），POST /media 双入口同一
         真人池；公开版抽卡限量与访客独立存档不变。
         后端同一真人池双入口（pages.dev 优先、workers.dev 兜底，
         失败自动轮换）双通道：WebSocket 首选，1.6 秒没握手切
         HTTP 中转简单请求轮询（避 CORS 预检）。唯一差异：公开版抽卡正常限量、访客独立存档
         （口味/同频册存本机），个人版无限畅玩不带过来；匹配聊天
         本身双模式无限次、不扣抽卡次数，与个人版一致。
         ============================================================ */
      /* 双入口同一真人池：pages.dev 优先，workers.dev 兜底。
         某些网络对 workers.dev 的页面内请求（预检 / 长连接）不友好，
         直连地址却能打开，于是整页误报已断开；现在任一入口失败
         自动轮换到另一个入口重试，成功后记住能通的那个。 */
      var BACKENDS = ["udg-gacha-live.pages.dev", "udg-gacha-resonance.udg-gacha.workers.dev"];
      var backendIdx = 0;
      try {
        var savedBackend = sessionStorage.getItem("udg-live-backend");
        var savedIdx = BACKENDS.indexOf(savedBackend);
        if (savedIdx >= 0) backendIdx = savedIdx;
      } catch (e) {}
      function backendHost() { return BACKENDS[backendIdx % BACKENDS.length]; }
      function wsUrl() { return "wss://" + backendHost() + "/ws"; }
      function relayUrl() { return "https://" + backendHost() + "/relay"; }
      function rotateBackend() {
        /* 只轮换不记忆：没验证能通的入口不写进 sessionStorage，
           否则下次打开先撞坏入口；成功后 pollRelay 才记住能通的那个。 */
        backendIdx = (backendIdx + 1) % BACKENDS.length;
      }
      /* 连接诊断：不占版面，控制台 / 徽章悬停可见，
         再报断连时一眼看出卡在哪个入口、哪条通道。 */
      var connDiag = { host: backendHost(), transport: "ws", status: "connecting",
                       failures: 0, lastOkAt: 0, lastError: "", online: null };
      try { window.__UDG_CONN_DIAG__ = connDiag; } catch (e) {}
      function diagSync(transport, err) {
        connDiag.host = backendHost();
        if (transport) connDiag.transport = transport;
        connDiag.status = conn.status;
        connDiag.failures = relayFailures;
        if (err !== undefined) connDiag.lastError = err;
        connDiag.online = conn.presence ? conn.presence.online : null;
      }
      var TASTE_KEY = "udg-live-taste-v1", BOOK_KEY = "udg-live-book-v1";

      var ZH = {
        title: "同频", sub: "SAME FREQUENCY", tagline: "听歌 · 抽卡 · 遇同频",
        back: "返回", prototype: "真人实时 · 配到的是真人",
        entryTitle: "找个听歌同频的人聊聊", entrySummaryTitle: "找个听歌同频的人聊聊",
        entrySubNew: "先选你最喜欢的 5 位，就能开始",
        entrySubReady: "聊聊本命，聊聊最近单曲循环的歌。",
        entryBadge: "无限次",
        demoBadge: "真人实时",
        connConnecting: "连接中…", connOnline: "真人实时", connOffline: "已断开 · 重连中",
        liveOnline: "在线", liveMatching: "匹配中",
        liveTitle: "实时在线", livePeopleOnline: "人在线",
        liveBrowsing: "正在抽卡 / 听歌", liveWaiting: "等待匹配", liveChatting: "正在聊天",
        livePeopleUnit: "人", livePairsUnit: "对",
        liveQueueSplit: (same, random) => `同频 ${same} · 随机 ${random}`,
        liveQueueSamePre: "同频队列 ", liveQueueSamePost: " 人等待",
        liveQueueRandomPre: "随机队列 ", liveQueueRandomPost: " 人等待",
        liveNote: "真人实时人数 · 只显示人数，不显示是谁",
        searchingSame: "正在同频匹配",
        searchingRandom: "正在随便配一个",
        searchingSub: "共同本命优先，配到就亮名。",
        searchingRandomSub: "任何风格，配到就聊。",
        searchingQueue: (same, random) => `同频队列 ${same} 人 · 随机队列 ${random} 人（含你）`,
        searchingOnline: (online) => `现在全站在线 ${online} 人`,
        searchingWaited: (sec) => `已等待 ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`,
        searchingHonest: "现在人少，换随便配更快",
        searchingOffline: "和真人池的连接断了，正在重连，连上会自动继续排队。",
        searchingCancel: "取消",
        revealKicker: "匹配成功",
        peerFavLabel: "对方的本命 · 5 张",
        chatEmpty: (name) => `先打个招呼，或发歌卡、图片、语音破冰。聊聊 ${name} 也不错。`,
        songMine: "我的本命 · 点一首发过去",
        songTheirs: "对方的本命 · 点一首发过去",
        peerOnline: "在线", peerTyping: "正在输入", peerUnknown: "预览 · 不是真人",
        matchTitle: "找个听歌同频的人聊聊",
        matchBody: "聊聊本命，聊聊最近单曲循环的歌。",
        step1: "选 5 位本命", step2: "同频匹配或随便配一个", step3: "聊天 · 换一个",
        step1Sub: "选 5 位本命", step2Sub: "同频共同本命优先 · 随便配任何风格",
        step3Sub: "无限次，聊完再配一个",
        sameMode: "同频匹配", sameModeSub: "共同本命优先",
        randomMode: "随便配一个", randomModeSub: "任何风格",
        needTasteFirst: "先选 5 位本命，选好就能开始",
        modeNeedTaste: "还没选本命 · 点这里先选",
        modeTitle: "选一种匹配方式", modeNote: "点一个就开始配人，配到亮名就能聊天。两种都无限次。",
        myTaste: "我的本命", editTaste: "改本命", editTasteSub: "换 5 位最喜欢的",
        tasteFav: "我的本命 · 5 张", tasteFavNote: "第 1 位最重要",
        tasteStyles: "喜欢的风格", theirStyles: "TA 喜欢的风格",
        myCardSub: "看名片和同频码", bookSub: "聊过的人都在这",
        chainSub: "和常聊的人一人接一首", rulesSub: "18+ 与安全规则",
        commonStyles: (names) => `共同风格 ${names}`,
        startMatch: "开始匹配", startChat: "开始聊天",
        gateTitle: "先选 5 位本命",
        gateBody: "选 5 位你最爱的音乐人，风格按这 5 位自动算。选好就能同频匹配或随便配一个，配到亮名就能聊，聊完换一个，无限次。",
        pickFav: "先选 5 位本命",
        unlimitedNote: "无限次匹配 · 不扣抽卡次数",
        poolNote: (online, waiting) => `真人池 · 在线 ${online} · 等待匹配 ${waiting}`,
        myCard: "我的名片", book: "聊过的人", chain: "接歌链", rulesNav: "规则",
        dkai: "与 D.KAI 的同频（预览）", dkaiNote: "创造者名片预览 · 不是真人匹配，点开看亮名效果",
        inviteTitle: "同频码 · 预览算分", inviteBody: "把你的同频码发给朋友，或粘贴朋友的同频码，直接算你们的同频档位。这是预览算分，不是真人匹配。",
        invitePaste: "粘贴朋友的同频码", inviteGo: "算同频", inviteBad: "这个同频码对不上，检查一下再粘贴。",
        copyCode: "复制我的同频码", copied: "同频码已复制，发给朋友粘贴就能算同频。",
        setupTitle: "你最喜欢哪 5 位？", setupNote: "点选 5 位，第一位最重要。风格会按这 5 位自动算，不用另外选。选好存下来，下次进来直接配。",
        pickStylesTitle: "风格自动算", pickStylesNote: "按你选的 5 位自动算，不用另外选。",
        needStyle: "选满 5 位就能开始",
        search: "搜艺人", all: "全部", ownedLit: "已收藏", notOwned: "未收藏",
        pickFavHint: "点卡片选为本命，选满 5 位；再点一次取消。",
        poolHint: "点分类标签，只看这一类音乐人；数字是这类有多少位。",
        artistPick: "点按选为本命", artistUnpick: "已选为本命，点按取消",
        stylePickOn: "已选为喜欢的风格，点按取消", stylePickOff: "点按选为喜欢的风格",
        poolChipAria: (name, n) => `${name}分类，${n} 位，点按只看这一类`,
        startChatSub: "点进去就能和 TA 聊天", settleSub: "结束这次，保存到聊过的人",
        selected: (n) => `已选 ${n} / 5`, langTag: "聊天语言", langZh: "中文", langEn: "English", langBoth: "都可以",
        ageConfirm: "我已年满 18 岁", saveCard: "就这 5 位，开始",
        needFive: (n) => n > 0 ? `还差 ${n} 位` : "选满 5 位本命",
        needAge: "勾上 18 岁确认就能开始",
        cardTitle: "你的名片好了", headliner: "头牌", savePoster: "存海报", editFav: "改本命",
        styleWeight: "风格权重",
        exampleBadge: "示例名片 · 不是真人", dkaiBadge: "D.KAI · 创造者名片（预览）", inviteBadge: "同频码名片 · 预览",
        liveBadge: "真人 · 实时聊天", liveCreatorBadge: "D.KAI · 创造者 · 真人",
        neighbor: "邻频", destiny: "天选同频",
        fogTitle: "猜猜 TA 最爱谁", fogBody: "猜不猜都行，这是可选小玩法。返回亮名就能开始聊天。",
        guessTitle: "猜一位 TA 的本命", guessRight: "猜对了。", guessWrong: (name) => `没猜中。TA 的头牌是 ${name}。`,
        revealBtn: "看看是谁", skipGuess: "不猜了，直接看",
        commonFav: "共同本命", noCommonFav: "本命没重合",
        styleNear: (pool, pct) => `${pool} 风格相似 ${pct}%`,
        commonRare: (names) => `共同稀有 ${names}`,
        scoreLine: (s) => `契合 ${s}`,
        nextPack: "换一个", connectFirst: "先接一首歌破冰（可选）", fogOptional: "雾影猜本命（可选）",
        report: "举报", block: "拉黑", blocked: "已拉黑，这次连接内不会再配到 TA。",
        reported: "举报已发送。",
        reportCats: { sexual_image: "色情图片", minor: "疑似未成年", sexual: "性骚扰", harassment: "骚扰辱骂", scam: "诈骗引流", impersonation: "冒充站长/他人", spam: "广告刷屏", other: "其他" },
        reportHint: "选一个最接近的。色情图片、疑似未成年、性骚扰、诈骗会立刻结束聊天并拉黑对方。",
        reportedSevere: "举报已发送，这次聊天已结束，对方已被拉黑并冷却。",
        imageBlurred: "对方发来一张图片", imageReveal: "点开查看",
        connectTitle: "接一首", connectBody: "起始歌卡在这里。你们各选下一首，同时亮出。",
        startCard: "起始歌卡", yourPick: "你接", theirPick: "对方接", pickNext: "选下一首",
        harmonyYes: "接得对味。接歌分拉满。", harmonyOk: "接得住。接歌分到手一半。",
        toChat: "开始聊天",
        chatTitle: "聊天", chatWindow: "真人实时聊天 · 文字、歌卡、图片和语音",
        chatRule: "不交换联系方式和外链，系统会自动拦截。对方图片默认模糊，点开才看。图片和语音 24 小时后自动过期删除。",
        chatPlaceholder: "说点什么…", send: "发送", sendSong: "发一首歌卡",
        sendSomething: "发歌卡 / 图片 / 语音",
        attach: "发图片、歌卡或语音",
        attachImage: "图片", attachImageSub: "手机相册 / 电脑文件",
        attachSongSub: "发一首本命",
        attachVoice: "语音", attachVoiceSub: "按住说话",
        imagePreviewTitle: "发送这张图片？",
        imagePreviewNote: (kb) => `已压缩到 ${kb} KB · 定位信息已去除`,
        sendImage: "发送图片", cancel: "取消", close: "关闭",
        imageAlt: "聊天图片", viewImage: "点开看大图", saveImage: "保存图片",
        imageExpired: "图片已过期或加载失败",
        voiceLabel: (sec) => `语音 ${sec} 秒`,
        voicePlay: "播放语音", voicePause: "暂停语音",
        voiceBad: "语音播放失败，可能已过期。",
        holdToTalk: "按住说话", recording: "正在录音",
        releaseToSend: "松开发送 · 上滑取消", releaseCancel: "松开取消",
        tapToSend: "轻点麦克风发送",
        micWaiting: "等待麦克风授权…",
        micDenied: "麦克风没打开。去浏览器设置允许麦克风，再按住说话。",
        micUnsupported: "这个浏览器不支持录音，换 Safari / Chrome 试试。",
        voiceTooShort: "太短了，按住多说一会儿。",
        mediaSending: "发送中…", mediaSent: "已送达",
        mediaUnconfirmed: "未确认送达", mediaFailed: "没发出去", mediaRetry: "重试",
        mediaNotOpen: "图片和语音后台还没开通，先发文字和歌卡。",
        mediaBusy: "上一条还在发，等它确认再发下一条。",
        mediaTooLarge: "这条太大了，没发出去。", mediaQuota: "发太多了，歇一会儿再发。",
        imageBad: "这张图打不开，换一张 JPG / PNG 试试。",
        dropImage: "松开发送图片",
        contactBlocked: "先在这里聊，联系方式和外链先拦下了。",
        exampleReplyTag: "预览演示回复",
        settleBtn: "结束聊天（保存）",
        endAndAgain: "结束 · 换一个",
        settleTitle: "这次聊天结束了",
        settleBody: "这次匹配已保存到聊过的人。想继续就换一个，无限次。",
        peerEnded: "对方结束了这次聊天。",
        peerLeft: "对方断线离开了。",
        peerBlockedEnd: "这次聊天已结束。",
        connectFirstLive: "正在连接真人池，连上再匹配。",
        offlineFirst: "和真人池断开连接了，正在重连，稍等一下再匹配。",
        rateLimited: "发太快了，慢一点。",
        sensitiveBlocked: "这条内容被拦下了，换个说法。",
        partnerGone: "对方已经离开了。",
        needAgeLive: "先选 5 位本命并确认 18 岁，才能开始匹配。",
        selfDisconnected: "你和真人池的连接断了，这次聊天结束了。",
        settleStats: (seconds, messages) =>
          `聊了 ${Math.floor(seconds / 60)} 分 ${seconds % 60} 秒 · 共 ${messages} 条消息`,
        again: "换一个", backHome: "回首页", viewBook: "看聊过的人",
        bookEmpty: "还没聊过谁。开始匹配，聊完保存，TA 就住进这里。",
        regular: "常聊接歌链",
        chainTitle: "常聊 · 接歌链", chainEmpty: "还没有常聊对象。匹配聊天并保存后，从「聊过的人」进来接歌。",
        chainNote: "一人接一首，链越长，卡面材质越升级。可导出到 DJ 接歌空间练。",
        chainAdd: "接下一首", chainSearch: "搜艺人接歌", chainExport: "复制接歌链",
        chainCopied: "接歌链已复制，粘到 DJ 空间就能练。",
        byMe: "我接的", byThem: "对方接的",
        rulesTitle: "同频规则",
        rules: [
          "只看口味：名片不显示性别，不设性别筛选。年满 18 岁才能进同频，未满 18 岁请不要使用匹配聊天。",
          "好好聊天：不骚扰、不辱骂、不发色情内容，不做违法的事，不诈骗、不打广告、不引流到站外。对方说停，就停。",
          "保护自己：不要发手机号、微信、住址、学校/公司、证件、银行卡等隐私，也不要向陌生人转账或点陌生链接。联系方式和外链会被系统拦下，这是为了护着你。",
          "同频匹配和随便配一个配到的都是真人。D.KAI 名片与同频码只是明确标注的预览，不进真人池，也不会冒充真人。",
          "算分：共同本命稀有加权 50 + 风格相似 25 + 共同稀有 15 + 接歌 10。冷门本命撞上分量最重，热门本命只给低分。首次匹配接歌未计，前三项按 90 折算到 100 定档，接歌后按满分 100 重算。收藏不进计算，只认本命五位。",
          "同频匹配按你的 5 位本命优先配共同本命多的人，风格按本命自动算；随便配一个不看风格，任何风格都可能配到。本命存档复用，随时可改。",
          "在线人数是真实聚合（全站在线 / 两队列等待 / 正在聊天对数），只显示人数，不显示谁在线、不显示位置。没人时就诚实显示等待。",
          "匹配聊天无限制次数：不扣抽卡次数，聊完点「结束 · 换一个」按当前方式立刻配下一位，无限循环。",
          "聊天可发文字、站内歌卡、图片和语音（语音最长 60 秒）。图片发送前会预览、压缩并去除定位信息；图片和语音只临时保存，24 小时后自动过期删除。举报时引用的文字、图片或语音证据会保留 30 天，方便核查。",
          "对方发来的图片默认是模糊的，你点开才看。不想看就别点，直接举报或拉黑。",
          "不舒服就走：点聊天右上角「···」可以举报或拉黑，图片和语音也能一起举报。举报分八类：色情图片 / 疑似未成年 / 性骚扰 / 骚扰辱骂 / 诈骗引流 / 冒充站长或他人 / 广告刷屏 / 其他；色情图片、疑似未成年、性骚扰、诈骗会立刻结束聊天并拉黑对方，对方会被冷却一段时间不能匹配。举报和拉黑不会通知对方是谁做的。",
          "退出永远体面：点「结束 · 换一个」对方只看到聊天结束，不会知道你去配了谁。",
        ],
        langName: { zh: "中文", en: "English", both: "中英都可以" },
        tierSuffix: "同频",
        onlineNow: (n) => `在线 ${n} 人`,
        waitingNow: (n) => `现在 ${n} 人等`,
        myFavLabel: "我的本命 · 5 张",
        heroLine1: "找个听歌", heroLine2a: "同频", heroLine2b: "的人聊聊",
        moreMenu: "更多：举报、拉黑",
        youBothLike: "你们都喜欢",
        styleClose: "你们的风格很接近",
        noPressure: "聊不来也没关系，随时换一个。",
        firstInLine: "你排第 1 位，有人来立刻配",
        switchFaster: "换随便配，更快", switchSame: "换同频匹配试试",
        morePlay: "更多玩法",
        chatAbout: (name) => `聊聊 ${name} 吧`,
        posterNote: "同频名片海报。存进相册，发给朋友扫同频码算档位。",
        matchPosterNote: "同频卡海报。存进相册，留住这一频。",
        loading: "同频…",
        saveFailed: "名片没存上，再试一次。",
        packFailed: "匹配没成功，再试一次。",
        notChatting: "这段聊天已经结束了。",
        liveError: "真人池出了点问题，再试一次。",
        msgSending: "发送中…", msgFailed: "没发出去 · 点这里重试",
        msgBlocked: "被拦下了 · 点这里改一下再发",
        newMessages: (n) => `${n} 条新消息 ↓`,
        unread: (n) => `对方已经发了 ${n} 条，点进去看`,
        removeBook: "移除", removedBook: "已从聊过的人里移除。",
        queueTimeout: "排队太久了，先回去逛逛，人多再来配。",
        badSong: "这首歌卡没发出去，换一首试试。",
      };
      var EN = {
        title: "同频", sub: "SAME FREQUENCY", tagline: "LISTEN · PULL · RESONATE",
        back: "Back", prototype: "Live · you match real people",
        entryTitle: "Find someone on your frequency", entrySummaryTitle: "Find someone on your frequency",
        entrySubNew: "Pick your 5 favorites first",
        entrySubReady: "Talk favorites and the song on repeat.",
        entryBadge: "Unlimited",
        demoBadge: "Live",
        connConnecting: "Connecting…", connOnline: "Live", connOffline: "Disconnected · reconnecting",
        liveOnline: "Online", liveMatching: "Matching",
        liveTitle: "Live now", livePeopleOnline: "people online",
        liveBrowsing: "Pulling / listening", liveWaiting: "Waiting to match", liveChatting: "Chatting now",
        livePeopleUnit: "", livePairsUnit: "pairs",
        liveQueueSplit: (same, random) => `Same ${same} · Random ${random}`,
        liveQueueSamePre: "", liveQueueSamePost: " waiting · same-frequency",
        liveQueueRandomPre: "", liveQueueRandomPost: " waiting · random",
        liveNote: "Real live counts · numbers only, never who",
        searchingSame: "Same-frequency matching",
        searchingRandom: "Matching anyone",
        searchingSub: "Shared favorites first — they reveal as soon as you match.",
        searchingRandomSub: "Any style — chat as soon as you match.",
        searchingQueue: (same, random) => `Same-frequency queue ${same} · Random queue ${random} (including you)`,
        searchingOnline: (online) => `${online} people online right now`,
        searchingWaited: (sec) => `Waiting ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`,
        searchingHonest: "Few people on — matching anyone is faster",
        searchingOffline: "Connection to the live pool dropped — reconnecting. You will keep your place in the queue.",
        searchingCancel: "Cancel",
        revealKicker: "Matched",
        peerFavLabel: "Their favorites · 5",
        chatEmpty: (name) => `Say hi, or break the ice with a track, image or voice note. Their headliner is ${name}.`,
        songMine: "My favorites · tap to send",
        songTheirs: "Their favorites · tap to send",
        peerOnline: "Online", peerTyping: "Typing", peerUnknown: "Preview · not a real person",
        matchTitle: "Find someone on your frequency",
        matchBody: "Talk favorites and the song on repeat.",
        step1: "Set your taste", step2: "Pick a mode", step3: "Chat · match again",
        step1Sub: "5 favorites + styles you like", step2Sub: "Same-frequency by taste · random any style",
        step3Sub: "Unlimited — match again after",
        sameMode: "Same-frequency match", sameModeSub: "Shared favorites first",
        randomMode: "Match anyone", randomModeSub: "Any style",
        needTasteFirst: "Pick 5 favorites first — then match right away",
        modeNeedTaste: "No favorites yet · tap to pick first",
        modeTitle: "Pick how to match", modeNote: "Tap one to start matching; chat as soon as they reveal. Both are unlimited.",
        myTaste: "My favorites", editTaste: "Edit favorites", editTasteSub: "Change your top 5",
        tasteFav: "My favorites · 5", tasteFavNote: "No. 1 matters most",
        tasteStyles: "Styles I like", theirStyles: "Styles they like",
        myCardSub: "Your card & frequency code", bookSub: "Everyone you've met",
        chainSub: "Trade tracks with regulars", rulesSub: "18+ and safety rules",
        commonStyles: (names) => `Shared styles ${names}`,
        startMatch: "Start matching", startChat: "Start chatting",
        gateTitle: "Pick 5 favorites first",
        gateBody: "Pick your 5 favorite artists — styles are worked out from them automatically. Then match same-frequency or anyone, chat right away, swap whenever — unlimited.",
        pickFav: "Pick 5 favorites",
        unlimitedNote: "Unlimited matches · never costs a card pull",
        poolNote: (online, waiting) => `Live pool · ${online} online · ${waiting} waiting`,
        myCard: "My card", book: "People you've met", chain: "Track chain", rulesNav: "Rules",
        dkai: "Your frequency with D.KAI (preview)", dkaiNote: "Creator card preview · not a live match — tap to see the reveal",
        inviteTitle: "Frequency code · preview score", inviteBody: "Send your code to a friend, or paste theirs to compute your tier together. This is a preview score, not a live match.",
        invitePaste: "Paste a friend's code", inviteGo: "Compute", inviteBad: "That code doesn't check out — paste it again.",
        copyCode: "Copy my code", copied: "Code copied. A friend can paste it to compute your tier.",
        setupTitle: "Who are your top 5?", setupNote: "Tap 5 artists — the first matters most. Styles are worked out from these 5 automatically. It saves, so next time you match right away.",
        pickStylesTitle: "Styles, automatically", pickStylesNote: "Worked out from your 5 — nothing extra to pick.",
        needStyle: "Pick all 5 to start",
        search: "Search artists", all: "All", ownedLit: "Collected", notOwned: "Not collected",
        pickFavHint: "Tap an artist card to make them a favorite — pick 5. Tap again to undo.",
        poolHint: "Tap a category to see only that kind of artist; the number is how many there are.",
        artistPick: "tap to pick as a favorite", artistUnpick: "picked as a favorite, tap to undo",
        stylePickOn: "picked as a style you like, tap to undo", stylePickOff: "tap to pick as a style you like",
        poolChipAria: (name, n) => `${name} category, ${n} artists, tap to see only these`,
        startChatSub: "Tap to start chatting with them", settleSub: "End this one and save it to people you've met",
        selected: (n) => `${n} / 5 chosen`, langTag: "Message language", langZh: "中文", langEn: "English", langBoth: "Either",
        ageConfirm: "I am 18 or older", saveCard: "These 5 — start",
        needFive: (n) => n > 0 ? `${n} more to pick` : "Choose all five",
        needAge: "Tick the 18+ box to start",
        cardTitle: "Your card is ready", headliner: "Headliner", savePoster: "Save poster", editFav: "Edit favorites",
        styleWeight: "Style weight",
        exampleBadge: "Example card · not a real person", dkaiBadge: "D.KAI · creator card (preview)", inviteBadge: "Frequency-code card · preview",
        liveBadge: "Real person · live chat", liveCreatorBadge: "D.KAI · creator · real person",
        neighbor: "Adjacent", destiny: "Destined",
        fogTitle: "Guess their favorite", fogBody: "Guess or don't — this is optional. Back at the reveal you can start chatting.",
        guessTitle: "Guess one of their favorites", guessRight: "Got it.", guessWrong: (name) => `Not quite. Their headliner is ${name}.`,
        revealBtn: "See who it is", skipGuess: "Skip — just show me",
        commonFav: "Shared favorite", noCommonFav: "No shared favorite",
        styleNear: (pool, pct) => `${pool} similarity ${pct}%`,
        commonRare: (names) => `Shared rare ${names}`,
        scoreLine: (s) => `Match ${s}`,
        nextPack: "Someone else", connectFirst: "Break the ice with a track (optional)", fogOptional: "Fog guess (optional)",
        report: "Report", block: "Block", blocked: "Blocked. You will not match them again this session.",
        reported: "Report sent.",
        reportCats: { sexual_image: "Sexual image", minor: "Possible minor", sexual: "Sexual harassment", harassment: "Harassment", scam: "Scam", impersonation: "Impersonation", spam: "Spam / ads", other: "Other" },
        reportHint: "Pick the closest one. Sexual images, possible minors, sexual harassment and scams end the chat and block them right away.",
        reportedSevere: "Report sent. This chat has ended; they are blocked and on cooldown.",
        imageBlurred: "They sent an image", imageReveal: "Tap to view",
        connectTitle: "Connect one track", connectBody: "Here is the opening card. You each pick the next track; both reveal at once.",
        startCard: "Opening card", yourPick: "You play", theirPick: "They play", pickNext: "Pick the next track",
        harmonyYes: "That connects. Full connect points.", harmonyOk: "It holds. Half the connect points.",
        toChat: "Start chatting",
        chatTitle: "Chat", chatWindow: "Live chat with a real person · text, tracks, images and voice",
        chatRule: "No contact details or outside links — blocked automatically. Their images start blurred; tap to view. Images and voice expire after 24 hours.",
        chatPlaceholder: "Say something…", send: "Send", sendSong: "Send a song card",
        sendSomething: "Send a track / image / voice",
        attach: "Send an image, track or voice note",
        attachImage: "Image", attachImageSub: "Photos / files",
        attachSongSub: "Send a favorite",
        attachVoice: "Voice", attachVoiceSub: "Hold to talk",
        imagePreviewTitle: "Send this image?",
        imagePreviewNote: (kb) => `Compressed to ${kb} KB · location info removed`,
        sendImage: "Send image", cancel: "Cancel", close: "Close",
        imageAlt: "Chat image", viewImage: "Tap to view large", saveImage: "Save image",
        imageExpired: "Image expired or failed to load",
        voiceLabel: (sec) => `Voice note, ${sec} seconds`,
        voicePlay: "Play voice note", voicePause: "Pause voice note",
        voiceBad: "Voice note failed to play — it may have expired.",
        holdToTalk: "Hold to talk", recording: "Recording",
        releaseToSend: "Release to send · slide up to cancel", releaseCancel: "Release to cancel",
        tapToSend: "Tap the mic to send",
        micWaiting: "Waiting for mic permission…",
        micDenied: "Mic is off. Allow microphone in browser settings, then hold to talk.",
        micUnsupported: "This browser cannot record — try Safari or Chrome.",
        voiceTooShort: "Too short — hold and say a bit more.",
        mediaSending: "Sending…", mediaSent: "Delivered",
        mediaUnconfirmed: "Delivery unconfirmed", mediaFailed: "Not sent", mediaRetry: "Retry",
        mediaNotOpen: "Images and voice are not live on the backend yet — text and tracks for now.",
        mediaBusy: "The last one is still sending — wait for it to confirm.",
        mediaTooLarge: "That one was too large to send.", mediaQuota: "Too many just now — wait a bit.",
        imageBad: "That image would not open — try a JPG or PNG.",
        dropImage: "Release to send the image",
        contactBlocked: "Keep it here for now — contact details and links are held back.",
        exampleReplyTag: "Preview demo reply",
        settleBtn: "End chat (save)",
        endAndAgain: "End · someone else",
        settleTitle: "That chat has ended",
        settleBody: "This match is saved in your book. Match someone else whenever — unlimited.",
        peerEnded: "They ended this chat.",
        peerLeft: "They disconnected and left.",
        peerBlockedEnd: "This chat has ended.",
        connectFirstLive: "Connecting to the live pool — match once you are in.",
        offlineFirst: "Disconnected from the live pool — reconnecting. Try again in a moment.",
        rateLimited: "Too fast — slow down a little.",
        sensitiveBlocked: "That message was blocked. Try saying it differently.",
        partnerGone: "They have already left.",
        needAgeLive: "Pick 5 favorites and confirm 18+ before matching.",
        selfDisconnected: "Your connection to the live pool dropped, so this chat has ended.",
        settleStats: (seconds, messages) =>
          `${Math.floor(seconds / 60)}m ${seconds % 60}s · ${messages} messages`,
        again: "Someone else", backHome: "Back home", viewBook: "People you've met",
        bookEmpty: "Nobody yet. Start matching, chat, save — they'll live here.",
        regular: "Regular chain",
        chainTitle: "Regulars · track chain", chainEmpty: "No regulars yet. Settle a round, then come back from the book.",
        chainNote: "One track each, back and forth. Longer chain, richer card material. Export it to your DJ space to practice.",
        chainAdd: "Play the next one", chainSearch: "Search an artist", chainExport: "Copy the chain",
        chainCopied: "Chain copied — paste it into your DJ space to practice.",
        byMe: "Mine", byThem: "Theirs",
        rulesTitle: "Same Frequency rules",
        rules: [
          "Taste only: cards show no gender and there is no gender filter. You must be 18 or older to use matching chat.",
          "Be decent: no harassment, abuse, sexual content, illegal activity, scams, ads, or pulling people off-site. If someone says stop, stop.",
          "Protect yourself: do not share your phone, WeChat, address, school/workplace, ID, or bank details, and never send money to a stranger or tap strange links. Contact details and outside links are blocked automatically to keep you safe.",
          "Same-frequency matching and matching anyone both pair you with real people. The D.KAI card and frequency codes are clearly labeled previews only — they never enter the live pool or impersonate anyone.",
          "Scoring: shared-favorite rarity 50 + style similarity 25 + shared rare 15 + connect 10. Cold favorites colliding count most; hot favorites count little. On a first match the connect points are not yet counted, so the first three parts scale from 90 to 100; after connecting, the full 100 applies. Collecting never enters the score — only your five favorites do.",
          "Same-frequency matching puts shared favorites first, with styles worked out from your 5 automatically; matching anyone ignores style — anyone can turn up. Your favorites are saved and editable anytime.",
          "Online counts are real aggregates (online / waiting in each queue / chats in progress) — numbers only, never who or where. When nobody is on, it honestly shows the wait.",
          "Matching is a standalone mode with unlimited matches: it never costs a card pull, and End · someone else deals the next person the same way right away.",
          "Chat supports text, in-site song cards, images and voice notes (60s max). Images are previewed, compressed, and stripped of location info before sending; images and voice are stored only temporarily and expire after 24 hours. Evidence quoted in a report — text, image, or voice — is kept 30 days so it can be checked.",
          "Their images start blurred — tap to view. If you do not want to see one, do not tap; report or block instead.",
          "Leave anytime: tap ··· in the chat to report or block; images and voice can be reported too. Reports cover eight categories: sexual image / possible minor / sexual harassment / harassment / scam / impersonation / spam / other. Sexual images, possible minors, sexual harassment and scams end the chat and block them at once, and they sit out matching for a while. The other person is not told who reported or blocked them.",
          "Leaving is always graceful: End · someone else only shows them the chat ended — never who you matched next.",
        ],
        langName: { zh: "中文", en: "English", both: "中文 / English" },
        tierSuffix: "",
        onlineNow: (n) => `${n} online`,
        waitingNow: (n) => `${n} waiting now`,
        myFavLabel: "My favorites · 5",
        heroLine1: "Find someone", heroLine2a: "on your frequency", heroLine2b: " to chat",
        moreMenu: "More: report, block",
        youBothLike: "You both like",
        styleClose: "Your styles run close",
        noPressure: "Not clicking is fine — swap anytime.",
        firstInLine: "You're first in line — you'll match the moment someone joins",
        switchFaster: "Match anyone instead — faster", switchSame: "Try same-frequency matching",
        morePlay: "More ways to play",
        chatAbout: (name) => `Ask about ${name}`,
        posterNote: "Your frequency card poster. Save it to photos and share the code.",
        matchPosterNote: "Same Frequency card poster. Save it to photos and keep this one.",
        loading: "Tuning…",
        saveFailed: "The card didn't save — try again.",
        packFailed: "Matching didn't go through — try again.",
        notChatting: "This chat has already ended.",
        liveError: "Something hiccuped in the live pool — try again.",
        msgSending: "Sending…", msgFailed: "Not sent · tap to retry",
        msgBlocked: "Held back · tap to edit and resend",
        newMessages: (n) => `${n} new ↓`,
        unread: (n) => `They already sent ${n} — tap in to read`,
        removeBook: "Remove", removedBook: "Removed from people you've met.",
        queueTimeout: "That queue took too long — come back when more people are on.",
        badSong: "That song card didn't go through — try another.",
      };

      var RAR = {
        common: { rank: 1, color: "#aeb5c2", zh: "普通", en: "Common" },
        silver: { rank: 2, color: "#e6eaf2", zh: "稀有", en: "Rare" },
        holo: { rank: 3, color: "#a9bfff", zh: "史诗", en: "Epic" },
        legend: { rank: 4, color: "#c792ff", zh: "传说", en: "Legendary" },
        secret: { rank: 5, color: "#e8d5a8", zh: "典藏", en: "Vault" },
        gold: { rank: 6, color: "#ffd76a", zh: "限定金", en: "Limited Gold" }
      };
      var TIER_FX = {
        common: { flashMs: 240, buzz: 10 }, silver: { flashMs: 420, buzz: 28 },
        holo: { flashMs: 620, buzz: [36, 26, 62] }, legend: { flashMs: 820, buzz: [48, 34, 84, 30, 60] },
        secret: { flashMs: 1050, buzz: [56, 42, 92, 42, 140] }, gold: { flashMs: 1300, buzz: [64, 44, 100, 44, 180, 60, 120] }
      };
      var BACKEND_TIER = { limited_gold: "gold", collection: "secret", legend: "legend", epic: "holo", rare: "silver", common: "common" };
      var COVER_OK = ["charli-xcx", "kim-petras", "frost-children", "adela", "tiffany-day", "daine", "rose-gray", "mixed-matches", "mgna-crrrta", "brutalismus-3000", "isoxo", "kuru", "crest", "future", "1oneam", "dc-the-don", "skaiwater", "vax", "molly-yam", "diamond", "homixide-gang", "bleood", "lancey-foux", "trippie-redd", "crystal-castles", "aidn", "fcukers", "crusey", "midwxst", "prettifun", "kucka", "imogen-heap", "thaiboy-digital", "arca", "fka-twigs", "tinashe", "porter-robinson", "keshi", "doja-cat", "the-weeknd", "d1v", "sik-k", "jane-remover", "akriila", "zorza", "sophia-stel", "oklou", "ecco2k-echo", "ken-carson", "destroy-lonely", "playboi-carti"];
      var DKAI_IDS = [45, 152, 101, 100, 2], DKAI_STYLES = ["clash", "pop", "drain"];
      var FAV_WEIGHTS = [3, 2.6, 2.2, 1.8, 1.4];
      var RATE_OVERRIDE = { 45: 0.02, 159: 0.12, 164: 0.12, 131: 0.11, 130: 0.1, 106: 0.1, 143: 0.09, 144: 0.09, 146: 0.08, 140: 0.07, 18: 0.08, 145: 0.07, 17: 0.06 };
      var RATE_BY_TIER = { common: 0.012, silver: 0.025, holo: 0.03, legend: 0.045, secret: 0.04, gold: 0.06 };
      var ADJACENT = { rage: ["color", "dmv", "opium"], clash: ["pop", "drain"], color: ["rage", "dmv"], dmv: ["rage", "color"], pop: ["clash", "drain"], atl: ["opium", "rage"], drain: ["pop", "clash"], opium: ["atl", "rage"], other: ["clash", "pop"] };
      var CONTACT_RE = /(1[3-9]\d{9})|(\d{7,})|(https?:\/\/)|(www\.)|(@[a-z0-9_]{3,})|(微信|v信|手机号|加我)|(^|[^a-z])(vx|qq)([^a-z]|$)/i;

      function lang() { return document.documentElement.lang === "en" ? "en" : "zh"; }
      function C() { return lang() === "en" ? EN : ZH; }
      function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]; }); }
      function store(k, v) { try { if (v === undefined) { var r = localStorage.getItem(k); return r ? JSON.parse(r) : null; } localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
      function buzz(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }
      function todayStr() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }

      /* ---------- 数据：艺人 / 风格池 / 已收藏 ---------- */
      function cards() { return window.__UDG_CARDS__ || []; }
      function pools() { return (window.__UDG_POOLS__ || []).filter(function (p) { return p.id !== "other"; }); }
      function poolIds() { return pools().map(function (p) { return p.id; }).concat(["other"]); }
      function poolName(id) {
        if (id === "other") return lang() === "en" ? "Other · Random only" : "其他 · 仅随机";
        var p = pools().filter(function (x) { return x.id === id; })[0];
        return p ? p.name : id;
      }
      function poolShort(id) {
        if (id === "other") return "Other";
        var p = pools().filter(function (x) { return x.id === id; })[0];
        return p ? (p.short || p.name) : id;
      }
      function artists() {
        var seen = {}, out = [];
        cards().forEach(function (c) { if (!seen[c.name]) { seen[c.name] = 1; out.push(c); } });
        return out;
      }
      function cardOf(name) { return cards().filter(function (c) { return c.name === name; })[0] || null; }
      function cardById(id) { return cards().filter(function (c) { return c.id === id; })[0] || null; }
      function ownedNames() {
        var set = {};
        try {
          var st = window.__UDG_STATE__ && window.__UDG_STATE__.get();
          var col = (st && st.collection) || {};
          cards().forEach(function (c) { if ((col[String(c.id)] || 0) > 0) set[c.name] = 1; });
        } catch (e) { /* 读不到收藏就不标 */ }
        return set;
      }
      function imgOf(card) { return card ? "assets/cards-md/" + card.slug + ".jpg" : ""; }
      function fullImgOf(card) { return card ? "assets/cards/" + card.slug + ".jpg" : ""; }
      function tierName(tier) { var r = RAR[tier] || RAR.common; return lang() === "en" ? r.en : r.zh; }
      function tierOfScore(s) { return s >= 90 ? "gold" : s >= 80 ? "secret" : s >= 70 ? "legend" : s >= 55 ? "holo" : s >= 40 ? "silver" : "common"; }

      /* ---------- 本地算分（与个人版同一公式：D.KAI 预览 / 同频码 / 理由推导） ---------- */
      function styleVector(names) {
        var v = {};
        names.forEach(function (n, i) {
          var card = cardOf(n); if (!card) return;
          v[card.pool] = (v[card.pool] || 0) + (FAV_WEIGHTS[i] || 1.2);
        });
        return v;
      }
      function topStyles(names, n) {
        var v = styleVector(names);
        var total = Object.values(v).reduce(function (s, x) { return s + x; }, 0) || 1;
        return Object.entries(v).sort(function (a, b) { return b[1] - a[1]; }).slice(0, n || 3)
          .map(function (e) { return { pool: e[0], pct: Math.round((e[1] / total) * 100) }; });
      }
      function localScore(myNames, otherNames, otherRareNames) {
        var common = otherNames.filter(function (n) { return myNames.indexOf(n) >= 0; });
        common = common.filter(function (n, i) { return common.indexOf(n) === i; });
        var favPts = Math.min(50, common.reduce(function (s, n) {
          var card = cardOf(n); if (!card) return s;
          var rate = RATE_OVERRIDE[card.id] != null ? RATE_OVERRIDE[card.id] : RATE_BY_TIER[card.tier];
          return s + Math.round(30 * Math.pow(0.02 / rate, 0.4));
        }, 0));
        var a = styleVector(myNames), b = styleVector(otherNames);
        var dot = 0, na = 0, nb = 0;
        poolIds().forEach(function (p) { dot += (a[p] || 0) * (b[p] || 0); na += Math.pow(a[p] || 0, 2); nb += Math.pow(b[p] || 0, 2); });
        var sim = na && nb ? dot / Math.sqrt(na * nb) : 0;
        var stylePts = Math.round(sim * 25);
        var rareNames = {};
        (otherRareNames || []).concat(otherNames).forEach(function (n) { rareNames[n] = 1; });
        var commonRare = myNames.filter(function (n) {
          var card = cardOf(n);
          return card && RAR[card.tier].rank >= 4 && rareNames[n];
        });
        var rarePts = Math.min(15, commonRare.length * 5);
        var score = Math.min(100, Math.round(((favPts + stylePts + rarePts) / 90) * 100));
        function topOf(v) {
          return poolIds().reduce(function (best, p) { return (v[p] || 0) > (v[best] || 0) ? p : best; }, "other");
        }
        var myTop = topOf(a), otherTop = topOf(b);
        return {
          score: score, tier: tierOfScore(score),
          neighbor: myTop !== otherTop && (ADJACENT[myTop] || []).indexOf(otherTop) >= 0,
          destiny: common.some(function (n) { var card = cardOf(n); return card && card.tier === "gold"; }),
          breakdown: { favorites: favPts, style: stylePts, rare: rarePts },
          commonFavorites: common, commonRare: commonRare, topPool: otherTop, stylePct: Math.round(sim * 100)
        };
      }
      function encodeInvite(names, languageTag) {
        var body = names.map(function (n) {
          var card = cardOf(n);
          return card ? card.id.toString(36).toUpperCase().padStart(2, "0") : "00";
        }).join("");
        return "SF1-" + body + (languageTag === "zh" ? "Z" : languageTag === "en" ? "E" : "B");
      }
      function decodeInvite(raw) {
        var m = String(raw || "").trim().toUpperCase().match(/^SF1-([0-9A-Z]{10})([ZEB])$/);
        if (!m) return null;
        var names = [];
        for (var i = 0; i < 5; i++) {
          var id = parseInt(m[1].slice(i * 2, i * 2 + 2), 36);
          var card = cardById(id);
          if (!card) return null;
          names.push(card.name);
        }
        if (new Set(names).size !== 5) return null;
        return { favorites: names, languageTag: m[2] === "Z" ? "zh" : m[2] === "E" ? "en" : "both" };
      }
      function reasonsOf(c, m) {
        var out = [];
        var shared = (m.styles || []).filter(function (st) { return taste && taste.styles.indexOf(st) >= 0; });
        if (shared.length) out.push(c.commonStyles(shared.map(poolName).join(" · ")));
        if (m.commonFavorites && m.commonFavorites.length) out.push(c.commonFav + " " + m.commonFavorites.join(" · "));
        else out.push(c.noCommonFav);
        if (m.topPool) out.push(c.styleNear(poolName(m.topPool), m.stylePct || 0));
        if (m.commonRare && m.commonRare.length) out.push(c.commonRare(m.commonRare.join(" · ")));
        if (m.destiny) out.push(c.destiny);
        if (m.neighbor) out.push(c.neighbor);
        return out;
      }
      function badgeOf(c, m) {
        if (m.kind === "live") return m.creator ? c.liveCreatorBadge : c.liveBadge;
        if (m.kind === "dkai") return c.dkaiBadge;
        if (m.kind === "invite") return c.inviteBadge;
        return c.exampleBadge;
      }

      /* ---------- 状态 ---------- */
      var taste = store(TASTE_KEY) || null; // {favorites:[name],styles:[id],language,ageConfirmed,code}
      var book = store(BOOK_KEY) || [];
      var view = "home"; // home|setup|card|searching|reveal|fog|connect|chat|ended|book|chain|rules
      var mode = "same";
      var match = null; // {kind,code,mode,favorites,styles,language,creator,score,tier,commonFavorites,commonRare,topPool,stylePct,neighbor,destiny,breakdown}
      var chatLog = [], chatStart = 0, endedNote = "", typingUntil = 0;
      var searchStart = 0, searchTimer = null, previewTimer = null;
      var showPicker = false, showReport = false, guessPick = null, menuOpen = false;
      /* 图片 / 语音（2026-12-26 一比一同步个人版聊天） */
      var attachOpen = false, pendingImage = null, lightbox = null, lightboxZoom = false;
      var dragOver = false, recUi = null, playingId = null, playProgress = 0;
      var chatDraft = "", mediaCapable = null, welcomeId = null;
      var seenMediaIds = {}, badMediaIds = {}, decodedPeaks = {}, decodingPeaks = {};
      var revealedImages = {}, lastSafetyAt = 0, lastReportSevereAt = 0;
      var connect = null, finalScore = null, settleStats = { seconds: 0, messages: 0 };
      var draft = null, draftPool = "all", draftQuery = "";
      var inviteRaw = "", chainCode = null, chainQuery = "";
      var settled = false, replyTimer = null, liveChat = false;
      var pendingMatchMode = null, expectSelfEnd = false, orphanChat = false;
      var lastEventAt = 0, msgSeq = 0, unreadNew = 0, strayCooldown = 0, lastFocusEl = null;
      var relayAckSeq = 0, relaySeenSeq = 0;
      var tabNonce = Math.random().toString(36).slice(2, 8);
      /* 稳定 clientId：同一个人多标签只计 1 人、不能自己配自己（后端协议）。 */
      var clientId = null;
      try { clientId = localStorage.getItem("udg-live-client-id-v1"); } catch (e) {}
      if (!clientId || !/^[A-Za-z0-9-]{8,64}$/.test(clientId)) {
        clientId = (window.crypto && crypto.randomUUID) ? crypto.randomUUID()
          : "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 14);
        try { localStorage.setItem("udg-live-client-id-v1", clientId); } catch (e) {}
      }
      function nextClientMsgId() {
        return tabNonce + "-" + (++msgSeq) + "-" + Date.now().toString(36);
      }

      var conn = { status: "connecting", presence: null, code: null };
      var recorder = null, recStream = null, recChunks = [], recStartAt = 0;
      var recMime = "audio/webm", recPeaks = [], recPointer = null;
      var recCancel = false, recReleasedWhileWaiting = false, recTapToSend = false;
      var recTimer = null, recAudioCtx = null, recRaf = 0, voiceAudio = null;
      var ws = null, wsWelcomed = false, welcomeTimer = null, pingTimer = null;
      var relayMode = false, relaySession = null, relayQueue = [], relayPolling = false, relayTimer = null, relayFailures = 0, relayActive = false, everOnline = false, disconnectNotified = false;
      var relayWake = false, relayLastPollAt = 0;
      var connStartedAt = 0, lastOkAt = 0;
      var started = false;

      /* 存档自愈：旧版本/改名艺人/重复本命/坏风格先洗干净再用，
         不把无效口味发给真人池，也不让名片出现无图空位。 */
      if (taste) {
        taste.favorites = (Array.isArray(taste.favorites) ? taste.favorites : [])
          .filter(function (n, i, a) { return cardOf(n) && a.indexOf(n) === i; }).slice(0, 5);
        taste.styles = (Array.isArray(taste.styles) ? taste.styles : [])
          .filter(function (st, i, a) { return poolIds().indexOf(st) >= 0 && a.indexOf(st) === i; });
        if (["zh", "en", "both"].indexOf(taste.language) < 0) taste.language = "both";
        taste.ageConfirmed = taste.ageConfirmed === true;
      }
      book = (Array.isArray(book) ? book : []).filter(function (b) {
        return b && typeof b.code === "string" && Array.isArray(b.favorites);
      });
      function tasteReady() { return !!(taste && taste.favorites && taste.favorites.length === 5 && taste.styles && taste.styles.length >= 1 && taste.ageConfirmed); }
      function myCode() {
        if (taste && taste.code) return taste.code;
        if (conn.code) return conn.code;
        return "ECHO-···";
      }
      function ensureMyCode() {
        if (taste && !taste.code) {
          taste.code = conn.code || ("ECHO-" + String(Math.floor(100 + Math.random() * 900)));
          store(TASTE_KEY, taste);
        }
      }

      /* ---------- 真人池连接（双通道，与个人版同一真人池） ---------- */
      function profileCmd() {
        if (!taste) {
          return { type: "profile", favorites: [], styles: [], language: "both",
                   ageConfirmed: false, creator: false, clientId: clientId };
        }
        return { type: "profile", favorites: taste.favorites, styles: taste.styles, language: taste.language || "both", ageConfirmed: taste.ageConfirmed === true, creator: false, clientId: clientId };
      }
      function ensureConnected() {
        if (started) return; started = true; connStartedAt = Date.now();
        function wakeConn() {
          /* 回到前台 / 网络恢复 / 页面从缓存恢复：立刻探一次，
             不等退避计时器（iOS 后台会把计时器冻住，回来还挂重连中）。 */
          if (relayMode) { relayWake = true; scheduleRelay(0); }
          else if (!ws) connectWs();
          else if (Date.now() - lastEventAt > 60000) { try { ws.close(); } catch (e) {} }
        }
        window.addEventListener("online", wakeConn);
        window.addEventListener("pageshow", wakeConn);
        window.addEventListener("focus", wakeConn);
        document.addEventListener("visibilitychange", function () {
          if (document.visibilityState !== "visible") return;
          wakeConn();
          if (renderDirty) { renderDirty = false; render(); }
        });
        /* 看门狗：轮询链万一断了（计时器被系统吞掉 / 唤醒被丢弃），
           4 秒内自己接上，不再无限期挂已断开 · 重连中。 */
        setInterval(function () {
          if (!relayMode || relayPolling || relayTimer) return;
          if (Date.now() - relayLastPollAt > 6000) scheduleRelay(0);
        }, 4000);
        connectWs();
      }
      function connectWs() {
        if (ws || relayMode) return;
        wsWelcomed = false;
        var sock;
        try { sock = new WebSocket(wsUrl()); } catch (e) { switchToRelay(); return; }
        ws = sock;
        clearTimeout(welcomeTimer);
        /* 长连接 1.6 秒没握手就快速切中转，不让挂起的 WS
           把在线人数和排队一起拖住；中转接上同样是真人实时。 */
        welcomeTimer = setTimeout(function () {
          if (!wsWelcomed) { try { sock.close(); } catch (e) {} if (ws === sock) ws = null; diagSync("ws", "ws-welcome-timeout"); switchToRelay(); }
        }, 1600);
        sock.onopen = function () {
          lastEventAt = Date.now();
          clearInterval(pingTimer);
          /* 心跳看门狗：60 秒没收到任何事件判定半开死连接，
             主动断开切中转，不再假装在线把消息发进黑洞。 */
          pingTimer = setInterval(function () {
            if (Date.now() - lastEventAt > 60000) { try { sock.close(); } catch (e) {} return; }
            send({ type: "ping" });
          }, 25000);
        };
        sock.onmessage = function (e) { lastEventAt = Date.now(); try { handleEvent(JSON.parse(String(e.data))); } catch (err) {} };
        sock.onclose = function () {
          if (ws === sock) ws = null;
          clearInterval(pingTimer); clearTimeout(welcomeTimer);
          wsWelcomed = false;
          /* 握手超时已先切中转时，这个迟到的 onclose 不再把
             中转已恢复的在线状态打回连接中，也不再重复触发轮询。 */
          if (relayMode) return;
          if (lastEventAt) lastOkAt = Math.max(lastOkAt, lastEventAt);
          /* 长连接断开先切中转：保留最后人数，状态只短暂显示连接中，
             中转接上就恢复真人实时，不再长期挂已断开和横线。 */
          if (conn.status === "online" && Date.now() - lastOkAt > 15000) conn.status = "connecting";
          render();
          switchToRelay();
        };
        sock.onerror = function () { try { sock.close(); } catch (e) {} };
      }
      function switchToRelay() {
        if (relayMode) { scheduleRelay(0); return; }
        relayMode = true;
        if (!relaySession) {
          try { relaySession = sessionStorage.getItem("udg-live-session"); } catch (e) {}
          if (!relaySession) {
            relaySession = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : "s" + Date.now() + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
            try { sessionStorage.setItem("udg-live-session", relaySession); } catch (e) {}
            relayAckSeq = 0; relaySeenSeq = 0;
          } else {
            try {
              relayAckSeq = Number(sessionStorage.getItem("udg-live-ack-seq")) || 0;
              relaySeenSeq = relayAckSeq;
            } catch (e) {}
          }
        }
        var p = profileCmd(); if (p) queueRelay(p);
        if (view === "searching" && matchKindSearching()) queueRelay({ type: "join_queue", mode: mode });
        scheduleRelay(0);
      }
      function matchKindSearching() { return !previewTimer; }
      function scheduleRelay(ms) {
        if (!relayMode) return;
        if (relayPolling) { if (ms === 0) relayWake = true; return; }
        clearTimeout(relayTimer);
        relayTimer = setTimeout(function () { relayTimer = null; pollRelay(); }, ms);
      }
      function pollRelay() {
        if (!relayMode || relayPolling || !relaySession) return;
        relayPolling = true; relayWake = false; relayLastPollAt = Date.now();
        var SENSITIVE = ["message", "song_card", "report", "block", "profile", "image", "voice", "media"];
        /* 通道阶梯：先简单请求 POST，连错两次换 GET 中转兜底。
           敏感命令只走 POST 正文、不进 URL —— 但旧版只要队列里留着
           一条 profile，GET 兜底就永远轮不到，POST 一坏整站假断连。
           现在 GET 轮次只带非敏感命令（甚至空命令保在线人数），
           敏感命令留在队列，下一轮 POST 恢复后补发。 */
        var useGet = relayFailures >= 2;
        var commands;
        if (useGet) {
          commands = relayQueue.filter(function (c) { return SENSITIVE.indexOf(c.type) < 0; }).slice(0, 20);
          relayQueue = relayQueue.filter(function (c) { return commands.indexOf(c) < 0; });
        } else {
          commands = relayQueue.splice(0, 20);
        }
        var wire = commands.map(function (c) {
          var o = {};
          Object.keys(c).forEach(function (k) { if (k.charAt(0) !== "_") o[k] = c[k]; });
          return o;
        });
        /* 首连 / 恢复时双入口并行竞速，先通的赢、另一个立刻取消；
           旧版串行轮换，一个入口挂起 6 秒整站就多挂 6 秒重连中。
           稳态只打上次能通的入口，不双倍请求。两入口同一真人池、
           同一 session，命令带 clientMsgId / 队列语义幂等，竞速
           重复到达不会重复送达。 */
        var race = !everOnline || relayFailures >= 1;
        var hosts = race ? BACKENDS.slice() : [backendHost()];
        var ctrls = [];
        function attempt(host) {
          try { return attemptInner(host); } catch (e) { return Promise.reject(e); }
        }
        function attemptInner(host) {
          var ctrl = ("AbortController" in window) ? new AbortController() : null;
          if (ctrl) ctrls.push(ctrl);
          var timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 8000) : null;
          var req;
          if (useGet) {
            var payload = btoa(unescape(encodeURIComponent(JSON.stringify(wire))))
              .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
            req = fetch("https://" + host + "/relay?session=" + encodeURIComponent(relaySession) + "&ack=" + relayAckSeq + "&cmd=" + payload,
              { cache: "no-store", signal: ctrl ? ctrl.signal : undefined });
          } else {
            /* 简单请求：text/plain 不触发 CORS 预检。后端按 JSON 正文
               解析，不看类型。不带 keepalive —— iOS Safari / 内置
               浏览器对 keepalive 请求不友好，会整轮直接失败。 */
            req = fetch("https://" + host + "/relay", {
              method: "POST", headers: { "Content-Type": "text/plain;charset=UTF-8" },
              body: JSON.stringify({ sessionId: relaySession, commands: wire, ackSeq: relayAckSeq }),
              cache: "no-store",
              signal: ctrl ? ctrl.signal : undefined
            });
          }
          return req.then(function (r) { return r.json(); }).then(function (data) {
            if (timer) clearTimeout(timer);
            if (!data || data.ok !== true) throw new Error("relay");
            return { host: host, data: data };
          }, function (err) {
            if (timer) clearTimeout(timer);
            throw err;
          });
        }
        var req = new Promise(function (resolve, reject) {
          var pending = hosts.length, lastErr = null;
          hosts.forEach(function (host) {
            attempt(host).then(function (res) {
              ctrls.forEach(function (c) { try { c.abort(); } catch (e) {} });
              resolve(res);
            }, function (err) {
              lastErr = err;
              if (--pending === 0) reject(lastErr || new Error("relay"));
            });
          });
        });
        req.then(function (res) {
          var data = res.data;
          backendIdx = Math.max(0, BACKENDS.indexOf(res.host));
          var wasOffline = conn.status !== "online" || relayFailures > 0;
          relayFailures = 0; disconnectNotified = false; lastOkAt = Date.now(); connDiag.lastOkAt = lastOkAt;
          try { sessionStorage.setItem("udg-live-backend", backendHost()); } catch (e) {}
          conn.status = "online"; everOnline = true;
          diagSync(useGet ? "relay-get" : "relay-post", "");
          conn.presence = presenceOf(data) || conn.presence;
          var capR = mediaCapabilityOf(data); if (capR !== null) mediaCapable = capR;
          if (typeof data.code === "string") conn.code = data.code;
          if (typeof data.lastSeq === "number" && data.lastSeq < relaySeenSeq) {
            relaySeenSeq = 0; relayAckSeq = 0;
          }
          var hadEvents = !!(data.events && data.events.length);
          renderBatch += 1;
          try {
            (data.events || []).forEach(function (ev) {
              if (!ev || !ev.type) return;
              /* 可靠重发去重：已处理过的 _seq 不再处理，
                 ackSeq 随下一轮 POST 带回，服务端才清掉已确认事件。 */
              if (typeof ev._seq === "number") {
                if (ev._seq <= relaySeenSeq) return;
                relaySeenSeq = ev._seq; relayAckSeq = ev._seq;
                try { sessionStorage.setItem("udg-live-ack-seq", String(relayAckSeq)); } catch (e) {}
              }
              handleEvent(ev);
            });
          } finally { renderBatch -= 1; }
          relayPolling = false;
          if (wasOffline && orphanChat) { orphanChat = false; queueRelay({ type: "end_chat" }); }
          if (wasOffline && view === "searching" && matchKindSearching() && !commands.some(function (c) { return c.type === "join_queue"; })) {
            queueRelay({ type: "join_queue", mode: mode });
          }
          if (pendingMatchMode && wrapEl && wrapEl.classList.contains("is-open") &&
              (view === "home" || view === "ended" || view === "card")) {
            var pm = pendingMatchMode; pendingMatchMode = null; startMatch(pm);
          }
          if (hadEvents || wasOffline || view !== "chat") render();
          scheduleRelay(relayWake || relayQueue.length ? 60
            : document.hidden ? ((liveChat || view === "searching") ? 4000 : 15000)
            : relayActive ? 1000 : 2500);
        }).catch(function (err) {
          relayPolling = false; relayFailures += 1;
          /* 本入口失败立刻轮换另一入口重试，不在坏入口上死等退避。 */
          rotateBackend();
          /* 断连判定放宽：保留最后真实人数；连错 5 次且距上次成功
             超过 20 秒（从未连上则超过 18 秒）才显示已断开，
             首屏图片抢带宽造成的几次超时不再误报。 */
          var sinceOk = everOnline ? Date.now() - lastOkAt : Date.now() - (connStartedAt || Date.now());
          /* 短暂抖动不翻牌：连上过的人 20 秒内保持在线显示，
             真断了才显示已断开，避免徽章在在线/断开之间跳。 */
          conn.status = (relayFailures >= 5 && sinceOk > (everOnline ? 20000 : 18000))
            ? "offline" : (everOnline && sinceOk <= 20000 ? "online" : "connecting");
          diagSync(useGet ? "relay-get" : "relay-post",
                   (err && err.name === "AbortError") ? "timeout" : "fetch-failed");
          /* 聊天/歌卡带 clientMsgId 幂等：没收到 message_ack 前保持发送中，
             超时以同一 clientMsgId 自动重发，服务端去重不会重复送达。 */
          var keep = commands.filter(function (c) {
            return ["profile", "join_queue", "leave_queue", "end_chat", "block", "report"].indexOf(c.type) >= 0 &&
              !relayQueue.some(function (q) { return q.type === c.type; });
          });
          relayQueue = keep.concat(relayQueue);
          /* 闩锁判定：快速重试时第 4 次失败可能还没满 12 秒，
             旧版只认 ===4 会永远错过断连处理，聊天页假装还连着。
             现在满条件就触发一次，恢复成功后闩锁复位。 */
          if (!disconnectNotified && relayFailures >= 5 && everOnline && Date.now() - lastOkAt > 30000) {
            disconnectNotified = true;
            onDisconnected();
          }
          render();
          /* 前两轮轮换入口快速重试，之后才退避，恢复不再等十几秒。 */
          scheduleRelay(relayWake ? 0 : Math.min(4000, 300 * Math.pow(2, Math.min(relayFailures - 1, 4))));
        });
      }
      /* 后台能力声明（welcome/presence 任一带）：capabilities 数组/对象、features、media 布尔都认。 */
      function mediaCapabilityOf(m) {
        function pick(v) {
          if (typeof v === "boolean") return v;
          if (Array.isArray(v)) {
            var names = v.map(function (x) { return String(x).toLowerCase(); });
            if (names.some(function (n) { return n === "image" || n === "voice" || n === "media"; })) return true;
            return names.length > 0 ? false : null;
          }
          if (v && typeof v === "object") {
            var vals = [v.image, v.voice, v.media].filter(function (x) { return typeof x === "boolean"; });
            if (vals.length > 0) return vals.some(Boolean);
          }
          return null;
        }
        if (!m || typeof m !== "object") return null;
        var a = pick(m.capabilities); if (a !== null) return a;
        var b = pick(m.features); if (b !== null) return b;
        return pick(m.media);
      }
      /* 图片/语音上传（与个人版同一后台协议）：POST /media 原始二进制，
         头 X-Session-Id（长连接=welcome id，中转=sessionId）、X-Media-Kind、
         X-Client-Msg-Id（幂等）、语音 X-Duration-Ms。成功响应即送达确认，
         对方同时收到 image_message/voice_message。先直连当前入口、网络失败
         或旧入口 404/405 换另一入口；后台明确报错不重试、原样返回错误码。 */
      function uploadMedia(kind, clientMsgId, blob, durationMs) {
        var sessionId = relayMode ? relaySession : welcomeId;
        if (!sessionId) return Promise.resolve({ ok: false, mediaId: null, error: "bad_session" });
        var headers = {
          "X-Session-Id": sessionId, "X-Media-Kind": kind,
          "X-Client-Msg-Id": clientMsgId,
          "Content-Type": blob.type || "application/octet-stream"
        };
        if (kind === "voice" && durationMs) headers["X-Duration-Ms"] = String(Math.round(durationMs));
        var hosts = [backendHost()].concat(BACKENDS.filter(function (h) { return h !== backendHost(); }));
        var sawHttp = false;
        function attempt(i) {
          if (i >= hosts.length) {
            return Promise.resolve({ ok: false, mediaId: null, error: sawHttp ? "media_not_supported" : "network" });
          }
          var ctrl = ("AbortController" in window) ? new AbortController() : null;
          var timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 20000) : null;
          return fetch("https://" + hosts[i] + "/media", {
            method: "POST", headers: headers, body: blob,
            signal: ctrl ? ctrl.signal : undefined
          }).then(function (res) {
            if (timer) clearTimeout(timer);
            sawHttp = true;
            return res.json().catch(function () { return null; }).then(function (data) {
              if (res.ok && data && data.ok === true) {
                return { ok: true, mediaId: data.media && typeof data.media.id === "string" ? data.media.id : null, error: null };
              }
              var code = data && typeof data.error === "string" ? data.error : "http_" + res.status;
              if (res.status === 404 || res.status === 405) return attempt(i + 1);
              return { ok: false, mediaId: null, error: code };
            });
          }, function () {
            if (timer) clearTimeout(timer);
            return attempt(i + 1);
          });
        }
        return attempt(0);
      }
      function presenceOf(m) {
        if (!m || typeof m.online !== "number") return null;
        return { online: m.online, browsing: m.browsing || 0, queueSame: m.queueSame || 0, queueRandom: m.queueRandom || 0, chattingPairs: m.chattingPairs || 0 };
      }
      function queueRelay(cmd) {
        /* 队列去重：口味只留最新一份、排队/离队互斥、结束不重复，
           断线重连时不再把同一命令堆很多遍发给真人池。 */
        if (cmd.type === "profile") relayQueue = relayQueue.filter(function (c) { return c.type !== "profile"; });
        if (cmd.type === "join_queue") {
          relayQueue = relayQueue.filter(function (c) { return c.type !== "leave_queue"; });
          if (relayQueue.some(function (c) { return c.type === "join_queue" && c.mode === cmd.mode; })) return;
        }
        if (cmd.type === "leave_queue") {
          relayQueue = relayQueue.filter(function (c) { return c.type !== "join_queue"; });
          if (relayQueue.some(function (c) { return c.type === "leave_queue"; })) return;
        }
        if (cmd.type === "end_chat" && relayQueue.some(function (c) { return c.type === "end_chat"; })) return;
        if (cmd.clientMsgId && relayQueue.some(function (c) { return c.clientMsgId === cmd.clientMsgId; })) return;
        relayQueue.push(cmd);
      }
      function send(cmd) {
        if (cmd.type === "join_queue") relayActive = true;
        if (cmd.type === "leave_queue") relayActive = false;
        if (cmd.type === "end_chat") expectSelfEnd = true;
        if (relayMode) { queueRelay(cmd); scheduleRelay(40); return true; }
        if (!ws || ws.readyState !== 1) return false;
        try { ws.send(JSON.stringify(cmd)); return true; } catch (e) { return false; }
      }
      function normalizeStyles(raw) {
        if (!Array.isArray(raw)) return [];
        var out = [];
        raw.forEach(function (item) {
          var s = String(item).toLowerCase();
          var hit = pools().filter(function (p) {
            return p.id === s || p.name.toLowerCase() === s || (p.short || "").toLowerCase() === s;
          })[0];
          var id = hit ? hit.id : (s === "other" ? "other" : null);
          if (id && out.indexOf(id) < 0) out.push(id);
        });
        return out;
      }
      function buildLiveMatch(ev) {
        var partner = ev.partner || {};
        var names = Array.isArray(partner.favorites) ? partner.favorites.map(String) : [];
        names = names.filter(function (n, i) { return cardOf(n) && names.indexOf(n) === i; });
        if (!names.length) return null;
        var local = localScore(taste ? taste.favorites : [], names);
        var scoreObj = ev.score || {};
        var total = typeof scoreObj.total === "number" ? Math.max(0, Math.min(100, Math.round(scoreObj.total))) : local.score;
        var tier = BACKEND_TIER[scoreObj.tier] || tierOfScore(total);
        var commonNames = Array.isArray(scoreObj.commonFav) ? scoreObj.commonFav.map(String).filter(function (n) { return cardOf(n); }) : [];
        return {
          kind: "live", code: typeof partner.code === "string" ? partner.code : "ECHO-???",
          mode: ev.mode === "random" ? "random" : "same",
          favorites: names, styles: normalizeStyles(partner.styles),
          language: partner.language === "zh" || partner.language === "en" ? partner.language : "both",
          creator: partner.creator === true,
          score: total, tier: tier,
          commonFavorites: commonNames.length ? commonNames : local.commonFavorites,
          commonRare: local.commonRare, topPool: local.topPool, stylePct: local.stylePct,
          neighbor: local.neighbor, destiny: local.destiny, breakdown: local.breakdown
        };
      }
      function setMsgState(id, state) {
        for (var i = chatLog.length - 1; i >= 0; i--) {
          if (chatLog[i].id === id) { chatLog[i].state = state; chatLog[i].pending = state === "sending"; return; }
        }
      }
      function armAckTimer(entry) {
        entry.retries = entry.retries || 0;
        setTimeout(function () {
          if (entry.state !== "sending" || !liveChat || chatLog.indexOf(entry) < 0) return;
          if (entry.retries >= 3) {
            entry.state = "failed"; entry.pending = false; render(); return;
          }
          entry.retries += 1;
          var cmd = entry.song
            ? { type: "song_card", artist: entry.song.artist, title: entry.song.title, url: entry.song.url, clientMsgId: entry.cmid, _id: entry.id }
            : { type: "message", text: entry.text, clientMsgId: entry.cmid, _id: entry.id };
          send(cmd);
          armAckTimer(entry);
        }, 8000);
      }
      function markLastMine(state) {
        for (var i = chatLog.length - 1; i >= 0; i--) {
          var m = chatLog[i];
          if (m.from === "me" && (m.state === "sending" || m.state === "sent") &&
              Date.now() - (m.at || 0) < 20000) { m.state = state; m.pending = false; return; }
        }
      }
      function strayFree() {
        /* 刷新/重连后旧会话对方还在发：本地已不在聊天里，
           主动结束释放对方，不让他对着空气说话。 */
        if (Date.now() - strayCooldown < 10000) return;
        strayCooldown = Date.now();
        send({ type: "end_chat" });
        toast(C().selfDisconnected);
      }
      function onDisconnected() {
        if (liveChat && (view === "chat" || view === "reveal" || view === "connect")) {
          orphanChat = true;
          finishFromPeer(C().selfDisconnected);
        }
      }
      function handleEvent(ev) {
        lastEventAt = Date.now();
        if (!relayMode) { lastOkAt = lastEventAt; connDiag.lastOkAt = lastOkAt; }
        var capEv = mediaCapabilityOf(ev); if (capEv !== null) mediaCapable = capEv;
        if (ev.type === "welcome") {
          wsWelcomed = true; clearTimeout(welcomeTimer);
          if (typeof ev.id === "string" && ev.id) welcomeId = ev.id;
          conn.status = "online"; everOnline = true; lastOkAt = Date.now(); connDiag.lastOkAt = lastOkAt;
          diagSync(relayMode ? connDiag.transport : "ws", "");
          conn.code = ev.code || conn.code;
          conn.presence = presenceOf(ev) || conn.presence;
          if (!relayMode) {
            var p = profileCmd(); if (p) send(p);
            if (view === "searching" && matchKindSearching()) send({ type: "join_queue", mode: mode });
            else if (pendingMatchMode && wrapEl && wrapEl.classList.contains("is-open") &&
                     (view === "home" || view === "ended" || view === "card")) {
              var pm2 = pendingMatchMode; pendingMatchMode = null; startMatch(pm2);
            }
          }
        } else if (ev.type === "presence" || ev.type === "pong" || ev.type === "queued" || ev.type === "left_queue") {
          var pr = presenceOf(ev); if (pr) { conn.status = "online"; conn.presence = pr; }
        } else if (ev.type === "profile_saved") {
          if (typeof ev.code === "string") conn.code = ev.code;
        } else if (ev.type === "message_ack" || ev.type === "media_ack" ||
                   ev.type === "ack" || ev.type === "delivered") {
          var ackId = typeof ev.clientMsgId === "string" ? ev.clientMsgId
            : typeof ev.id === "string" ? ev.id : null;
          chatLog.forEach(function (m) {
            if (ackId && (m.cmid === ackId || m.id === ackId)) {
              m.state = "sent"; m.pending = false;
              if (m.image || m.voice) m.status = "sent";
            }
          });
        } else if (ev.type === "queue_timeout") {
          relayActive = false;
          toast(C().queueTimeout);
          if (view === "searching") { view = "home"; lastHtml = ""; scrollWrapTop(); }
        } else if (ev.type === "matched") {
          expectSelfEnd = false;
          var m = buildLiveMatch(ev);
          if (m) {
            liveChat = true; revealMatch(m);
            /* 取消排队与配到人撞车、专区已关时也打开亮名，
               不把对方晾在聊天里等一个永远不出现的人。 */
            if (wrapEl && !wrapEl.classList.contains("is-open")) openWrap();
          } else {
            /* 对方口味数据对不上本地卡库：结束这段并继续排，
               不再卡在寻找页假装还在配。 */
            send({ type: "end_chat" });
            toast(C().packFailed);
            if (view === "searching") send({ type: "join_queue", mode: mode });
          }
        } else if (ev.type === "message") {
          if (liveChat && typeof ev.text === "string") {
            chatLog.push({ from: "them", text: ev.text.slice(0, 500) }); typingUntil = 0;
          } else if (!liveChat) strayFree();
        } else if (ev.type === "song_card") {
          /* 歌卡只认本地卡库：标题与网易云链接一律用本地的，
             对方塞的外链/假链接/脚本链接进不了聊天页。 */
          var sc = ev.card && typeof ev.card.artist === "string" ? cardOf(ev.card.artist) : null;
          if (liveChat && sc) {
            chatLog.push({ from: "them", song: { artist: sc.name, title: sc.work || "", url: sc.link || null } });
            typingUntil = 0;
          } else if (!liveChat) strayFree();
        } else if (ev.type === "image_message" || ev.type === "voice_message" ||
                   ev.type === "image" || ev.type === "voice" || ev.type === "media") {
          var parsed = parseMediaEvent(ev);
          if (liveChat && parsed) {
            var mine = parsed.clientMsgId && chatLog.filter(function (m) {
              return m.from === "me" && m.id === parsed.clientMsgId;
            })[0];
            if (mine) {
              /* 自己上传的回声只对账送达，不重复上屏。 */
              mine.status = "sent";
              if (parsed.mediaId) mine.mediaId = parsed.mediaId;
            } else if (!(parsed.clientMsgId && seenMediaIds[parsed.clientMsgId])) {
              if (parsed.clientMsgId) seenMediaIds[parsed.clientMsgId] = 1;
              var entry = { from: "them", id: parsed.clientMsgId || newMediaId(),
                            mediaId: parsed.mediaId, mime: parsed.mime, size: parsed.size };
              if (parsed.kind === "image") {
                entry.image = { src: parsed.src, width: parsed.width, height: parsed.height };
              } else {
                entry.voice = { src: parsed.src, durationSec: parsed.durationSec, peaks: parsed.peaks };
              }
              chatLog.push(entry); typingUntil = 0;
              ensureVoicePeaks(entry);
              if (view === "chat") buzz(18);
            }
          } else if (!liveChat) strayFree();
        } else if (ev.type === "typing") {
          if (liveChat) { typingUntil = Date.now() + 3000; clearTimeout(typingTimer); typingTimer = setTimeout(render, 3100); }
        } else if (ev.type === "typing_stop") {
          typingUntil = 0; clearTimeout(typingTimer);
        } else if (ev.type === "chat_ended") {
          relayActive = false;
          if (ev.reason === "self" && expectSelfEnd) { expectSelfEnd = false; /* 自己结束的，本地已处理 */ }
          else if (liveChat && (view === "chat" || view === "reveal" || view === "connect" || view === "fog")) {
            finishFromPeer(ev.reason === "partner_left" ? C().peerLeft : ev.reason === "blocked" ? C().peerBlockedEnd : C().peerEnded);
          }
        } else if (ev.type === "report_saved") {
          if (Date.now() - lastReportSevereAt > 8000) toast(C().reported);
          showReport = false;
        } else if (ev.type === "blocked") {
          toast(C().blocked);
        } else if (ev.type === "error") {
          var c = C();
          var map = { contact_blocked: c.contactBlocked, sensitive_blocked: c.sensitiveBlocked, rate_limited: c.rateLimited, partner_gone: c.partnerGone, not_chatting: c.notChatting, bad_song_card: c.badSong, media_too_large: c.mediaTooLarge, media_quota: c.mediaQuota, media_storage_full: c.mediaQuota };
          if (ev.error === "media_not_supported" || ev.error === "not_supported" ||
              ev.error === "unknown_command" || ev.error === "unknown_type") {
            chatLog.forEach(function (m) { if (m.status === "sending") m.status = "failed"; });
            toast(c.mediaNotOpen);
          } else if (typeof ev.clientMsgId === "string" &&
                     chatLog.some(function (m) { return m.id === ev.clientMsgId && (m.image || m.voice); })) {
            chatLog.forEach(function (m) { if (m.id === ev.clientMsgId) m.status = "failed"; });
            if (map[ev.error]) toast(map[ev.error]);
          } else if (map[ev.error]) toast(map[ev.error]);
          else if (["age_not_confirmed", "profile_required", "empty_message"].indexOf(ev.error) < 0) toast(c.liveError);
          if (ev.error === "contact_blocked" || ev.error === "sensitive_blocked") markLastMine("blocked");
          else if (ev.error === "rate_limited" || ev.error === "bad_song_card" || ev.error === "empty_message") markLastMine("failed");
          else if ((ev.error === "partner_gone" || ev.error === "not_chatting") && liveChat &&
                   (view === "chat" || view === "reveal" || view === "connect" || view === "fog")) {
            finishFromPeer(c.partnerGone);
          }
          if (ev.error === "age_not_confirmed" || ev.error === "profile_required") {
            toast(c.needAgeLive);
            if (view === "searching") { openSetup(); view = "setup"; }
          }
        }
        render();
      }

      /* ---------- 流程（与个人版同一状态机） ---------- */
      function revealMatch(m) {
        stopChatMedia();
        clearTimeout(previewTimer); previewTimer = null;
        mode = m.mode; match = m; settled = false;
        chatStart = m.kind === "live" ? Date.now() : 0; typingUntil = 0; endedNote = ""; unreadNew = 0;
        guessPick = null; connect = null; finalScore = null;
        chatLog = []; showPicker = false; showReport = false; menuOpen = false; chatDraft = "";
        view = "reveal";
        lastHtml = ""; render();
        scrollWrapTop();
        buzz((TIER_FX[m.tier] || TIER_FX.common).buzz);
      }
      function startMatch(m) {
        if (!tasteReady()) { toast(C().needAgeLive); openSetup(); view = "setup"; lastHtml = ""; render(); return false; }
        ensureConnected();
        if (conn.status !== "online" && !relayMode) {
          /* 还没连上先记住意图，连上自动开始配，
             不用用户盯着连接中反复点。 */
          pendingMatchMode = m;
          toast(conn.status === "connecting" ? C().connectFirstLive : C().offlineFirst);
          return false;
        }
        pendingMatchMode = null;
        if (liveChat) { send({ type: "end_chat" }); liveChat = false; }
        clearTimeout(previewTimer); previewTimer = null;
        stopChatMedia();
        mode = m; view = "searching"; searchStart = Date.now();
        chatLog = []; showPicker = false; showReport = false; typingUntil = 0; endedNote = ""; chatDraft = "";
        var p = profileCmd(); if (p) send(p);
        send({ type: "join_queue", mode: m });
        startSearchTicker();
        lastHtml = ""; render(); scrollWrapTop(); buzz(18);
        return true;
      }
      function startPreview(m) {
        pendingMatchMode = null;
        if (liveChat) { send({ type: "end_chat" }); liveChat = false; }
        send({ type: "leave_queue" });
        stopChatMedia();
        mode = m.mode; view = "searching"; searchStart = Date.now();
        chatLog = []; showPicker = false; showReport = false; endedNote = ""; chatDraft = "";
        startSearchTicker();
        lastHtml = ""; render(); scrollWrapTop(); buzz(18);
        clearTimeout(previewTimer);
        var rank = (RAR[m.tier] || RAR.common).rank;
        previewTimer = setTimeout(function () {
          previewTimer = null;
          if (view === "searching") revealMatch(m);
        }, 1150 + rank * 110);
      }
      function startSearchTicker() {
        clearInterval(searchTimer);
        var healAt = 0;
        searchTimer = setInterval(function () {
          if (view !== "searching") { clearInterval(searchTimer); return; }
          /* 排队自愈：连着真人池、等了 8 秒以上，但服务端队列里
             一个人都没有（含自己），说明 join 在通道切换时丢了——
             自动补发一次，不让用户对着空气排队。补发间隔至少 10 秒，
             正常排队时队列含自己，不会误触发。 */
          if (matchKindSearching() && conn.status === "online" && conn.presence &&
              Date.now() - searchStart > 8000 && Date.now() - healAt > 10000 &&
              (mode === "random" ? conn.presence.queueRandom : conn.presence.queueSame) === 0) {
            healAt = Date.now();
            var p = profileCmd(); if (p) send(p);
            send({ type: "join_queue", mode: mode });
          }
          render();
        }, 1000);
      }
      function cancelSearch() {
        pendingMatchMode = null;
        clearTimeout(previewTimer); previewTimer = null;
        send({ type: "leave_queue" }); relayActive = false;
        if (liveChat) { send({ type: "end_chat" }); liveChat = false; }
        view = "home"; lastHtml = ""; render();
      }
      function saveSettle() {
        if (!match || settled) return;
        settled = true;
        var secs = chatStart ? Math.max(0, Math.round((Date.now() - chatStart) / 1000)) : 0;
        /* 没聊上就跳过的人不进同频册；预览名片只留最新一张，
           不让 D.KAI/同频码把聊过的人刷屏。 */
        if (match.kind === "live" && !chatLog.length && secs < 20) return;
        if (match.kind !== "live" && !chatLog.length && !(connect && connect.mine)) return;
        if (match.kind !== "live") book = book.filter(function (b) { return b.code !== match.code; });
        var score = finalScore != null ? finalScore : match.score;
        var entry = {
          code: match.code, kind: match.kind, mode: match.mode, creator: !!match.creator,
          tier: tierOfScore(score), score: score, neighbor: !!match.neighbor, destiny: !!match.destiny,
          favorites: match.favorites, styles: match.styles, language: match.language,
          reasons: reasonsOf(C(), match), date: todayStr(), at: Date.now(),
          chain: connect && connect.mine ? [{ name: connect.mine, byMe: true }, { name: connect.theirs, byMe: false }] : []
        };
        book.unshift(entry);
        book = book.slice(0, 60);
        store(BOOK_KEY, book);
      }
      function finishFromPeer(note) {
        stopChatMedia();
        clearChatSnapshot();
        liveChat = false;
        clearTimeout(previewTimer); previewTimer = null;
        typingUntil = 0;
        if (match && (view === "chat" || view === "reveal" || view === "connect" || view === "fog")) {
          settleStats = {
            seconds: chatStart ? Math.max(0, Math.round((Date.now() - chatStart) / 1000)) : 0,
            messages: chatLog.length
          };
          saveSettle();
          endedNote = note;
          view = "ended"; lastHtml = ""; render(); scrollWrapTop();
        } else {
          toast(note);
          if (view === "searching") { view = "home"; lastHtml = ""; render(); }
        }
      }
      function settleChat() {
        stopChatMedia();
        clearChatSnapshot();
        clearTimeout(replyTimer);
        if (liveChat) { send({ type: "end_chat" }); liveChat = false; }
        typingUntil = 0; endedNote = "";
        settleStats = {
          seconds: chatStart ? Math.max(0, Math.round((Date.now() - chatStart) / 1000)) : 0,
          messages: chatLog.length
        };
        saveSettle();
        view = "ended"; lastHtml = ""; render(); scrollWrapTop();
      }
      function endAndAgain() {
        stopChatMedia();
        clearChatSnapshot();
        saveSettle();
        var m = mode;
        if (liveChat) { send({ type: "end_chat" }); liveChat = false; }
        if (!startMatch(m)) {
          /* 没连上时落到结算页等自动续配，不停在已死的聊天页。 */
          settleStats = {
            seconds: chatStart ? Math.max(0, Math.round((Date.now() - chatStart) / 1000)) : 0,
            messages: chatLog.length
          };
          view = "ended"; lastHtml = ""; render(); scrollWrapTop();
        }
      }
      function openSetup() {
        pendingMatchMode = null;
        draft = taste ? JSON.parse(JSON.stringify(taste)) : { favorites: [], styles: [], language: "both", ageConfirmed: false };
        if (!draft.language) draft.language = "both";
        draftPool = "all"; draftQuery = "";
      }
      function beginChat() {
        if (!chatStart) chatStart = Date.now();
        unreadNew = 0;
        view = "chat"; lastHtml = ""; render();
        /* 对方已经发过消息就直接落到最新一条，没发过才看顶部名片。 */
        if (chatLog.length) {
          var end = colEl.querySelector('[data-role="chat-end"]');
          if (end) end.scrollIntoView({ block: "end" });
        } else scrollWrapTop();
      }
      function beginConnect() {
        if (!match || !taste) return;
        var start = (match.commonFavorites && match.commonFavorites[0]) || match.favorites[0];
        var theirs = match.favorites.filter(function (n) { return n !== start; })[0] || match.favorites[1];
        var startCard = cardOf(start);
        var pool = startCard ? startCard.pool : "other";
        var coverOk = artists().filter(function (a) { return COVER_OK.indexOf(a.slug) >= 0; });
        var adjacent = coverOk.filter(function (a) { return (ADJACENT[pool] || []).indexOf(a.pool) >= 0; });
        var seed = match.code.split("").reduce(function (s, ch) { return s + ch.charCodeAt(0); }, 0);
        var candidates = [
          taste.favorites.filter(function (n) { return n !== start; })[0],
          match.favorites[2],
          adjacent.length ? adjacent[seed % adjacent.length].name : null,
          coverOk.length ? coverOk[(seed * 7) % coverOk.length].name : null,
          taste.favorites[1],
          match.favorites[3]
        ].filter(function (n) { return n && n !== start; });
        var options = candidates.filter(function (n, i) { return candidates.indexOf(n) === i; }).slice(0, 4);
        connect = { start: start, options: options, mine: null, theirs: theirs };
        view = "connect"; lastHtml = ""; render(); scrollWrapTop();
      }
      function pickConnect(name) {
        if (!connect || !match || connect.mine) return;
        var mineCard = cardOf(name), startCard = cardOf(connect.start), theirsCard = cardOf(connect.theirs);
        var harmony = mineCard && ((startCard && mineCard.pool === startCard.pool) || (theirsCard && mineCard.pool === theirsCard.pool));
        var raw = match.breakdown.favorites + match.breakdown.style + match.breakdown.rare;
        finalScore = Math.min(100, raw + (harmony ? 10 : 5));
        connect.mine = name;
        buzz(harmony ? [36, 30, 72] : 36);
        lastHtml = ""; render();
      }
      function exampleReply(songName) {
        if (!match || match.kind !== "dkai") return;
        clearTimeout(replyTimer);
        typingUntil = Date.now() + 1100;
        render();
        replyTimer = setTimeout(function () {
          typingUntil = 0;
          var fav = match.favorites[0];
          var second = cardOf(match.favorites[1]);
          var text = lang() === "zh"
            ? (songName ? "这首接在 " + fav + " 后面，顺。下一首我接 " + (second ? second.work : "") + "。"
                        : "嗯。" + fav + " 是我头牌，你刚才接的那首我存了。")
            : (songName ? "That sits well after " + fav + ". Next I'd play " + (second ? second.work : "") + "."
                        : "Yeah. " + fav + " is my headliner — I saved the track you just played.");
          chatLog.push({ from: "them", text: text });
          lastHtml = ""; render();
        }, 1100);
      }


      /* ============================================================
         图片 / 语音（2026-12-26 一比一同步个人版聊天）
         发：POST /media 原始二进制（uploadMedia，双入口同一真人池）；
             图片发送前压缩重编码（去 EXIF/定位），语音 32kbps 最长 60 秒。
         收：image_message/voice_message（容忍嵌套与字段别名），
             只认 data:image|audio 与自家后台 /media/ 地址。
         确认：上传成功响应即已送达；失败标没发出去可重试（同 id 幂等）。
         ============================================================ */
      var MAX_VOICE_SEC = 60;
      function newMediaId() {
        return "m-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 9);
      }
      function sanitizePeaks(raw) {
        if (!Array.isArray(raw)) return [];
        return raw.slice(0, 64).map(function (v) {
          return (typeof v === "number" && isFinite(v)) ? Math.min(1, Math.max(0.06, v)) : 0.12;
        });
      }
      function safeMediaSrc(raw, kind) {
        if (typeof raw !== "string" || raw.length > 3000000) return null;
        if (kind === "image" && raw.indexOf("data:image/") === 0) return raw;
        if (kind === "voice" && raw.indexOf("data:audio/") === 0) return raw;
        for (var i = 0; i < BACKENDS.length; i++) {
          if (raw.indexOf("https://" + BACKENDS[i] + "/media/") === 0) return raw;
        }
        return null;
      }
      function parseMediaEvent(ev) {
        var nested = ev.media || ev.image || ev.voice || null;
        var m = {};
        if (nested && typeof nested === "object") Object.keys(nested).forEach(function (k) { m[k] = nested[k]; });
        ["dataUrl", "url", "src", "mime", "size", "width", "height",
         "durationSec", "durationMs", "duration", "peaks", "waveform", "clientMsgId", "kind"]
          .forEach(function (k) { if (m[k] === undefined && ev[k] !== undefined) m[k] = ev[k]; });
        var kindRaw = String(m.kind || ev.type || "");
        var kind = (kindRaw === "image" || kindRaw === "image_message") ? "image"
          : (kindRaw === "voice" || kindRaw === "audio" || kindRaw === "voice_message") ? "voice" : null;
        if (!kind) return null;
        var rawSrc = m.dataUrl || m.url || m.src;
        var src = (typeof rawSrc === "string" && rawSrc.indexOf("/media/") === 0)
          ? "https://" + backendHost() + rawSrc : safeMediaSrc(rawSrc, kind);
        if (!src) return null;
        function num(v) { return (typeof v === "number" && isFinite(v)) ? v : 0; }
        var durationSec = num(m.durationSec) || num(m.duration) || (num(m.durationMs) ? num(m.durationMs) / 1000 : 0);
        return {
          kind: kind, src: src,
          clientMsgId: typeof m.clientMsgId === "string" ? m.clientMsgId
            : typeof ev.clientMsgId === "string" ? ev.clientMsgId : null,
          width: Math.round(num(m.width)), height: Math.round(num(m.height)),
          durationSec: Math.min(MAX_VOICE_SEC + 5, Math.max(1, Math.round(durationSec || 1))),
          peaks: sanitizePeaks(m.peaks || m.waveform),
          mediaId: typeof m.id === "string" ? m.id : null,
          mime: typeof m.contentType === "string" ? m.contentType
            : typeof m.mime === "string" ? m.mime : kind === "image" ? "image/jpeg" : "audio/webm",
          size: Math.round(num(m.size))
        };
      }
      function resamplePeaks(peaks, bars) {
        bars = bars || 28;
        if (!peaks || !peaks.length) {
          var flat = []; for (var f = 0; f < bars; f++) flat.push(0.32); return flat;
        }
        var out = [];
        for (var i = 0; i < bars; i++) {
          var from = Math.floor((i / bars) * peaks.length);
          var to = Math.max(from + 1, Math.floor(((i + 1) / bars) * peaks.length));
          out.push(Math.max.apply(null, peaks.slice(from, to)));
        }
        var peak = Math.max.apply(null, out.concat([0.01]));
        return out.map(function (v) { return Math.min(1, Math.max(0.14, v / peak)); });
      }
      function fmtClock(sec) {
        var s = Math.max(0, Math.floor(sec));
        return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
      }
      function iconImage() {
        return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
          '<rect x="3" y="5" width="18" height="14" rx="3" stroke="currentColor" stroke-width="1.7"/>' +
          '<circle cx="9" cy="10" r="1.8" fill="currentColor"/>' +
          '<path d="m5 17 4.5-4.5 3 3L16 12l3 3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      }
      function iconMic(size) {
        return '<svg width="' + (size || 20) + '" height="' + (size || 20) + '" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
          '<rect x="9" y="3" width="6" height="11" rx="3" stroke="currentColor" stroke-width="1.8"/>' +
          '<path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
      }
      function iconNote() {
        return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
          '<path d="M9 18V6l10-2v11" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' +
          '<circle cx="6.5" cy="18" r="2.5" stroke="currentColor" stroke-width="1.8"/>' +
          '<circle cx="16.5" cy="15" r="2.5" stroke="currentColor" stroke-width="1.8"/></svg>';
      }
      function iconSend() {
        return '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
          '<path d="M12 19V5m0 0-6 6m6-6 6 6" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      }
      /* 对方语音后台不带波形：下载解码实测峰值，失败才用均匀柱。 */
      function ensureVoicePeaks(m) {
        if (!m.voice || (m.voice.peaks && m.voice.peaks.length) ||
            m.voice.src.indexOf("https://") !== 0) return;
        var key = m.id || m.voice.src;
        if (decodedPeaks[key] || decodingPeaks[key]) return;
        decodingPeaks[key] = 1;
        fetch(m.voice.src).then(function (res) {
          if (!res.ok) throw new Error("fetch");
          return res.arrayBuffer();
        }).then(function (buf) {
          var Ctx = window.AudioContext || window.webkitAudioContext;
          if (!Ctx) return;
          var ctx = new Ctx();
          return ctx.decodeAudioData(buf).then(function (audio) {
            var data = audio.getChannelData(0), peaks = [];
            var bucket = Math.max(1, Math.floor(data.length / 56));
            for (var i = 0; i < data.length; i += bucket) {
              var peak = 0;
              for (var j = i; j < Math.min(data.length, i + bucket); j += 16) {
                peak = Math.max(peak, Math.abs(data[j] || 0));
              }
              peaks.push(peak);
            }
            try { ctx.close(); } catch (e) {}
            if (peaks.length) { decodedPeaks[key] = peaks; lastHtml = ""; render(); }
          });
        }).catch(function () { /* 解码失败保留均匀柱，不挡播放 */ });
      }
      function voiceBubbleHtml(c, m) {
        var key = m.id || m.voice.src.slice(0, 64);
        var playing = playingId === key;
        var peaks = (m.voice.peaks && m.voice.peaks.length) ? m.voice.peaks : (decodedPeaks[m.id || m.voice.src] || []);
        var bars = resamplePeaks(peaks, 28);
        var width = Math.round(Math.min(238, Math.max(152, 138 + m.voice.durationSec * 2.1)));
        var progress = playing ? playProgress : 0;
        return '<button type="button" class="res-voice' + (playing ? " is-playing" : "") +
          '" data-act="voice-toggle" data-id="' + esc(m.id || "") + '" style="width:' + width + 'px" aria-label="' +
          esc((playing ? c.voicePause : c.voicePlay) + " · " + c.voiceLabel(m.voice.durationSec)) + '">' +
          '<span class="res-voice-play" aria-hidden="true">' + (playing
            ? '<svg width="15" height="15" viewBox="0 0 16 16" fill="currentColor"><rect x="3" y="2.5" width="3.4" height="11" rx="1"/><rect x="9.6" y="2.5" width="3.4" height="11" rx="1"/></svg>'
            : '<svg width="15" height="15" viewBox="0 0 16 16" fill="currentColor"><path d="M4 2.4v11.2c0 .8.9 1.3 1.6.9l8.4-5.6c.6-.4.6-1.4 0-1.8L5.6 1.5C4.9 1.1 4 1.6 4 2.4Z"/></svg>') +
          '</span><span class="res-voice-bars" aria-hidden="true">' +
          bars.map(function (v, i) {
            return '<i class="' + (progress > 0 && i / bars.length < progress ? "is-played" : "") +
              '" style="height:' + Math.round(5 + v * 19) + 'px"></i>';
          }).join("") + '</span><span class="lat res-voice-sec">' + m.voice.durationSec + '&Prime;</span></button>';
      }
      function imageBubbleHtml(c, m) {
        if (badMediaIds[m.id || m.image.src]) return '<p class="res-image-bad">' + c.imageExpired + "</p>";
        var ratio = m.image.width > 0 && m.image.height > 0 ? m.image.width / m.image.height : 4 / 3;
        /* 按原比例装进 236×308 的框：竖图收窄、横图放宽，不拉伸，
           占位高度先定死，图片加载完消息列表不跳。极端长图/宽图把显示
           比例钳在 0.42–2.4 内（只裁边角），免得一张图占满整屏。 */
        var shown = Math.min(2.4, Math.max(0.42, ratio));
        var w = Math.round(Math.min(236, 308 * shown));
        /* 对方图片默认模糊（防色情图突袭）：点一次才看清，再点开大图。
           自己发的直接清晰。不想看就不点，直接举报/拉黑。 */
        var imgKey = String(m.id || m.image.src);
        var revealed = m.from === "me" || !!revealedImages[imgKey];
        return '<button type="button" class="res-image-btn' + (revealed ? "" : " is-blurred") +
          '" data-act="image-open" data-id="' + esc(m.id || "") +
          '" style="width:' + w + 'px;aspect-ratio:' + shown + '" aria-label="' +
          esc(revealed ? c.imageAlt + " · " + c.viewImage : c.imageBlurred + " · " + c.imageReveal) + '">' +
          '<img src="' + esc(m.image.src) + '" alt="' + (revealed ? esc(c.imageAlt) : "") +
          '" draggable="false" decoding="async" loading="lazy" data-media-img="' +
          esc(m.id || "") + '">' +
          (revealed ? "" :
            '<span class="res-image-veil" aria-hidden="true">' +
            '<svg width="26" height="26" viewBox="0 0 24 24" fill="none">' +
            '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" stroke="currentColor" stroke-width="1.7"/>' +
            '<circle cx="12" cy="12" r="3.2" stroke="currentColor" stroke-width="1.7"/></svg>' +
            '<span>' + esc(c.imageBlurred) + '</span><b>' + esc(c.imageReveal) + '</b></span>') +
          '</button>';
      }
      /* 停录音（取消）、停播放、关预览大图：换人/结束/离开聊天统一收尾。 */
      function stopChatMedia() {
        recCancel = true; recTapToSend = false; recReleasedWhileWaiting = false; recPointer = null;
        try { if (recorder && recorder.state === "recording") recorder.stop(); } catch (e) {}
        recorder = null;
        if (recStream) { recStream.getTracks().forEach(function (tr) { tr.stop(); }); recStream = null; }
        if (recTimer) { clearInterval(recTimer); recTimer = null; }
        cancelAnimationFrame(recRaf);
        if (recAudioCtx) { try { recAudioCtx.close(); } catch (e) {} recAudioCtx = null; }
        recUi = null;
        if (voiceAudio) voiceAudio.pause();
        playingId = null; playProgress = 0;
        attachOpen = false; pendingImage = null;
        lightbox = null; lightboxZoom = false; dragOver = false;
        seenMediaIds = {}; badMediaIds = {}; decodedPeaks = {}; decodingPeaks = {}; revealedImages = {};
      }
      /* 发图片/语音：乐观上屏标发送中，上传成功即已送达，失败可重试。
         预览名片只本地上屏、不标送达。 */
      function sendMedia(kind, payload, existingId) {
        var id = existingId || newMediaId();
        var msg = { from: "me", id: id, cmid: id, mime: payload.mime, size: payload.size,
                    blob: payload.blob, at: Date.now() };
        if (kind === "image") msg.image = { src: payload.src, width: payload.width || 0, height: payload.height || 0 };
        else msg.voice = { src: payload.src, durationSec: payload.durationSec || 1, peaks: payload.peaks || [] };
        if (!match || match.kind !== "live") {
          if (existingId) chatLog = chatLog.map(function (x) { return x.id === id ? msg : x; });
          else chatLog.push(msg);
          buzz(18); exampleReply(null);
          lastHtml = ""; render();
          return true;
        }
        if (!liveChat || conn.status !== "online") { toast(C().offlineFirst); return false; }
        if (chatLog.some(function (m) { return m.status === "sending" && m.id !== id; })) {
          toast(C().mediaBusy); return false;
        }
        msg.status = "sending";
        if (existingId) chatLog = chatLog.map(function (x) { return x.id === id ? msg : x; });
        else chatLog.push(msg);
        buzz(18); lastHtml = ""; render();
        uploadMedia(kind, id, payload.blob,
          payload.durationMs || (payload.durationSec ? payload.durationSec * 1000 : undefined)
        ).then(function (res) {
          var cc = C();
          if (res.ok) {
            chatLog.forEach(function (x) {
              if (x.id === id) { x.status = "sent"; if (res.mediaId) x.mediaId = res.mediaId; }
            });
            lastHtml = ""; render(); return;
          }
          chatLog.forEach(function (x) { if (x.id === id) x.status = "failed"; });
          if (res.error === "media_too_large" || res.error === "image_dimensions_too_large") toast(cc.mediaTooLarge);
          else if (res.error === "unsupported_media" || res.error === "bad_duration") toast(kind === "image" ? cc.imageBad : cc.voiceBad);
          else if (res.error === "rate_limited" || res.error === "media_quota" || res.error === "media_storage_full") toast(cc.mediaQuota);
          else if (res.error === "media_not_supported") toast(cc.mediaNotOpen);
          else if (res.error === "partner_gone" || res.error === "not_chatting") toast(cc.partnerGone);
          else toast(cc.mediaFailed);
          lastHtml = ""; render();
        });
        return true;
      }
      function retryMedia(m) {
        if (!m.id || !m.blob) return;
        if (m.image) {
          sendMedia("image", { src: m.image.src, blob: m.blob, mime: m.mime || "image/jpeg",
            size: m.size || m.blob.size, width: m.image.width, height: m.image.height }, m.id);
        } else if (m.voice) {
          sendMedia("voice", { src: m.voice.src, blob: m.blob, mime: m.mime || "audio/webm",
            size: m.size || m.blob.size, durationSec: m.voice.durationSec,
            durationMs: m.voice.durationSec * 1000, peaks: m.voice.peaks }, m.id);
        }
      }
      /* 选图处理：手机相册/电脑文件/粘贴/拖放统一入口。解码后画布
         重编码 JPEG（长边 ≤1600、过大再降），EXIF 与定位随重编码
         全部去掉；先预览确认再发送。 */
      function processImageFile(file) {
        var c = C();
        if (!file || file.type.indexOf("image/") !== 0) { toast(c.imageBad); return; }
        var bmp = null, img = null, url = "";
        var decode = (window.createImageBitmap
          ? createImageBitmap(file, { imageOrientation: "from-image" }).then(function (b) { bmp = b; })
          : Promise.reject(new Error("no bitmap"))
        ).catch(function () {
          url = URL.createObjectURL(file);
          return new Promise(function (resolve, reject) {
            var el = new Image();
            el.onload = function () { img = el; resolve(); };
            el.onerror = function () { reject(new Error("decode failed")); };
            el.src = url;
          });
        });
        decode.then(function () {
          var srcW = bmp ? bmp.width : img ? img.naturalWidth : 0;
          var srcH = bmp ? bmp.height : img ? img.naturalHeight : 0;
          if (!srcW || !srcH) throw new Error("empty image");
          function encode(maxEdge, quality) {
            var scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
            var w = Math.max(1, Math.round(srcW * scale));
            var h = Math.max(1, Math.round(srcH * scale));
            var canvas = document.createElement("canvas");
            canvas.width = w; canvas.height = h;
            var g = canvas.getContext("2d");
            if (!g) return Promise.reject(new Error("no canvas"));
            g.fillStyle = "#0a0b0d"; g.fillRect(0, 0, w, h);
            g.drawImage(bmp || img, 0, 0, w, h);
            return new Promise(function (resolve, reject) {
              canvas.toBlob(function (blob) {
                if (blob) resolve({ blob: blob, w: w, h: h });
                else reject(new Error("encode failed"));
              }, "image/jpeg", quality);
            });
          }
          return encode(1600, 0.84).then(function (out) {
            if (out.blob.size > 900000) return encode(1280, 0.72);
            return out;
          }).then(function (out) {
            if (out.blob.size > 1400000) return encode(1024, 0.6);
            return out;
          });
        }).then(function (out) {
          if (bmp && bmp.close) bmp.close();
          if (url) URL.revokeObjectURL(url);
          attachOpen = false; showPicker = false;
          pendingImage = { src: URL.createObjectURL(out.blob), width: out.w, height: out.h,
                           size: out.blob.size, mime: "image/jpeg", blob: out.blob };
          lastHtml = ""; render();
        }).catch(function () { toast(C().imageBad); });
      }
      /* 流畅度：录音计时/波形、语音播放进度只改局部 DOM，
         不再每 100ms 把整个聊天页 morph 一遍（手机最卡的来源）。 */
      function paintRecUi() {
        if (!recUi || !colEl) return;
        var bar = colEl.querySelector(".res-rec-bar");
        if (!bar) { lastHtml = ""; render(); return; }
        var time = bar.querySelector(".res-rec-time");
        if (time) time.textContent = fmtClock(recUi.elapsed);
        bar.setAttribute("aria-label", C().recording + " " + fmtClock(recUi.elapsed));
        var bars = bar.querySelectorAll(".res-rec-bars i");
        var peaks = resamplePeaks(recUi.peaks, 24);
        for (var i = 0; i < bars.length && i < peaks.length; i++)
          bars[i].style.height = Math.round(4 + peaks[i] * 18) + "px";
        var prog = bar.querySelector(".res-rec-progress i");
        if (prog) prog.style.width = Math.min(100, (recUi.elapsed / MAX_VOICE_SEC) * 100) + "%";
      }
      function paintVoiceProgress(key) {
        if (!colEl) return;
        var btn = colEl.querySelector('.res-voice[data-id="' + key + '"]') ||
          colEl.querySelector(".res-voice.is-playing");
        if (!btn) return;
        var bars = btn.querySelectorAll(".res-voice-bars i");
        for (var i = 0; i < bars.length; i++)
          bars[i].classList.toggle("is-played", playProgress > 0 && i / bars.length < playProgress);
      }
      /* 语音播放：全聊天只播一条，再点暂停，播完复位。 */
      function toggleVoice(m) {
        if (!m.voice) return;
        var key = m.id || m.voice.src.slice(0, 64);
        if (playingId === key) {
          if (voiceAudio) voiceAudio.pause();
          playingId = null; playProgress = 0; lastHtml = ""; render(); return;
        }
        if (voiceAudio) voiceAudio.pause();
        var audio = new Audio(m.voice.src);
        voiceAudio = audio;
        var lastBar = -1;
        audio.ontimeupdate = function () {
          if (audio.duration > 0 && isFinite(audio.duration)) {
            playProgress = Math.min(1, audio.currentTime / audio.duration);
            var bar = Math.floor(playProgress * 28);
            if (bar !== lastBar) { lastBar = bar; paintVoiceProgress(key); }
          }
        };
        audio.onended = function () { playingId = null; playProgress = 0; lastHtml = ""; render(); };
        audio.onerror = function () {
          playingId = null; playProgress = 0; toast(C().voiceBad); lastHtml = ""; render();
        };
        playingId = key; playProgress = 0; lastHtml = ""; render();
        var p = audio.play();
        if (p && p.catch) p.catch(function () {
          playingId = null; toast(C().voiceBad); lastHtml = ""; render();
        });
      }
      /* 按住录音：按下请求麦克风（首次授权时松手则转轻点发送），
         上滑 >72px 取消，松开发送，最长 60 秒自动发送。 */
      function finishRecordingUi() {
        if (recTimer) { clearInterval(recTimer); recTimer = null; }
        cancelAnimationFrame(recRaf);
        if (recAudioCtx) { try { recAudioCtx.close(); } catch (e) {} recAudioCtx = null; }
        if (recStream) { recStream.getTracks().forEach(function (tr) { tr.stop(); }); recStream = null; }
        recorder = null; recTapToSend = false; recReleasedWhileWaiting = false;
        recUi = null; lastHtml = ""; render();
      }
      function stopRecording(cancelled) {
        if (!recorder) { finishRecordingUi(); return; }
        recCancel = cancelled;
        if (recorder.state === "recording") recorder.stop();
        else finishRecordingUi();
      }
      function startRecording() {
        var c = C();
        if (recUi || recorder) return;
        if (match && match.kind === "live" && mediaCapable === false) { toast(c.mediaNotOpen); return; }
        if (match && match.kind === "live" && (!liveChat || conn.status !== "online")) {
          toast(c.offlineFirst); return;
        }
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia ||
            typeof MediaRecorder === "undefined") { toast(c.micUnsupported); return; }
        recCancel = false; recReleasedWhileWaiting = false; recTapToSend = false;
        recUi = { phase: "waiting", elapsed: 0, cancel: false, peaks: [], tapToSend: false };
        lastHtml = ""; render();
        navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true }
        }).then(function (stream) {
          if (view !== "chat") {
            stream.getTracks().forEach(function (tr) { tr.stop(); });
            recUi = null; lastHtml = ""; render(); return;
          }
          recStream = stream;
          var mime = ["audio/webm;codecs=opus", "audio/mp4", "audio/aac", "audio/ogg;codecs=opus"]
            .filter(function (tp) {
              try { return MediaRecorder.isTypeSupported(tp); } catch (e) { return false; }
            })[0] || "";
          var rec;
          try {
            var opts = { audioBitsPerSecond: 32000 };
            if (mime) opts.mimeType = mime;
            rec = new MediaRecorder(stream, opts);
          } catch (e) {
            stream.getTracks().forEach(function (tr) { tr.stop(); });
            recStream = null; recUi = null; toast(C().micUnsupported);
            lastHtml = ""; render(); return;
          }
          recMime = rec.mimeType || mime || "audio/webm";
          recChunks = []; recPeaks = [];
          rec.ondataavailable = function (e) { if (e.data.size > 0) recChunks.push(e.data); };
          rec.onstop = function () {
            var cancelled = recCancel;
            var durationSec = Math.max(0, (Date.now() - recStartAt) / 1000);
            var blob = new Blob(recChunks, { type: recMime });
            var peaks = resamplePeaks(recPeaks, 28);
            finishRecordingUi();
            if (cancelled) return;
            if (durationSec < 0.6 || blob.size === 0) { toast(C().voiceTooShort); return; }
            sendMedia("voice", {
              src: URL.createObjectURL(blob), blob: blob, mime: recMime, size: blob.size,
              durationSec: Math.min(MAX_VOICE_SEC, Math.max(1, Math.round(durationSec))),
              durationMs: Math.round(durationSec * 1000), peaks: peaks
            });
          };
          recorder = rec; recStartAt = Date.now();
          rec.start(250);
          /* 首次授权期间已松手：转轻点发送，不逼用户一直按着等弹窗。 */
          recTapToSend = recReleasedWhileWaiting;
          recUi = { phase: "recording", elapsed: 0, cancel: false, peaks: [], tapToSend: recTapToSend };
          buzz(24); lastHtml = ""; render();
          /* 实测波形：AnalyserNode RMS 采样，气泡波形是真声音形状。 */
          try {
            var Ctx = window.AudioContext || window.webkitAudioContext;
            if (Ctx) {
              var ctx = new Ctx();
              recAudioCtx = ctx;
              var source = ctx.createMediaStreamSource(stream);
              var analyser = ctx.createAnalyser();
              analyser.fftSize = 256;
              source.connect(analyser);
              var buf = new Uint8Array(analyser.fftSize), last = 0;
              var loop = function (now) {
                if (!recorder) return;
                if (now - last > 110) {
                  last = now;
                  analyser.getByteTimeDomainData(buf);
                  var sum = 0;
                  for (var i = 0; i < buf.length; i++) {
                    var d = (buf[i] - 128) / 128; sum += d * d;
                  }
                  recPeaks.push(Math.min(1, Math.sqrt(sum / buf.length) * 3.4));
                  if (recPeaks.length > 300) recPeaks.shift();
                  if (recUi && recUi.phase === "recording") {
                    recUi.peaks = recPeaks.slice(-36);
                    paintRecUi();
                  }
                }
                recRaf = requestAnimationFrame(loop);
              };
              recRaf = requestAnimationFrame(loop);
            }
          } catch (e) { /* 波形采样失败不挡录音，气泡用均匀柱 */ }
          recTimer = setInterval(function () {
            var elapsed = (Date.now() - recStartAt) / 1000;
            if (elapsed >= MAX_VOICE_SEC) { stopRecording(false); return; }
            if (recUi && recUi.phase === "recording") {
              recUi.elapsed = elapsed; paintRecUi();
            }
          }, 100);
        }).catch(function () {
          recUi = null; toast(C().micDenied); lastHtml = ""; render();
        });
      }
      function micPointerDown(e, btn) {
        e.preventDefault();
        try { if (btn) btn.setPointerCapture(e.pointerId); } catch (err) {}
        if (recUi && recUi.phase === "recording" && recTapToSend) { stopRecording(false); return; }
        recPointer = { id: e.pointerId, startY: e.clientY };
        startRecording();
      }
      function micPointerMove(e) {
        if (!recPointer || recPointer.id !== e.pointerId || recTapToSend) return;
        var cancel = recPointer.startY - e.clientY > 72;
        recCancel = cancel;
        if (recUi && recUi.cancel !== cancel) {
          recUi.cancel = cancel; lastHtml = ""; render();
        }
      }
      function micPointerUp(e) {
        if (!recPointer || recPointer.id !== e.pointerId) return;
        recPointer = null;
        if (!recorder) { recReleasedWhileWaiting = true; return; }
        if (recTapToSend) return;
        stopRecording(recCancel);
      }
      function micPointerCancel() {
        recPointer = null;
        if (recorder && !recTapToSend) stopRecording(true);
        else recReleasedWhileWaiting = true;
      }

      /* ---------- 界面小件（与个人版同结构） ---------- */
      var wrapEl, colEl, toastEl, toastTimer = null;
      var lastHtml = "", lastNums = {}, lastView = "", prevChatLen = 0, prevTyping = false;
      var renderBatch = 0, renderDirty = false, typingTimer = null;
      function toast(msg) {
        if (!toastEl) return;
        toastEl.textContent = msg; toastEl.classList.add("is-show");
        clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastEl.classList.remove("is-show"); }, 2600);
      }
      function scrollWrapTop() { if (wrapEl) wrapEl.scrollTop = 0; }
      function connLabel(c) {
        return conn.status === "online" ? c.connOnline : conn.status === "connecting" ? c.connConnecting : c.connOffline;
      }
      function connBadge(c) {
        var diagTitle = connDiag.host + " · " + connDiag.transport +
          (connDiag.failures ? " · retry " + connDiag.failures : "") +
          (connDiag.lastError ? " · " + connDiag.lastError : "");
        return '<span class="res-demo-badge res-conn-badge is-' + conn.status + '" role="status" title="' +
          esc(diagTitle) + '">' + connLabel(c) + "</span>";
      }
      function liveDot(gold, dim) {
        return '<span class="res-live-dot' + (dim ? " is-dim" : gold ? " is-gold" : "") + '" aria-hidden="true"></span>';
      }
      function numHtml(key, value, cls) {
        if (value == null) return '<span class="lat" aria-hidden="true">—</span>';
        var from = lastNums[key];
        var pop = from != null && from !== value;
        lastNums[key] = value;
        return '<span class="lat res-num' + (pop ? " is-pop" : "") + (cls ? " " + cls : "") +
          '" data-anim-num="' + value + '" data-anim-from="' + (from == null ? value : from) + '">' + value + "</span>";
      }
      function animateNums(root) {
        if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        root.querySelectorAll("[data-anim-num]").forEach(function (el) {
          var to = Number(el.dataset.animNum), from = Number(el.dataset.animFrom);
          if (!isFinite(to) || !isFinite(from) || from === to) return;
          var t0 = performance.now();
          function step(t) {
            var k = Math.min(1, Math.max(0, (t - t0) / 650));
            var eased = 1 - Math.pow(1 - k, 3);
            var v = Math.min(Math.max(from, to), Math.max(Math.min(from, to), Math.round(from + (to - from) * eased)));
            el.textContent = v;
            if (k < 1) requestAnimationFrame(step);
          }
          requestAnimationFrame(step);
        });
      }
      var fxObserver = null;
      function watchFx(root) {
        if (!root || typeof IntersectionObserver === "undefined") return;
        if (!fxObserver) {
          fxObserver = new IntersectionObserver(function (es) {
            es.forEach(function (e) { e.target.classList.toggle("fx-paused", !e.isIntersecting); });
          }, { rootMargin: "60px" });
        }
        root.querySelectorAll(root === document.body ? "[data-res-entry]" : ".res-entry,.res-presence,.res-taste,.res-dual").forEach(function (el) {
          if (!el.dataset.fxWatched) { el.dataset.fxWatched = "1"; fxObserver.observe(el); }
        });
      }
      function dualHtml(c, ready) {
        var p = conn.presence;
        var modes = [
          { mode: "same", title: c.sameMode, sub: c.sameModeSub, cls: "is-same", queue: p ? p.queueSame : null, icon: "◎" },
          { mode: "random", title: c.randomMode, sub: c.randomModeSub, cls: "is-random", queue: p ? p.queueRandom : null, icon: "⚄" }
        ];
        return '<div class="res-dual">' + modes.map(function (m) {
          var aria = ready
            ? m.title + " — " + m.sub + " · " + (m.queue == null ? connLabel(c) : c.waitingNow(m.queue))
            : m.title + " — " + c.modeNeedTaste;
          var parts = c.waitingNow(0).split("0");
          return '<button type="button" data-act="' + (ready ? "match" : "setup") + '" data-mode="' + m.mode +
            '" aria-label="' + esc(aria) + '" class="res-dual-btn ' + m.cls + (ready ? " is-ready" : " is-locked") + '">' +
            '<span class="res-dual-shine" aria-hidden="true"></span>' +
            '<span class="res-dual-icon" aria-hidden="true">' + m.icon + "</span>" +
            '<span class="res-dual-copy"><span class="res-dual-title">' + m.title + "</span>" +
            '<span class="res-dual-sub">' + (ready ? m.sub : c.modeNeedTaste) + "</span></span>" +
            '<span class="res-dual-queue">' +
            (m.queue == null ? '<span aria-hidden="true">—</span>'
              : esc(parts[0]) + numHtml("queue-" + m.mode, m.queue) + esc(parts[1] || "")) +
            "</span>" +
            '<span class="res-dual-chev" aria-hidden="true">›</span></button>';
        }).join("") + "</div>";
      }
      function fanHtml(names, fog, small, highlight) {
        var slots = [
          { left: "50%", w: small ? 92 : 132, rot: 0, z: 5, y: 0 },
          { left: "31%", w: small ? 76 : 108, rot: -7, z: 4, y: 10 },
          { left: "69%", w: small ? 76 : 108, rot: 7, z: 4, y: 10 },
          { left: "14%", w: small ? 62 : 88, rot: -13, z: 3, y: 22 },
          { left: "86%", w: small ? 62 : 88, rot: 13, z: 3, y: 22 }
        ];
        return '<div class="res-fan" style="height:' + (small ? 132 : 196) + 'px"' + (fog ? ' aria-hidden="true"' : "") + ">" +
          names.map(function (n, i) {
            var slot = slots[i], card = cardOf(n);
            if (!slot || !card) return "";
            var lit = !!(highlight && highlight.indexOf(n) >= 0);
            return '<div class="res-fan-card' + (lit ? " is-common" : "") + '" style="left:' + slot.left + ";width:" + slot.w + "px;z-index:" + (lit ? 6 : slot.z) +
              ";--fan-y:" + slot.y + "px;--fan-rot:" + slot.rot + "deg;--fan-delay:" + (i * 90) + "ms" +
              ";border-color:" + (lit ? "rgba(255,215,106,.98)" : i === 0 ? "rgba(232,213,168,.9)" : "rgba(200,204,212,.35)") +
              ";box-shadow:" + (lit ? "0 18px 44px rgba(0,0,0,.75),0 0 34px rgba(255,205,92,.55)" : i === 0 ? "0 18px 44px rgba(0,0,0,.75),0 0 26px rgba(205,178,135,.28)" : "0 12px 30px rgba(0,0,0,.65)") + '">' +
              '<img src="' + (small ? imgOf(card) : fullImgOf(card)) + '" alt="' + (fog ? "" : esc(n)) + '" draggable="false" loading="lazy" decoding="async"' +
              (fog ? ' style="filter:grayscale(1) brightness(.32) contrast(1.15) blur(3px)"' : "") + ">" +
              (fog ? '<span class="res-fan-q">?</span>'
                : '<span class="lat res-fan-name">' + esc(n) + "</span>" +
                  (lit ? '<span class="res-fan-star" aria-hidden="true">★</span>' : "")) + "</div>";
          }).join("") + "</div>";
      }
      function styleBarsHtml(names, gold) {
        return '<div class="res-bars">' + topStyles(names).map(function (s, i) {
          return '<div class="res-bar-row" style="--bar-delay:' + (i * 130) + 'ms">' +
            '<span class="lat">' + esc(poolName(s.pool)) + '</span><span class="lat res-bar-pct">' + s.pct + "%</span>" +
            '<div class="res-bar-track"><i style="width:' + s.pct + "%;--bar-w:" + s.pct + "%;background:" +
            (gold === false ? "linear-gradient(90deg,#4a5568,#c8ccd4)" : "linear-gradient(90deg,#8a744a,#e8d5a8)") + '"></i></div></div>';
        }).join("") + "</div>";
      }
      function cardFaceHtml(c, code, names, tier, badge, headline, footLeft) {
        var tierColor = tier ? RAR[tier].color : "#e8d5a8";
        return '<div class="res-card" style="border-color:' + (tier ? tierColor + "88" : "rgba(205,178,135,.55)") + '">' +
          '<span class="res-card-sheen" aria-hidden="true"></span><div class="res-card-frame" aria-hidden="true"></div>' +
          '<div class="res-card-head"><span class="lat res-card-eyebrow">SAME FREQUENCY</span>' +
          '<span class="res-card-badge" style="border-color:' + tierColor + "99;color:" + tierColor + '">' +
          esc(tier ? tierName(tier) + c.tierSuffix : badge) + "</span></div>" +
          '<div class="res-card-title" lang="zh">同 频</div>' +
          '<div class="lat res-card-code">' + esc(code) + "</div>" +
          '<div class="res-card-divider" aria-hidden="true"><i></i><b></b><i></i></div>' +
          fanHtml(names) +
          '<div class="lat res-card-names">' + names.map(esc).join(" · ") + "</div>" +
          (headline ? '<div class="res-card-headline">' + esc(headline) + "</div>" : "") +
          styleBarsHtml(names) +
          '<div class="res-card-foot"><span>' + esc(footLeft || c.styleWeight) + '</span><span class="lat">UDG GACHA · by D.KAI</span></div></div>';
      }
      function songRowHtml(name, tag, rich, song) {
        var card = cardOf(name);
        var title = song ? (song.title || "") : (card ? card.work : "");
        var url = song ? song.url : (card ? card.link : null);
        /* 歌卡链接只认网易云 https：javascript:/data:/外站一律丢弃（防恶意链接注入）。
           点歌不再直接外跳（2026-12-26 闪退修复）：微信/内置浏览器/PWA 里
           target=_blank 会被当同页跳转，整页被带去网易云、聊天当场没了。
           现在整行点开站内播放层，在这里听，聊天连接不断。 */
        if (url && !/^https:\/\/(music\.163\.com|y\.music\.163\.com)\//.test(url)) url = null;
        var playable = !!(card && (url || card.ne));
        var playLabel = (lang() === "zh" ? "在这里听 " : "Listen here ") + name + " " + title;
        return '<div class="res-song' + (rich ? " is-rich" : "") + (playable ? " is-playable" : "") + '"' +
          (playable ? ' data-act="song-open" data-name="' + esc(name) + '"' : "") + ">" +
          (card ? '<img src="' + imgOf(card) + '" alt="" draggable="false">' : "") +
          '<div class="res-song-main">' +
          (tag ? '<div class="res-song-tag">' + esc(tag) + "</div>" : "") +
          '<div class="lat res-song-name">' + esc(name) + "</div>" +
          '<div class="res-song-work">' + esc(title) + "</div></div>" +
          (playable ? '<button type="button" class="res-song-link" data-act="song-open" data-name="' +
            esc(name) + '" aria-label="' + esc(playLabel) + '">♪</button>' : "") +
          "</div>";
      }
      function topBarHtml(c) {
        /* 五入口已搬到匹配页下方直接摆出来，右上 ··· 只在配到/接歌/
           猜本命时保留（举报拉黑等当下操作），其余页面留空位保标题居中。 */
        var contextual = !!(match && (view === "reveal" || view === "fog" || view === "connect"));
        return '<div class="res-topbar">' +
          '<button type="button" data-act="back" aria-label="' + esc(c.back) + '" class="res-back">' +
          '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M10 2 4 8l6 6" stroke="#c8ccd4" stroke-width="1.8" stroke-linecap="round"/></svg></button>' +
          '<div class="res-top-center"><div class="res-top-title" lang="zh">' + c.title + '</div>' +
          '<div class="lat res-top-sub">' + c.sub + "</div></div>" +
          (contextual
            ? '<button type="button" data-act="menu-open" aria-label="' + esc(c.moreMenu) + '" class="res-menu-btn">···</button>'
            : '<span class="res-top-spacer" aria-hidden="true"></span>') + "</div>";
      }
      function drawerHtml(c) {
        if (!menuOpen) return "";
        var html = '<div class="res-drawer-wrap" role="dialog" aria-modal="true" aria-label="' + esc(c.moreMenu) + '">' +
          '<button type="button" class="res-drawer-scrim" data-act="menu-close" aria-label="' + esc(c.back) + '"></button>' +
          '<div class="res-drawer"><div class="res-drawer-head"><span>' + esc(c.moreMenu.split("：")[0].split(":")[0]) + "</span>" +
          '<button type="button" data-act="menu-close" aria-label="' + esc(c.back) + '">✕</button></div>';
        if (match && (view === "reveal" || view === "fog" || view === "chat" || view === "connect")) {
          if (match.kind !== "live" && view === "reveal") {
            html += '<button type="button" class="res-drawer-item" data-act="connect">' + c.connectFirst + "</button>" +
              '<button type="button" class="res-drawer-item" data-act="fog">' + c.fogOptional + "</button>";
          }
          if (view === "chat") {
            html += '<button type="button" class="res-drawer-item" data-act="end-chat" aria-label="' +
              esc(c.settleBtn + " — " + c.settleSub) + '">' + c.settleBtn +
              "<span>" + c.settleSub + "</span></button>";
          }
          html += '<button type="button" class="res-drawer-item" data-act="toggle-report" aria-expanded="' + showReport + '">' + c.report + "</button>";
          if (showReport) {
            html += '<div class="res-report-row" role="group" aria-label="' + esc(c.report) + '">' +
              ["sexual_image", "minor", "sexual", "harassment", "scam", "impersonation", "spam", "other"].map(function (cat) {
                return '<button type="button" class="res-chip" data-act="report" data-cat="' + cat + '">' + c.reportCats[cat] + "</button>";
              }).join("") + '<p class="res-report-hint">' + esc(c.reportHint) + "</p></div>";
          }
          html += '<button type="button" class="res-drawer-item is-danger" data-act="block">' + c.block + "</button>";
        }
        /* 聊过的人/改本命/我的名片/接歌链/规则已搬到匹配页下方，
           抽屉只留当下这局的操作（结束/举报/拉黑等），不重复。 */
        html += "</div></div>";
        return html;
      }

      /* ---------- 五入口：两大按钮下方玻璃卡网格，直接看清不用找 ---------- */
      function homeNavHtml(c, hasFav) {
        var zh = lang() === "zh";
        var icon = function (paths) {
          return '<span class="res-home-nav-icon" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" ' +
            'stroke-linecap="round" stroke-linejoin="round">' + paths + "</svg></span>";
        };
        /* 卡面副标题用短版不截断，aria 保留完整说明 */
        var items = [
          { act: "book", title: c.book, aria: c.bookSub,
            sub: book.length ? (zh ? "已聊过 " + book.length + " 人" : book.length + " met") : (zh ? "聊过的人都在这" : "Your matches"),
            icon: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3 2.7-4.5 5.5-4.5s4.9 1.5 5.5 4.5"/>' +
              '<circle cx="17" cy="9" r="2.6"/><path d="M16.2 14.7c2.2.2 3.8 1.6 4.3 4.3"/>' },
          { act: "setup", title: c.editFav, aria: c.editTasteSub,
            sub: hasFav ? (zh ? "换 5 位本命" : "Change top 5") : (zh ? "先选 5 位" : "Pick 5 first"),
            icon: '<path d="M12 3.6l2.5 5.1 5.6.8-4 4 1 5.6-5.1-2.7-5 2.7 1-5.6-4-4 5.6-.8z"/>' },
          { act: hasFav ? "card" : "setup", title: c.myCard, aria: c.myCardSub,
            sub: hasFav ? (zh ? "名片与同频码" : "Card & code") : (zh ? "选好本命就能看" : "Pick favorites"),
            icon: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="8.5" cy="11" r="2"/>' +
              '<path d="M5.8 16.2c.5-1.5 1.5-2.2 2.7-2.2s2.2.7 2.7 2.2"/><path d="M14.5 9.5h4M14.5 13h4"/>' },
          { act: "chain", title: c.chain, aria: c.chainSub,
            sub: zh ? "一人接一首" : "Trade tracks",
            icon: '<path d="M9 18V6l10-2v11"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="15" r="2.5"/>' },
          { act: "rules", title: c.rulesNav, aria: c.rulesSub, sub: c.rulesSub, wide: true,
            icon: '<path d="M12 3l7 2.6v5.2c0 4.6-3 7.8-7 9.7-4-1.9-7-5.1-7-9.7V5.6z"/><path d="M9 11.5l2 2 4-4.5"/>' }
        ];
        return '<nav class="res-home-nav" aria-label="' + esc(c.moreMenu) + '">' +
          '<p class="res-home-nav-head">' + (zh ? "我的同频" : "MY FREQUENCY") + "</p>" +
          '<div class="res-home-nav-grid">' + items.map(function (it) {
            return '<button type="button" class="res-home-nav-item' + (it.wide ? " is-wide" : "") +
              '" data-act="' + it.act + '" aria-label="' + esc(it.title + " — " + it.aria) + '">' +
              icon(it.icon) +
              '<span class="res-home-nav-copy"><span class="res-home-nav-title">' + esc(it.title) + "</span>" +
              '<span class="res-home-nav-sub">' + esc(it.sub) + "</span></span>" +
              '<span class="res-home-nav-chev" aria-hidden="true">›</span></button>';
          }).join("") + "</div></nav>";
      }

      /* ---------- 匹配页（简单版：卡扇 + 一句话 + 两大按钮 + 五入口） ---------- */
      function homeHtml(c) {
        var ready = tasteReady();
        var hasFav = !!(taste && taste.favorites && taste.favorites.length === 5);
        var pres = conn.presence;
        var online = pres ? pres.online : null;
        var html = '<section class="res-home">' +
          '<div class="res-home-top"><span class="res-online-pill" role="status">' +
          liveDot(conn.status !== "online") +
          (online == null ? connLabel(c) : c.onlineNow(online)) + "</span>" +
          '<span class="res-home-top-note">' +
          (lang() === "zh" ? "地下音乐 · 抽卡匹配" : "Underground music · pull & match") + "</span></div>";
        if (hasFav) {
          html += fanHtml(taste.favorites) +
            '<p class="res-fan-label"><button type="button" class="res-fan-label-btn" data-act="setup" aria-label="' +
            esc(c.myFavLabel + " — " + c.editTasteSub) + '">' + c.myFavLabel +
            ' <span aria-hidden="true">›</span></button></p>';
        } else {
          html += '<div class="res-fan-empty" aria-hidden="true">' +
            [0, 1, 2, 3, 4].map(function () { return '<span class="res-fan-empty-card">?</span>'; }).join("") + "</div>";
        }
        html += '<h2 class="res-hero-title">' + c.heroLine1 + "<br>" +
          '<span class="res-hero-gold">' + c.heroLine2a + "</span>" + c.heroLine2b + "</h2>" +
          '<p class="res-hero-sub">' + (ready ? c.matchBody : c.entrySubNew) + "</p>" +
          dualHtml(c, ready) +
          '<p class="res-pool-note">' + c.unlimitedNote + " · 18+</p>" +
          homeNavHtml(c, hasFav);
        if (hasFav) {
          var dkaiNames = DKAI_IDS.map(function (id) { var card = cardById(id); return card ? card.name : ""; }).filter(Boolean);
          html += '<details class="res-more"><summary>' + c.morePlay + "</summary>" +
            '<button type="button" class="res-panel res-panel-btn" data-act="dkai">' +
            '<span class="res-panel-head"><h3>' + c.dkai + '</h3><span aria-hidden="true">→</span></span>' +
            '<span class="res-lede">' + c.dkaiNote + "：" + dkaiNames.map(esc).join(" · ") + "</span></button>" +
            '<div class="res-panel"><div class="res-panel-head"><h3>' + c.inviteTitle + "</h3></div>" +
            '<p class="res-lede">' + c.inviteBody + "</p>" +
            '<p class="lat res-my-code">' + esc(encodeInvite(taste.favorites, taste.language || "both")) + "</p>" +
            '<div class="res-chat-input"><input data-role="invite" aria-label="' + esc(c.invitePaste) +
            '" placeholder="SF1-…" maxlength="24" autocapitalize="characters" value="' + esc(inviteRaw) + '">' +
            '<button type="button" class="res-btn-main" data-act="invite">' + c.inviteGo + "</button></div></div></details>";
        }
        return html + "</section>";
      }

      /* ---------- 选本命（只选 5 位，风格自动算） ---------- */
      function setupHtml(c) {
        if (!draft) openSetup();
        var owned = ownedNames();
        var all = artists();
        var poolCount = function (id) { return all.filter(function (a) { return a.pool === id; }).length; };
        var list = all.filter(function (a) {
          if (draftPool !== "all" && a.pool !== draftPool) return false;
          if (draftQuery && a.name.toLowerCase().indexOf(draftQuery.trim().toLowerCase()) < 0) return false;
          return true;
        });
        var html = '<section class="res-mt4"><h2 class="res-h2">' + c.setupTitle + '</h2><p class="res-lede">' + c.setupNote + "</p>";
        html += '<p class="res-section-note res-pick-hint">' + c.pickFavHint + " " + c.selected(draft.favorites.length) + "</p>";
        html += '<div class="res-tray" aria-label="' + esc(c.selected(draft.favorites.length)) + '">' +
          [0, 1, 2, 3, 4].map(function (i) {
            var n = draft.favorites[i];
            if (!n) return '<div class="res-tray-slot is-empty"><span>' + (i + 1) + "</span></div>";
            var card = cardOf(n);
            return '<button type="button" class="res-tray-slot" data-act="pick" data-name="' + esc(n) +
              '" aria-label="' + esc(n + " · " + c.artistUnpick) + '">' +
              (card ? '<img src="' + imgOf(card) + '" alt="" draggable="false">' : "") +
              '<span class="res-tray-no">' + (i + 1) + '</span><span class="lat res-tray-name">' + esc(n) + "</span></button>";
          }).join("") + "</div>";
        html += '<input data-role="search" aria-label="' + esc(c.search) + '" placeholder="' + esc(c.search) +
          '" class="res-search" type="search" value="' + esc(draftQuery) + '">';
        html += '<p class="res-section-note res-pool-hint">' + c.poolHint + "</p>";
        html += '<div class="res-pool-chips" role="group" aria-label="' + esc(c.poolHint) + '">' +
          '<button type="button" aria-pressed="' + (draftPool === "all") + '" data-act="pool" data-pool="all" aria-label="' +
          esc(c.poolChipAria(c.all, all.length)) + '" class="res-chip' + (draftPool === "all" ? " is-picked" : "") + '">' +
          c.all + ' <span class="res-chip-count">' + all.length + "</span></button>" +
          pools().map(function (p) {
            return '<button type="button" aria-pressed="' + (draftPool === p.id) + '" data-act="pool" data-pool="' + p.id +
              '" aria-label="' + esc(c.poolChipAria(poolShort(p.id), poolCount(p.id))) +
              '" class="res-chip lat' + (draftPool === p.id ? " is-picked" : "") + '">' +
              esc(poolShort(p.id)) + ' <span class="res-chip-count">' + poolCount(p.id) + "</span></button>";
          }).join("") +
          '<button type="button" aria-pressed="' + (draftPool === "other") + '" data-act="pool" data-pool="other" aria-label="' +
          esc(c.poolChipAria(poolName("other"), poolCount("other"))) +
          '" class="res-chip' + (draftPool === "other" ? " is-picked" : "") + '">' +
          esc(poolName("other")) + ' <span class="res-chip-count">' + poolCount("other") + "</span></button></div>";
        html += '<div class="res-artist-grid">' + list.map(function (a, i) {
          var isOwned = !!owned[a.name];
          var idx = draft.favorites.indexOf(a.name);
          var eager = draftPool !== "all" || draftQuery.trim() !== "" || i < 36;
          return '<button type="button" data-act="pick" data-name="' + esc(a.name) + '" aria-pressed="' + (idx >= 0) +
            '" aria-label="' + esc(a.name + " · " + (isOwned ? c.ownedLit : c.notOwned) + " · " + (idx >= 0 ? c.artistUnpick : c.artistPick)) +
            '" style="animation-delay:' + (Math.min(i, 16) * 22) + 'ms" class="res-artist' +
            (idx >= 0 ? " is-picked" : "") + (isOwned ? "" : " is-dim") + '">' +
            '<img src="' + imgOf(a) + '" data-full="' + fullImgOf(a) + '" alt="" draggable="false" loading="' +
            (eager ? "eager" : "lazy") + '" decoding="async">' +
            '<span class="lat res-artist-name">' + esc(a.name) + "</span>" +
            '<span class="res-artist-meta"><i style="background:' + RAR[a.tier].color + '" aria-hidden="true"></i>' +
            esc(poolName(a.pool)) + "</span>" +
            (!isOwned ? '<span class="res-artist-unowned">' + c.notOwned + "</span>" : "") +
            (idx >= 0 ? '<span class="res-artist-no">' + (idx + 1) + "</span>" : "") + "</button>";
        }).join("") + "</div>";
        var ready = draft.favorites.length === 5 && draft.ageConfirmed;
        var saveLabel = draft.favorites.length !== 5
          ? c.needFive(5 - draft.favorites.length) + " · " + c.selected(draft.favorites.length)
          : draft.ageConfirmed ? c.saveCard : c.needAge;
        html += '<div class="res-setup-foot">' +
          '<div class="res-lang-row" role="group" aria-label="' + esc(c.langTag) + '"><span>' + c.langTag + "</span>" +
          [["zh", c.langZh], ["en", c.langEn], ["both", c.langBoth]].map(function (o) {
            return '<button type="button" aria-pressed="' + (draft.language === o[0]) + '" data-act="lang" data-lang="' + o[0] +
              '" class="res-chip' + (draft.language === o[0] ? " is-picked" : "") + '">' + o[1] + "</button>";
          }).join("") + "</div>" +
          '<label class="res-age-row"><input type="checkbox" data-role="age"' + (draft.ageConfirmed ? " checked" : "") +
          ' aria-label="' + esc(c.ageConfirm) + '"><span>' + c.ageConfirm + "</span></label>" +
          '<button type="button" class="res-btn-main res-btn-big" data-act="save-taste"' + (ready ? "" : " disabled") + ">" +
          saveLabel + "</button></div>";
        return html + "</section>";
      }

      /* ---------- 我的名片 ---------- */
      function cardHtml(c) {
        var invite = encodeInvite(taste.favorites, taste.language || "both");
        return '<section class="res-mt4"><h2 class="res-h2">' + c.cardTitle + "</h2>" +
          '<div class="res-poster-glass">' +
          cardFaceHtml(c, myCode(), taste.favorites, null, c.myCard,
            c.headliner + " " + taste.favorites[0],
            c.langTag + " · " + c.langName[taste.language || "both"]) +
          "</div>" +
          dualHtml(c, tasteReady()) +
          '<p class="res-pool-note">' + c.unlimitedNote + "</p>" +
          '<div class="res-actions">' +
          '<button type="button" class="res-btn" data-act="poster-mine">' + c.savePoster + "</button>" +
          '<button type="button" class="res-btn" data-act="copy-code">' + c.copyCode + "</button>" +
          '<button type="button" class="res-btn" data-act="setup">' + c.editFav + "</button></div>" +
          '<p class="lat res-invite-line">' + esc(invite) + "</p></section>";
      }

      /* ---------- 等待页（雷达扫卡扇，30 秒给更快选择） ---------- */
      function searchingHtml(c) {
        var pres = conn.presence;
        var waited = Math.max(0, Math.floor((Date.now() - searchStart) / 1000));
        var queue = pres ? (mode === "same" ? pres.queueSame : pres.queueRandom) : null;
        var other = mode === "same" ? "random" : "same";
        return '<section class="res-searching" role="status" aria-label="' +
          esc((mode === "same" ? c.searchingSame : c.searchingRandom) + " · " + connLabel(c)) + '">' +
          '<div class="res-radar" aria-hidden="true">' +
          '<span class="res-radar-ring"></span><span class="res-radar-ring is-2"></span><span class="res-radar-ring is-3"></span>' +
          '<span class="res-radar-sweep"></span><span class="res-radar-core"></span></div>' +
          fanHtml(taste ? taste.favorites : [], false, true) +
          '<h2 class="res-searching-title">' + (mode === "same" ? c.searchingSame : c.searchingRandom) +
          '<span class="res-typing-dots" aria-hidden="true"><i></i><i></i><i></i></span></h2>' +
          '<p class="res-lede res-searching-sub">' +
          (conn.status !== "online" ? c.searchingOffline
            : queue != null && queue <= 1 ? c.firstInLine
            : mode === "same" ? c.searchingSub : c.searchingRandomSub) + "</p>" +
          '<p class="res-searching-queue">' + liveDot(conn.status !== "online") +
          "<span>" + (queue == null ? connLabel(c) : c.waitingNow(queue)) +
          (pres ? " · " + c.onlineNow(pres.online) : "") +
          ' · <span class="lat">' + c.searchingWaited(waited) + "</span></span></p>" +
          (waited >= 30 && conn.status === "online"
            ? '<button type="button" class="res-btn-main res-btn-big" data-act="switch-mode" data-mode="' + other + '">' +
              (mode === "same" ? c.switchFaster : c.switchSame) +
              '<span class="res-btn-sub">' + c.searchingHonest + "</span></button>"
            : "") +
          '<button type="button" class="res-btn res-btn-big" data-act="cancel-search">' + c.searchingCancel + "</button></section>";
      }

      /* ---------- 揭晓仪式 / 雾影 / 接一首 ---------- */
      function guessOptions() {
        var truth = match.favorites[0];
        var seed = match.code.split("").reduce(function (s, ch) { return s + ch.charCodeAt(0) * 3; }, 0);
        var samePool = artists().filter(function (a) { return a.pool === match.topPool && match.favorites.indexOf(a.name) < 0; });
        var others = artists().filter(function (a) { return match.favorites.indexOf(a.name) < 0; });
        var decoys = [];
        for (var i = 0; decoys.length < 3 && i < 40; i++) {
          var src = i < 2 && samePool.length ? samePool : others;
          var cand = src[(seed + i * 17) % src.length];
          if (cand && decoys.indexOf(cand.name) < 0) decoys.push(cand.name);
        }
        var options = [truth].concat(decoys);
        var rot = seed % options.length;
        return options.slice(rot).concat(options.slice(0, rot));
      }
      function fogHtml(c) {
        var tierColor = RAR[match.tier].color;
        var html = '<section class="res-mt2">' +
          '<div class="res-fog"><h2 class="res-h2">' + c.fogTitle + '</h2><p class="res-lede">' + c.fogBody + "</p>" +
          '<div class="res-fog-card" style="border-color:' + tierColor + '66">' +
          fanHtml(match.favorites, true) + styleBarsHtml(match.favorites, false) +
          '<div class="res-fog-meta"><span>' + c.langTag + " · " + c.langName[match.language] + "</span>" +
          '<span style="color:' + tierColor + '">' + tierName(match.tier) + c.tierSuffix + "</span></div></div>" +
          '<h3 class="res-h3">' + c.guessTitle + '</h3><div class="res-guess-grid">' +
          guessOptions().map(function (n) {
            var card = cardOf(n);
            var picked = guessPick === n;
            var right = match.favorites.indexOf(n) >= 0;
            return '<button type="button" data-act="guess" data-name="' + esc(n) + '"' + (guessPick ? " disabled" : "") +
              ' aria-label="' + esc(n) + '" class="res-guess' + (picked ? (right ? " is-right" : " is-wrong") : "") + '">' +
              (card ? '<img src="' + imgOf(card) + '" alt="" draggable="false">' : "") +
              '<span class="lat">' + esc(n) + "</span></button>";
          }).join("") + "</div>";
        if (guessPick) {
          html += '<p class="res-guess-result" role="status">' +
            (match.favorites.indexOf(guessPick) >= 0 ? c.guessRight : c.guessWrong(match.favorites[0])) + "</p>" +
            '<button type="button" class="res-btn-main res-btn-big" data-act="reveal-now">' + c.revealBtn + "</button>";
        } else {
          html += '<button type="button" class="res-btn res-btn-big" data-act="reveal-now">' + c.skipGuess + "</button>";
        }
        return html + "</div></section>";
      }
      function revealHtml(c) {
        var tierColor = RAR[match.tier].color;
        var common = match.commonFavorites || [];
        var panel;
        if (common.length) {
          panel = '<p class="res-common-kicker"><span aria-hidden="true">✦</span> ' + c.youBothLike + "</p>" +
            '<p class="lat res-common-names">' + common.map(esc).join(" · ") + "</p>";
        } else if (match.stylePct >= 40) {
          panel = '<p class="res-common-kicker"><span aria-hidden="true">✦</span> ' + c.styleClose + "</p>" +
            '<p class="res-common-names res-common-names-zh">' +
            esc(c.styleNear(poolName(match.topPool), match.stylePct)) + "</p>";
        } else {
          panel = '<p class="res-common-kicker"><span aria-hidden="true">✦</span> ' + c.noCommonFav + "</p>" +
            '<p class="res-common-names res-common-names-zh">' + esc(c.chatAbout(match.favorites[0] || "")) + "</p>";
        }
        if (match.creator || match.kind !== "live") {
          panel += '<p class="res-common-badge">' + esc(badgeOf(c, match)) + "</p>";
        }
        return '<section class="res-match"><div class="res-reveal">' +
          '<span class="res-reveal-flash" aria-hidden="true" style="--flash-color:' + tierColor +
          ";--flash-ms:" + TIER_FX[match.tier].flashMs + 'ms"></span>' +
          '<p class="res-match-pill" role="status"><span aria-hidden="true">✦</span> ' + c.revealKicker +
          '<span class="res-match-tier" style="color:' + tierColor + '">' +
          tierName(match.tier) + c.tierSuffix + " · " + c.scoreLine(match.score) + "</span></p>" +
          '<p class="res-fan-label">' + c.peerFavLabel + "</p>" +
          fanHtml(match.favorites, false, false, common) +
          '<div class="res-common-panel">' + panel + "</div>" +
          '<button type="button" class="res-btn-main res-btn-hero res-match-cta" data-act="to-chat" aria-label="' +
          esc(c.startChat + " — " + (chatLog.length ? c.unread(chatLog.length) : c.startChatSub)) + '">' +
          c.startChat + ' <span aria-hidden="true">›</span></button>' +
          '<button type="button" class="res-btn res-btn-big res-match-swap" data-act="next-pack">' + c.nextPack + "</button>" +
          '<p class="res-match-note">' + c.noPressure + "</p></div></section>";
      }
      function connectHtml(c) {
        var html = '<section class="res-mt4"><div class="res-badge-row"><span class="res-kind-badge">' +
          esc(badgeOf(c, match)) + "</span></div>" +
          '<h2 class="res-h2">' + c.connectTitle + '</h2><p class="res-lede">' + c.connectBody + "</p>" +
          songRowHtml(connect.start, c.startCard) +
          '<h3 class="res-h3">' + c.pickNext + '</h3><div class="res-connect-grid">' +
          connect.options.map(function (n) {
            var card = cardOf(n);
            return '<button type="button" data-act="connect-pick" data-name="' + esc(n) + '"' +
              (connect.mine ? " disabled" : "") + ' aria-label="' + esc(n + " " + (card ? card.work : "")) +
              '" class="res-connect-card' + (connect.mine === n ? " is-picked" : "") + '">' +
              (card ? '<img src="' + fullImgOf(card) + '" alt="" draggable="false">' : "") +
              '<span class="lat res-connect-name">' + esc(n) + "</span>" +
              '<span class="res-connect-work">' + esc(card ? card.work : "") + "</span></button>";
          }).join("") + "</div>";
        if (connect.mine && finalScore != null) {
          var mineCard = cardOf(connect.mine), startCard = cardOf(connect.start), theirsCard = cardOf(connect.theirs);
          var harmony = mineCard && ((startCard && mineCard.pool === startCard.pool) || (theirsCard && mineCard.pool === theirsCard.pool));
          var newTier = tierOfScore(finalScore);
          html += '<div class="res-connect-result" role="status">' +
            songRowHtml(connect.mine, c.yourPick) +
            songRowHtml(connect.theirs, c.theirPick + " · " + match.code) +
            '<p class="res-harmony">' + (harmony ? c.harmonyYes : c.harmonyOk) + "</p>" +
            '<p class="res-score-up"><span style="color:' + RAR[match.tier].color + '">' +
            tierName(match.tier) + c.tierSuffix + " " + match.score + '</span><span aria-hidden="true"> → </span>' +
            '<span style="color:' + RAR[newTier].color + '">' + tierName(newTier) + c.tierSuffix + " " + finalScore + "</span></p>" +
            '<button type="button" class="res-btn-main res-btn-big" data-act="to-chat">' + c.toChat + "</button></div>";
        }
        return html + "</section>";
      }

      /* ---------- 聊天页 ---------- */
      function peerStatusHtml(c) {
        if (match.kind !== "live") {
          return '<p class="res-peer-status">' + liveDot(false, true) + c.peerUnknown + "</p>";
        }
        var typing = Date.now() < typingUntil;
        return '<p class="res-peer-status">' +
          (typing
            ? liveDot(false) + "<span>" + c.peerTyping + '<span class="res-typing-dots" aria-hidden="true"><i></i><i></i><i></i></span></span>'
            : liveDot(conn.status !== "online") + (conn.status === "online" ? c.peerOnline : connLabel(c))) +
          connBadge(c) + "</p>";
      }
      function chatHtml(c) {
        var typing = match.kind === "live" && Date.now() < typingUntil;
        var previewTyping = match.kind === "dkai" && Date.now() < typingUntil;
        var headCard = cardOf(match.favorites[0]);
        var common = match.commonFavorites || [];
        var html = '<section class="res-chat' + (dragOver ? " is-dragover" : "") + '">' +
          '<span class="res-chat-depth" aria-hidden="true"></span>' +
          (dragOver ? '<div class="res-drop-veil" aria-hidden="true">' + c.dropImage + "</div>" : "") +
          '<div class="res-chat-head">' +
          '<button type="button" data-act="back" aria-label="' + esc(c.back) + '" class="res-back">' +
          '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M10 2 4 8l6 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button>' +
          (headCard ? '<img class="res-chat-avatar" src="' + imgOf(headCard) + '" alt="" draggable="false">' : "") +
          '<div class="res-chat-head-copy"><p class="lat res-chat-code">' + esc(match.code) + "</p>" +
          peerStatusHtml(c) +
          '<p class="res-chat-common">♪ ' +
          (common.length
            ? c.commonFav + " · " + common.map(esc).join(" · ")
            : c.headliner + " · " + esc(match.favorites[0] || "")) + "</p></div>" +
          '<button type="button" data-act="menu-open" aria-label="' + esc(c.moreMenu) + '" class="res-menu-btn">···</button></div>' +
          '<div class="res-chat-list" aria-live="polite" data-role="log">';
        if (connect && connect.mine) {
          html += '<div class="res-chat-sys">' + c.connectTitle + "：" + esc(connect.start) + " → " +
            esc(connect.mine) + " / " + esc(connect.theirs) + "</div>";
        }
        if (!chatLog.length && !(connect && connect.mine)) {
          html += '<div class="res-chat-empty"><p>' + esc(c.chatEmpty(match.favorites[0] || "")) + "</p>" +
            '<button type="button" class="res-btn" data-act="open-picker" aria-expanded="' + attachOpen + '">' +
            c.sendSomething + "</button></div>";
        }
        var shownLog = chatLog.length > 300 ? chatLog.slice(chatLog.length - 300) : chatLog;
        var shownFrom = chatLog.length - shownLog.length;
        if (shownLog.length < chatLog.length) {
          html += '<div class="res-chat-sys">' + (lang() === "zh" ? "只显示最近 300 条" : "Showing the latest 300") + "</div>";
        }
        shownLog.forEach(function (m, si) {
          var i = shownFrom + si;
          var hasSong = !!m.song;
          html += '<div class="res-msg ' + (m.from === "me" ? "is-me" : "is-them") +
            (hasSong ? " has-song" : "") + (m.image ? " has-image" : "") + (m.voice ? " has-voice" : "") +
            (i > 0 && chatLog[i - 1] && chatLog[i - 1].from === m.from ? " is-grouped" : "") + '">' +
            (m.from === "them" && match.kind === "dkai"
              ? '<div class="res-msg-tag">' + c.exampleReplyTag + " · " + esc(match.code) + "</div>" : "") +
            (m.image ? imageBubbleHtml(c, m)
              : m.voice ? voiceBubbleHtml(c, m)
              : hasSong ? songRowHtml(m.song.artist, null, true, m.song)
              : "<p>" + esc(m.text) + "</p>") +
            (m.from === "me" && (m.image || m.voice) && m.status
              ? '<p class="res-media-status is-' + m.status + '" role="status"><span>' +
                (m.status === "sending" ? c.mediaSending
                  : m.status === "sent" ? c.mediaSent
                  : m.status === "unconfirmed" ? c.mediaUnconfirmed : c.mediaFailed) + "</span>" +
                ((m.status === "failed" || m.status === "unconfirmed") && m.blob
                  ? '<button type="button" data-act="retry-media" data-id="' + esc(m.id) + '">' + c.mediaRetry + "</button>"
                  : "") + "</p>"
              : m.from === "me" && m.state && m.state !== "sent"
              ? (m.state === "sending"
                  ? '<div class="res-msg-state">' + c.msgSending + "</div>"
                  : '<button type="button" class="res-msg-state is-retry" data-act="retry-msg" data-id="' + esc(m.id) + '">' +
                    (m.state === "blocked" ? c.msgBlocked : c.msgFailed) + "</button>")
              : "") + "</div>";
        });
        if (typing || previewTyping) {
          html += '<div class="res-msg is-them res-msg-typing" aria-hidden="true"><span class="res-typing-dots"><i></i><i></i><i></i></span></div>';
        }
        html += '<div data-role="chat-end" aria-hidden="true"></div></div>';
        if (attachOpen && !recUi) {
          html += '<div class="res-attach" role="group" aria-label="' + esc(c.attach) + '">' +
            '<button type="button" class="res-attach-tile" data-act="attach-image">' +
            '<span class="res-attach-icon">' + iconImage() + '</span>' +
            '<span class="res-attach-name">' + c.attachImage + '</span>' +
            '<span class="res-attach-sub">' + c.attachImageSub + "</span></button>" +
            '<button type="button" class="res-attach-tile" data-act="attach-song" aria-expanded="' + showPicker + '">' +
            '<span class="res-attach-icon">' + iconNote() + '</span>' +
            '<span class="res-attach-name">' + c.sendSong + '</span>' +
            '<span class="res-attach-sub">' + c.attachSongSub + "</span></button>" +
            '<button type="button" class="res-attach-tile res-attach-voice" data-mic="1" aria-label="' +
            esc(c.attachVoice + " · " + c.holdToTalk) + '">' +
            '<span class="res-attach-icon">' + iconMic(22) + '</span>' +
            '<span class="res-attach-name">' + c.attachVoice + '</span>' +
            '<span class="res-attach-sub">' + c.attachVoiceSub + "</span></button></div>";
        }
        if (showPicker) {
          html += '<div class="res-song-picker" role="group" aria-label="' + esc(c.sendSong) + '">' +
            [{ label: c.songMine, names: taste ? taste.favorites : [] },
             { label: c.songTheirs, names: match.favorites }
            ].filter(function (group) { return group.names.length; }).map(function (group) {
              return '<div class="res-song-group"><p class="res-song-group-label">' + group.label + "</p>" +
                '<div class="res-song-cards">' + group.names.map(function (n, i) {
                  var card = cardOf(n);
                  return '<button type="button" class="res-song-card" data-act="send-song" data-name="' + esc(n) +
                    '" style="--peer-delay:' + (i * 55) + 'ms" aria-label="' + esc(c.sendSong + " " + n + " · " + (card ? card.work : "")) + '">' +
                    (card ? '<img src="' + imgOf(card) + '" alt="" draggable="false">' : "") +
                    '<span class="lat res-song-card-name">' + esc(n) + "</span>" +
                    '<span class="res-song-card-work">' + esc(card ? card.work : "") + "</span></button>";
                }).join("") + "</div></div>";
            }).join("") + "</div>";
        }
        if (unreadNew > 0) {
          html += '<button type="button" class="res-new-pill" data-act="jump-new">' + c.newMessages(unreadNew) + "</button>";
        }
        html += '<input type="file" accept="image/*" class="res-file-input" data-role="image-file" tabindex="-1" aria-hidden="true">' +
          '<div class="res-chat-input is-sticky' + (recUi ? " is-recording" : "") +
          (recUi && recUi.cancel ? " is-cancel" : "") + '">' +
          '<button type="button" class="res-song-toggle' + (attachOpen ? " is-open" : "") +
          '" data-act="toggle-picker" aria-pressed="' + attachOpen + '" aria-label="' + esc(c.attach) + '"' +
          (recUi ? " disabled" : "") + ">+</button>";
        if (recUi) {
          html += '<div class="res-rec-bar" role="status" aria-label="' +
            esc(c.recording + " " + fmtClock(recUi.elapsed)) + '">' +
            '<span class="res-rec-dot" aria-hidden="true"></span>' +
            '<span class="lat res-rec-time">' + fmtClock(recUi.elapsed) + "</span>" +
            '<span class="res-rec-bars" aria-hidden="true">' +
            resamplePeaks(recUi.peaks, 24).map(function (v) {
              return '<i style="height:' + Math.round(4 + v * 18) + 'px"></i>';
            }).join("") + "</span>" +
            '<span class="res-rec-hint">' +
            (recUi.phase === "waiting" ? c.micWaiting
              : recUi.cancel ? c.releaseCancel
              : recUi.tapToSend ? c.tapToSend : c.releaseToSend) + "</span>" +
            '<span class="res-rec-progress" aria-hidden="true"><i style="width:' +
            Math.min(100, (recUi.elapsed / MAX_VOICE_SEC) * 100) + '%"></i></span>' +
            (recUi.tapToSend && recUi.phase === "recording"
              ? '<button type="button" class="res-rec-cancel" data-act="rec-cancel" aria-label="' +
                esc(c.cancel) + '">✕</button>' : "") + "</div>";
        } else {
          html += '<input data-role="chat-input" aria-label="' + esc(c.chatTitle) +
            '" placeholder="' + esc(c.chatPlaceholder) + '" maxlength="500" autocomplete="off">';
        }
        html += '<button type="button" class="res-mic-btn' + (recUi ? " is-recording" : "") +
          '" data-mic="1" aria-label="' + esc(c.holdToTalk) + '" aria-pressed="' + !!recUi + '">' +
          iconMic(20) + "</button>";
        if (!recUi && chatDraft.trim()) {
          html += '<button type="button" class="res-btn-main res-send-btn" data-act="send" data-role="send-btn" aria-label="' +
            esc(c.send) + '">' + iconSend() + "</button>";
        }
        html += "</div>" +
          '<button type="button" class="res-btn res-btn-big res-chat-end" data-act="end-again">' +
          '<span aria-hidden="true">↻</span> ' + c.endAndAgain + "</button>";
        if (pendingImage) {
          html += '<div class="res-media-sheet-wrap" role="dialog" aria-modal="true" aria-label="' +
            esc(c.imagePreviewTitle) + '">' +
            '<button type="button" class="res-media-scrim" data-act="image-cancel" aria-label="' +
            esc(c.cancel) + '"></button>' +
            '<div class="res-media-sheet"><p class="res-media-sheet-title">' + c.imagePreviewTitle + "</p>" +
            '<img class="res-media-sheet-img" src="' + esc(pendingImage.src) + '" alt="' + esc(c.imageAlt) +
            '" draggable="false">' +
            '<p class="res-media-sheet-note">' +
            c.imagePreviewNote(Math.max(1, Math.round(pendingImage.size / 1024))) + "</p>" +
            '<div class="res-media-sheet-actions">' +
            '<button type="button" class="res-btn" data-act="image-cancel">' + c.cancel + "</button>" +
            '<button type="button" class="res-btn-main" data-act="image-confirm">' + c.sendImage +
            "</button></div></div></div>";
        }
        if (lightbox) {
          html += '<div class="res-lightbox" role="dialog" aria-modal="true" aria-label="' + esc(c.imageAlt) + '">' +
            '<button type="button" class="res-lightbox-close" data-act="lightbox-close" aria-label="' +
            esc(c.close) + '">✕</button>' +
            '<div class="res-lightbox-stage' + (lightboxZoom ? " is-zoom" : "") + '">' +
            '<img src="' + esc(lightbox) + '" alt="' + esc(c.imageAlt) +
            '" draggable="false" data-act="lightbox-zoom"></div>' +
            '<a class="res-lightbox-save" href="' + esc(lightbox) +
            '" download="udg-gacha-image.jpg" target="_blank" rel="noreferrer">' + c.saveImage + "</a></div>";
        }
        html += "</section>";
        return html;
      }

      /* ---------- 结算 / 同频册 / 接歌链 / 规则 ---------- */
      function endedHtml(c) {
        var score = finalScore != null ? finalScore : (match ? match.score : 0);
        var tier = tierOfScore(score);
        var html = '<section class="res-mt4 res-text-center"><h2 class="res-h2">' + c.settleTitle + "</h2>";
        if (endedNote) html += '<p class="res-lede" role="status">' + esc(endedNote) + "</p>";
        html += '<p class="res-lede">' + c.settleStats(settleStats.seconds, settleStats.messages) + "</p>" +
          '<p class="res-lede">' + c.settleBody + "</p>";
        if (match) {
          html += cardFaceHtml(c, match.code, match.favorites, tier, badgeOf(c, match),
            reasonsOf(c, match)[0], c.scoreLine(score) + " · " + todayStr());
        }
        html += '<div class="res-actions">' +
          '<button type="button" class="res-btn-main" data-act="poster-match">' + c.savePoster + "</button>" +
          '<button type="button" class="res-btn-main" data-act="again">' + c.again + "</button>" +
          '<button type="button" class="res-btn" data-act="close">' + c.backHome + "</button>" +
          '<button type="button" class="res-btn" data-act="book">' + c.viewBook + "</button></div></section>";
        return html;
      }
      function bookHtml(c) {
        var html = '<section class="res-mt4"><h2 class="res-h2">' + c.book + "</h2>";
        if (!book.length) {
          html += '<p class="res-lede">' + c.bookEmpty + "</p>";
        } else {
          html += '<div class="res-book-list">' + book.map(function (b) {
            var tier = b.tier && RAR[b.tier] ? b.tier : tierOfScore(b.score || 0);
            var names = (b.favorites || []).filter(function (n) { return cardOf(n); });
            return '<article class="res-book-card" style="border-color:' + RAR[tier].color + '55">' +
              '<div class="res-book-head"><span class="lat res-book-code">' + esc(b.code) + "</span>" +
              '<span style="color:' + RAR[tier].color + '">' + tierName(tier) + c.tierSuffix + " · " + (b.score == null ? "—" : b.score) +
              (b.neighbor ? " · " + c.neighbor : "") + (b.destiny ? " · " + c.destiny : "") + "</span></div>" +
              (names.length ? fanHtml(names, false, true) +
                '<div class="lat res-card-names">' + names.map(esc).join(" · ") + "</div>" : "") +
              ((b.reasons || []).length
                ? '<ul class="res-reasons">' + b.reasons.map(function (r) { return "<li>" + esc(r) + "</li>"; }).join("") + "</ul>" : "") +
              '<div class="res-book-foot"><span>' + esc(b.date || "") + " · " +
              esc(badgeOf(c, { kind: b.kind || "live", creator: !!b.creator })) + "</span>" +
              '<span class="res-book-actions">' +
              '<button type="button" data-act="chain" data-code="' + esc(b.code) + '">' + c.regular + "</button>" +
              '<button type="button" data-act="book-block" data-code="' + esc(b.code) + '">' + c.removeBook + "</button>" +
              "</span></div></article>";
          }).join("") + "</div>";
        }
        return html + "</section>";
      }
      function chainHtml(c) {
        var codes = [];
        book.forEach(function (b) { if (codes.indexOf(b.code) < 0) codes.push(b.code); });
        var active = chainCode && codes.indexOf(chainCode) >= 0 ? chainCode : codes[0] || null;
        var entry = book.filter(function (b) { return b.code === active; })[0];
        var rows = entry ? (entry.chain || []) : [];
        var results = chainQuery.trim()
          ? artists().filter(function (a) { return a.name.toLowerCase().indexOf(chainQuery.trim().toLowerCase()) >= 0; }).slice(0, 8)
          : [];
        var html = '<section class="res-mt4"><h2 class="res-h2">' + c.chainTitle + '</h2><p class="res-lede">' + c.chainNote + "</p>";
        if (!codes.length || !active) {
          html += '<p class="res-lede">' + c.chainEmpty + "</p>";
        } else {
          html += '<div class="res-pool-chips" role="group" aria-label="' + esc(c.chainTitle) + '">' +
            codes.map(function (code) {
              return '<button type="button" class="res-chip lat' + (code === active ? " is-picked" : "") +
                '" data-act="chain-code" data-code="' + esc(code) + '">' + esc(code) + "</button>";
            }).join("") + "</div>" +
            '<ol class="res-chain-list">' + rows.map(function (r, i) {
              return "<li>" + '<span class="lat res-chain-no">' + String(i + 1).padStart(2, "0") + "</span>" +
                '<div class="res-chain-song">' + songRowHtml(r.name, r.byMe ? c.byMe : c.byThem + " · " + active) + "</div></li>";
            }).join("") + "</ol>" +
            '<h3 class="res-h3">' + c.chainAdd + "</h3>" +
            '<input data-role="chain-search" aria-label="' + esc(c.chainSearch) + '" placeholder="' + esc(c.chainSearch) +
            '" class="res-search" value="' + esc(chainQuery) + '">' +
            '<div class="res-daily-options">' + results.map(function (a) {
              return '<button type="button" class="res-chip" data-act="chain-add" data-name="' + esc(a.name) + '">' +
                esc(a.name) + " · " + esc(a.work) + "</button>";
            }).join("") + "</div>" +
            '<button type="button" class="res-btn res-mt5" data-act="chain-export">' + c.chainExport + "</button>";
        }
        return html + "</section>";
      }
      function rulesHtml(c) {
        return '<section class="res-mt4"><h2 class="res-h2">' + c.rulesTitle + "</h2>" +
          '<ol class="res-rules">' + c.rules.map(function (r) { return "<li>" + esc(r) + "</li>"; }).join("") + "</ol></section>";
      }

      /* ---------- 首页 / 汇总页入口横条（撕包正下方，与个人版同位） ---------- */
      function entryStripHtml() {
        var seen = {}, faces = [];
        cards().forEach(function (card) {
          if (COVER_OK.indexOf(card.slug) < 0 || seen[card.name]) return;
          seen[card.name] = 1;
          if (faces.length < 18) faces.push(card);
        });
        if (!faces.length) return "";
        var date = todayStr();
        var seed = date.split("").reduce(function (s, ch) { return s + ch.charCodeAt(0); }, 0);
        var start = seed % faces.length;
        var ordered = faces.slice(start).concat(faces.slice(0, start));
        var imgs = ordered.concat(ordered).map(function (card) {
          return window.__udgSpriteImg
            ? window.__udgSpriteImg(card.slug, "", "")
            : '<img src="assets/cards-md/' + card.slug + '.jpg" alt="" loading="lazy" fetchpriority="low" decoding="async" draggable="false">';
        }).join("");
        return '<span class="res-entry-strip" aria-hidden="true"><span class="res-entry-strip-track">' + imgs + "</span></span>";
      }
      function entryHtml(variant) {
        var c = C();
        var title = variant === "summary" ? c.entrySummaryTitle : c.entryTitle;
        var ready = tasteReady();
        var sub = ready ? c.entrySubReady : c.entrySubNew;
        var pres = conn.presence;
        var online = pres ? pres.online : null;
        var parts = c.onlineNow(0).split("0");
        return '<span class="res-entry-flow" aria-hidden="true"></span>' +
          '<span class="res-entry-main"><span class="res-entry-icon" aria-hidden="true">' +
          '<svg width="22" height="22" viewBox="0 0 24 24" fill="none">' +
          '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h7A2.5 2.5 0 0 1 16 5.5v5A2.5 2.5 0 0 1 13.5 13H9l-4.2 3.4c-.35.28-.8.03-.8-.42V5.5Z" fill="rgba(232,213,168,.92)"/>' +
          '<path d="M17.5 9h.01M20 9.2v4.3A2.5 2.5 0 0 1 17.5 16H15l-2.6 2.1c-.34.27-.84.02-.84-.42v-1.5" stroke="rgba(232,213,168,.75)" stroke-width="1.7" stroke-linecap="round"/>' +
          '<circle cx="7.6" cy="8" r="1.05" fill="#141005"/><circle cx="10.6" cy="8" r="1.05" fill="#141005"/></svg></span>' +
          '<span class="res-entry-copy"><span class="res-entry-title-row">' +
          '<span class="res-entry-title">' + title + "</span></span>" +
          '<span class="res-entry-sub">' + sub + "</span></span>" +
          '<span class="res-entry-arrow" aria-hidden="true">→</span></span>' +
          '<span class="res-entry-livebar"><span class="res-entry-live-line">' +
          liveDot(conn.status !== "online") +
          "<span>" + (online == null ? connLabel(c)
            : esc(parts[0]) + numHtml("entry-online", online) + esc(parts[1] || "")) + "</span></span>" +
          entryStripHtml() + "</span>";
      }
      function makeEntry(variant) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "res-entry" + (variant === "summary" ? " is-summary" : "");
        btn.dataset.resEntry = variant;
        btn.addEventListener("click", function () { openWrap(); });
        return btn;
      }
      function refreshEntries() {
        document.querySelectorAll("[data-res-entry]").forEach(function (btn) {
          var c = C();
          var variant = btn.dataset.resEntry;
          var title = variant === "summary" ? c.entrySummaryTitle : c.entryTitle;
          var sub = tasteReady() ? c.entrySubReady : c.entrySubNew;
          var p = conn.presence;
          var aria = title + " — " + sub + " · " +
            (p ? c.onlineNow(p.online) : connLabel(c));
          if (btn.getAttribute("aria-label") !== aria) btn.setAttribute("aria-label", aria);
          /* 结构不变时只原地更新人数与状态徽章：流动封面带不重建、
             动画不重启、36 张小图不重新解码，人数跳动不再卡一下。 */
          var struct = [variant, lang(), tasteReady() ? 1 : 0, todayStr()].join("|");
          var line = btn.querySelector(".res-entry-live-line");
          if (btn.dataset.resStruct === struct && line) {
            var online = p ? p.online : null;
            var liveSig = [online, conn.status, lang()].join("|");
            if (btn.dataset.resLive !== liveSig) {
              btn.dataset.resLive = liveSig;
              var parts = c.onlineNow(0).split("0");
              line.innerHTML = liveDot(conn.status !== "online") +
                "<span>" + (online == null ? connLabel(c)
                  : esc(parts[0]) + numHtml("entry-online", online) + esc(parts[1] || "")) + "</span>";
              animateNums(line);
            }
            return;
          }
          btn.dataset.resStruct = struct;
          btn.dataset.resLive = "";
          btn.innerHTML = entryHtml(variant);
          animateNums(btn);
        });
        var albumBtn = document.querySelector("[data-res-album-entry]");
        if (albumBtn) {
          var label = lang() === "zh" ? "找个听歌同频的人聊聊" : "Find someone on your frequency";
          if (albumBtn.textContent !== label) albumBtn.textContent = label;
        }
      }
      function ensureEntries() {
        /* 首页：撕包按钮正下方（.sync-action 内，保底条与撕包之后） */
        var tear = document.querySelector("main.udg-home .udg-tear-now");
        if (tear && tear.parentNode) {
          var existing = tear.parentNode.querySelector(':scope > [data-res-entry="home"]');
          if (!existing) {
            existing = document.querySelector('[data-res-entry="home"]') || makeEntry("home");
            tear.parentNode.insertBefore(existing, tear.nextSibling);
          } else if (existing.previousElementSibling !== tear) {
            tear.parentNode.insertBefore(existing, tear.nextSibling);
          }
        }
        /* 汇总页：操作区下方同款横条（个人版 summary 变体） */
        var actions = document.querySelector("main.udg-pack .udg-pack-actions");
        if (actions && actions.parentNode) {
          var summaryEntry = actions.parentNode.querySelector(':scope > [data-res-entry="summary"]');
          if (!summaryEntry) {
            summaryEntry = makeEntry("summary");
            actions.parentNode.insertBefore(summaryEntry, actions.nextSibling);
          }
        }
        /* 收藏册：同款金边按钮（个人版 album-nav 第三钮） */
        var album = document.querySelector("main.udg-album");
        if (album && !album.querySelector("[data-res-album-entry]")) {
          var hero = album.children[1] || album.firstElementChild;
          if (hero && hero.parentNode === album) {
            var btn = document.createElement("button");
            btn.type = "button";
            btn.className = "res-album-entry";
            btn.dataset.resAlbumEntry = "1";
            btn.addEventListener("click", function () { openWrap(); });
            album.insertBefore(btn, hero.nextSibling);
          }
        }
        refreshEntries();
        watchFx(document.body);
      }

      /* ---------- 渲染（增量拼贴，治聊天页每秒刷新卡顿） ----------
         根因：中转聊天 1 秒一轮询、长连接 presence 推送都会调 render；
         旧版只要输入框聚焦就绕过「无变化不渲染」，每轮把整页 innerHTML
         重建——本命卡/歌卡/选歌卡十几张图重新解码、入场动画重播、
         输入框被销毁重建再抢焦点、滚动被拽到聊天末尾，看着就是
         「刷新一下卡一下」。现在：无变化直接返回（聚焦也一样）；
         同一视图只做节点复用拼贴——新消息只追加气泡、在线/typing
         只改那行小字、图片节点原地保留不重载、输入框与滚动不动；
         只有切视图才整页重建，揭晓/进聊天等仪式动画照旧完整播放。 */
      function morphKey(node) {
        if (!node || node.nodeType !== 1) return null;
        var d = node.dataset || {};
        if (d.role) return "role:" + d.role;
        if (d.act) return "act:" + d.act + ":" + (d.name || d.mode || d.pool || d.cat || d.code || d.id || "");
        return node.className ? node.nodeName + "." + node.className : null;
      }
      function morphNode(oldNode, newNode) {
        if (oldNode.nodeType !== newNode.nodeType || oldNode.nodeName !== newNode.nodeName) {
          oldNode.parentNode.replaceChild(newNode, oldNode);
          return newNode;
        }
        if (oldNode.nodeType === 3 || oldNode.nodeType === 8) {
          if (oldNode.nodeValue !== newNode.nodeValue) oldNode.nodeValue = newNode.nodeValue;
          return oldNode;
        }
        if (oldNode.nodeType !== 1) return oldNode;
        var focused = document.activeElement === oldNode;
        var i, attr;
        for (i = oldNode.attributes.length - 1; i >= 0; i--) {
          attr = oldNode.attributes[i];
          if (attr.name === "data-fx-watched" || attr.name === "data-perf-watched" || attr.name === "data-err-watched") continue;
          if (attr.name === "open" && oldNode.nodeName === "DETAILS") continue;
          if (focused && attr.name === "value") continue;
          if (!newNode.hasAttribute(attr.name)) oldNode.removeAttribute(attr.name);
        }
        for (i = 0; i < newNode.attributes.length; i++) {
          attr = newNode.attributes[i];
          if (focused && attr.name === "value") continue;
          if (oldNode.getAttribute(attr.name) !== attr.value) oldNode.setAttribute(attr.name, attr.value);
        }
        morphChildren(oldNode, newNode);
        return oldNode;
      }
      function morphChildren(oldParent, newParent) {
        var oldKids = Array.prototype.slice.call(oldParent.childNodes);
        var newKids = Array.prototype.slice.call(newParent.childNodes);
        function keyCounts(kids) {
          var counts = {};
          kids.forEach(function (k) { var key = morphKey(k); if (key) counts[key] = (counts[key] || 0) + 1; });
          return counts;
        }
        var oldCounts = keyCounts(oldKids), newCounts = keyCounts(newKids);
        var oldByKey = {}, newUnique = {};
        oldKids.forEach(function (k) {
          var key = morphKey(k);
          if (key && oldCounts[key] === 1 && newCounts[key] === 1) oldByKey[key] = k;
        });
        newKids.forEach(function (k) {
          var key = morphKey(k);
          if (key && newCounts[key] === 1 && oldCounts[key] === 1) newUnique[key] = 1;
        });
        var used = [];
        var cursor = oldParent.firstChild;
        newKids.forEach(function (newKid, idx) {
          var key = morphKey(newKid);
          var cand = (key && oldByKey[key] && used.indexOf(oldByKey[key]) < 0) ? oldByKey[key] : null;
          if (!cand) {
            var pos = oldKids[idx];
            var posKey = pos ? morphKey(pos) : null;
            if (pos && used.indexOf(pos) < 0 && !(posKey && newUnique[posKey])) cand = pos;
          }
          var result;
          if (cand) {
            used.push(cand);
            if (cand !== cursor) oldParent.insertBefore(cand, cursor);
            result = morphNode(cand, newKid);
          } else {
            oldParent.insertBefore(newKid, cursor);
            result = newKid;
          }
          cursor = result.nextSibling;
        });
        oldKids.forEach(function (k) {
          if (used.indexOf(k) < 0 && k.parentNode === oldParent) oldParent.removeChild(k);
        });
      }
      function render() {
        if (renderBatch > 0) { renderDirty = true; return; }
        var wrapOpen = !!(wrapEl && wrapEl.classList.contains("is-open"));
        /* 专区打开时首页横条在不透明层下面：人数更新等关掉再刷，
           不为看不见的流动带每秒做 DOM 活。 */
        if (!wrapOpen) refreshEntries();
        if (!wrapOpen) return;
        saveChatSnapshot(false);
        if (document.hidden) { renderDirty = true; return; }
        renderDirty = false;
        var c = C();
        if (view === "chat" && chatLog.length > prevChatLen) {
          var endEl0 = colEl.querySelector('[data-role="chat-end"]');
          var near0 = !endEl0 || endEl0.getBoundingClientRect().bottom - wrapEl.getBoundingClientRect().bottom < 300;
          var themNew = chatLog.slice(prevChatLen).filter(function (m) { return m.from === "them"; }).length;
          if (themNew && !near0) unreadNew += themNew;
          if (near0) unreadNew = 0;
        }
        var body = view === "setup" ? setupHtml(c)
          : view === "card" && taste ? cardHtml(c)
          : view === "searching" ? searchingHtml(c)
          : view === "fog" && match ? fogHtml(c)
          : view === "reveal" && match ? revealHtml(c)
          : view === "connect" && match && connect ? connectHtml(c)
          : view === "chat" && match && taste ? chatHtml(c)
          : view === "ended" ? endedHtml(c)
          : view === "book" ? bookHtml(c)
          : view === "chain" ? chainHtml(c)
          : view === "rules" ? rulesHtml(c)
          : homeHtml(c);
        var html = (view === "chat" ? "" : topBarHtml(c)) + drawerHtml(c) + body;
        if (html === lastHtml) return;
        var fullRebuild = view !== lastView || !colEl.firstChild;
        var endEl1 = colEl.querySelector('[data-role="chat-end"]');
        var nearBottom = !endEl1 || endEl1.getBoundingClientRect().bottom - wrapEl.getBoundingClientRect().bottom < 300;
        var typingNow = view === "chat" && Date.now() < typingUntil;
        var grew = view === "chat" && chatLog.length > prevChatLen;
        var lastMine = grew && chatLog[chatLog.length - 1] && chatLog[chatLog.length - 1].from === "me";
        lastHtml = html;
        lastView = view;
        if (fullRebuild) {
          colEl.innerHTML = html;
        } else {
          var tpl = document.createElement("template");
          tpl.innerHTML = html;
          morphChildren(colEl, tpl.content);
        }
        if (view === "home" || view === "searching" || view === "card") animateNums(colEl);
        watchFx(colEl);
        if (view === "setup") colEl.querySelectorAll(".res-artist img").forEach(function (img) {
          if (img.dataset.errWatched) return;
          img.dataset.errWatched = "1";
          img.addEventListener("error", function () {
            if (img.dataset.full && img.src.indexOf(img.dataset.full) < 0) img.src = img.dataset.full;
          }, { once: true });
        });
        if (view === "chat") {
          syncSendBtn();
          /* 只在真有新消息（且人在底部附近或自己发的）时跟滚；
             轮询/typing/状态变化不再拽滚动位置。 */
          if (chatLog.length && ((grew && (nearBottom || lastMine)) ||
              (typingNow && !prevTyping && nearBottom))) {
            var end = colEl.querySelector('[data-role="chat-end"]');
            if (end) end.scrollIntoView({ block: "end" });
          }
          prevChatLen = chatLog.length;
          prevTyping = typingNow;
        } else {
          prevChatLen = 0;
          prevTyping = false;
        }
      }
      function openWrap() {
        ensureConnected();
        if (!wrapEl.classList.contains("is-open")) lastFocusEl = document.activeElement;
        wrapEl.classList.add("is-open");
        document.body.classList.add("udg-live-open");
        document.body.style.overflow = "hidden";
        lastHtml = ""; render(); scrollWrapTop();
        var backBtn = colEl.querySelector(".res-back");
        if (backBtn && backBtn.focus) { try { backBtn.focus({ preventScroll: true }); } catch (e) {} }
      }
      function closeWrap() {
        stopChatMedia();
        clearChatSnapshot();
        pendingMatchMode = null; unreadNew = 0;
        if (view === "searching") cancelSearch();
        if (liveChat && (view === "chat" || view === "reveal" || view === "connect" || view === "fog")) {
          send({ type: "end_chat" }); liveChat = false; saveSettle();
        }
        clearTimeout(replyTimer);
        wrapEl.classList.remove("is-open");
        document.body.classList.remove("udg-live-open");
        document.body.style.overflow = "";
        view = "home"; match = null; connect = null; finalScore = null; menuOpen = false; showReport = false;
        ensureEntries();
        render();
        if (lastFocusEl && lastFocusEl.focus && document.contains(lastFocusEl)) {
          try { lastFocusEl.focus({ preventScroll: true }); } catch (e) {}
        }
        lastFocusEl = null;
      }
      function goBack() {
        stopChatMedia();
        pendingMatchMode = null;
        if (view === "home") { closeWrap(); return; }
        if (view === "searching") { cancelSearch(); return; }
        if (liveChat) {
          send({ type: "end_chat" }); liveChat = false;
          clearChatSnapshot();
          if (view === "chat") saveSettle();
        }
        clearTimeout(replyTimer);
        menuOpen = false; showReport = false;
        view = "home"; lastHtml = ""; render(); scrollWrapTop();
      }
      function syncSendBtn() {
        var input = colEl.querySelector('[data-role="chat-input"]');
        if (input) chatDraft = input.value;
      }
      var lastTypingSent = 0;
      function sendChat() {
        var input = colEl.querySelector('[data-role="chat-input"]');
        if (!input || !match) return;
        var text = input.value.trim();
        if (!text) return;
        if (CONTACT_RE.test(text)) { toast(C().contactBlocked); return; }
        unreadNew = 0;
        if (match.kind === "live") {
          if (!liveChat) { toast(C().offlineFirst); return; }
          if (lastTypingSent) { lastTypingSent = 0; send({ type: "typing_stop" }); }
          var entry = { from: "me", text: text, id: msgSeq + 1, cmid: nextClientMsgId(), at: Date.now(),
                        state: "sending", pending: true };
          entry.id = msgSeq;
          chatLog.push(entry);
          if (!send({ type: "message", text: text, clientMsgId: entry.cmid, _id: entry.id })) {
            entry.state = "failed"; entry.pending = false;
            toast(C().offlineFirst);
          } else armAckTimer(entry);
        } else {
          chatLog.push({ from: "me", text: text });
          exampleReply(null);
        }
        input.value = ""; chatDraft = "";
        lastHtml = ""; render();
        var el = colEl.querySelector('[data-role="chat-input"]');
        if (el) el.focus();
      }
      function retryMsg(id) {
        var entry = null;
        chatLog.forEach(function (m) { if (m.id === id) entry = m; });
        if (!entry || !match) return;
        if (entry.state === "blocked") {
          chatLog = chatLog.filter(function (m) { return m !== entry; });
          lastHtml = ""; render();
          var input = colEl.querySelector('[data-role="chat-input"]');
          if (input) { input.value = entry.text || ""; syncSendBtn(); input.focus(); }
          return;
        }
        entry.state = "sending";
        entry.pending = true; entry.at = Date.now(); entry.retries = 0;
        if (!entry.cmid) entry.cmid = nextClientMsgId();
        var cmd = entry.song
          ? { type: "song_card", artist: entry.song.artist, title: entry.song.title, url: entry.song.url, clientMsgId: entry.cmid, _id: entry.id }
          : { type: "message", text: entry.text, clientMsgId: entry.cmid, _id: entry.id };
        if (!liveChat || !send(cmd)) { entry.state = "failed"; entry.pending = false; toast(C().offlineFirst); }
        else armAckTimer(entry);
        lastHtml = ""; render();
      }
      function sendSong(name) {
        var card = cardOf(name);
        if (!card || !match) return;
        var song = { artist: card.name, title: card.work || "", url: card.link || null };
        unreadNew = 0;
        if (match.kind === "live") {
          if (!liveChat) { toast(C().offlineFirst); return; }
          var sentry = { from: "me", song: song, id: msgSeq + 1, cmid: nextClientMsgId(), at: Date.now(),
                         state: "sending", pending: true };
          sentry.id = msgSeq;
          chatLog.push(sentry);
          if (!send({ type: "song_card", artist: song.artist, title: song.title, url: song.url, clientMsgId: sentry.cmid, _id: sentry.id })) {
            sentry.state = "failed"; sentry.pending = false;
            toast(C().offlineFirst);
          } else armAckTimer(sentry);
        } else {
          chatLog.push({ from: "me", song: song });
        }
        showPicker = false; attachOpen = false;
        buzz(24);
        if (match.kind === "dkai") exampleReply(name);
        lastHtml = ""; render();
      }

      /* ---------- 歌卡站内听 + 聊天快照（2026-12-26 闪退修复） ----------
         点歌只开站内播放层（网易云官方外链播放器 iframe），页面不走、
         连接不断、聊天不闪退。实在要去网易云 App 时先存聊天快照：
         就算内置浏览器把整页带走，切回来 30 分钟内也直接回到这段聊天
         （中转 session 同标签还在，对方消息照常续上；服务端已结束则
         走正常结算，不假装还连着）。快照只存本标签 sessionStorage，
         聊天一结束立刻清掉，不留聊天记录。 */
      var CHAT_SNAP_KEY = "udg-live-chat-snap-v1", lastSnapAt = 0;
      function clearChatSnapshot() {
        try { sessionStorage.removeItem(CHAT_SNAP_KEY); } catch (e) {}
      }
      function saveChatSnapshot(force) {
        if (!match || match.kind !== "live" || !liveChat) return;
        if (["chat", "reveal", "connect", "fog"].indexOf(view) < 0) return;
        var now = Date.now();
        if (!force && now - lastSnapAt < 2000) return;
        lastSnapAt = now;
        var log = chatLog.slice(-100).map(function (m) {
          var o = { from: m.from === "me" ? "me" : "them" };
          if (m.text) o.text = String(m.text).slice(0, 500);
          if (m.song && cardOf(m.song.artist)) {
            var sc = cardOf(m.song.artist);
            o.song = { artist: sc.name, title: sc.work || "", url: sc.link || null };
          }
          if (m.image && /^https:\/\//.test(m.image.src || "")) {
            o.image = { src: m.image.src, width: m.image.width, height: m.image.height };
            o.id = m.id; o.mediaId = m.mediaId;
          }
          if (m.voice && /^https:\/\//.test(m.voice.src || "")) {
            o.voice = { src: m.voice.src, durationSec: m.voice.durationSec, peaks: m.voice.peaks };
            o.id = m.id; o.mediaId = m.mediaId;
          }
          return o;
        }).filter(function (m) { return m.text || m.song || m.image || m.voice; });
        try {
          sessionStorage.setItem(CHAT_SNAP_KEY, JSON.stringify({
            at: now, view: view, mode: mode, match: match, chatLog: log,
            chatStart: chatStart, connect: connect, finalScore: finalScore
          }));
        } catch (e) {}
      }
      function restoreChatSnapshot() {
        var snap = null;
        try { snap = JSON.parse(sessionStorage.getItem(CHAT_SNAP_KEY) || "null"); } catch (e) {}
        if (!snap || !snap.match || snap.match.kind !== "live" || !tasteReady()) return false;
        if (!snap.at || Date.now() - snap.at > 30 * 60 * 1000) { clearChatSnapshot(); return false; }
        var names = Array.isArray(snap.match.favorites) ? snap.match.favorites : [];
        if (!names.length || !names.every(function (n) { return cardOf(n); })) {
          clearChatSnapshot(); return false;
        }
        match = snap.match;
        mode = snap.mode === "random" ? "random" : "same";
        chatLog = Array.isArray(snap.chatLog) ? snap.chatLog : [];
        chatStart = snap.chatStart || Date.now();
        connect = snap.connect && snap.connect.start ? snap.connect : null;
        finalScore = typeof snap.finalScore === "number" ? snap.finalScore : null;
        liveChat = true; settled = false; endedNote = ""; unreadNew = 0;
        view = snap.view === "connect" && connect ? "connect"
          : snap.view === "reveal" || snap.view === "fog" ? snap.view : "chat";
        return true;
      }
      function openSongSheet(name) {
        var card = cardOf(name);
        if (!card) return;
        var zh = lang() === "zh";
        var ne = typeof card.ne === "string" ? card.ne.split("/") : [];
        var kind = ne[0], nid = ne[1];
        var playerType = kind === "song" ? 2 : kind === "album" ? 1 : null;
        var mobile = /iPhone|iPad|Android/i.test(navigator.userAgent);
        var appHref = mobile && card.ne
          ? "https://m.music.163.com/m/applink/?scheme=" + encodeURIComponent("orpheus://" + card.ne)
          : card.link;
        var sheet = document.createElement("div");
        sheet.className = "res-poster-sheet res-song-sheet";
        sheet.setAttribute("role", "dialog");
        sheet.setAttribute("aria-modal", "true");
        sheet.setAttribute("aria-label", (zh ? "在这里听 " : "Listen here ") + card.name);
        sheet.innerHTML = '<div class="res-poster-sheet-card">' +
          '<div class="res-poster-sheet-head"><h2 class="lat">' + esc(card.name) + "</h2>" +
          '<button type="button" class="res-poster-sheet-x" data-song-sheet="close" aria-label="' +
          (zh ? "关闭，回到聊天" : "Close, back to chat") + '">×</button></div>' +
          '<p class="res-song-sheet-work">' + esc(card.work || "") + "</p>" +
          '<p class="res-poster-sheet-hint">' + (zh
            ? "就在这里听，聊天不会断。听完关掉这一层，接着聊。"
            : "Listen right here — the chat stays connected. Close this when you're done.") + "</p>" +
          (playerType !== null && /^\d+$/.test(nid || "")
            ? '<iframe class="res-song-sheet-player" title="' + esc(card.name + " " + (card.work || "")) +
              '" src="https://music.163.com/outchain/player?type=' + playerType + "&id=" + nid +
              '&auto=1&height=66" allow="autoplay; encrypted-media" loading="eager"></iframe>'
            : "") +
          '<p class="res-poster-sheet-note">' + (zh
            ? "播放器没出声（地区或版权限制）时，用下面按钮去网易云听；切回来聊天还在。"
            : "If the player stays silent (region or rights), open it in NetEase below — the chat will still be here when you return.") + "</p>" +
          '<div class="res-poster-sheet-actions res-song-sheet-actions">' +
          (appHref ? '<a class="is-main" data-song-sheet="external" href="' + esc(appHref) +
            '" target="_blank" rel="noopener noreferrer">' + (zh ? "去网易云听" : "Open in NetEase") + "</a>" : "") +
          '<button type="button" data-song-sheet="copy">' + (zh ? "复制链接" : "Copy link") + "</button>" +
          '<button type="button" data-song-sheet="close">' + (zh ? "回到聊天" : "Back to chat") + "</button>" +
          "</div></div>";
        document.body.appendChild(sheet);
        function closeSheet() {
          sheet.remove();
          document.removeEventListener("keydown", onSheetKey, true);
        }
        function onSheetKey(e) {
          if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeSheet(); }
        }
        document.addEventListener("keydown", onSheetKey, true);
        sheet.addEventListener("click", function (e) {
          var btn = e.target.closest ? e.target.closest("[data-song-sheet]") : null;
          if (e.target === sheet || (btn && btn.dataset.songSheet === "close")) { closeSheet(); return; }
          if (!btn) return;
          if (btn.dataset.songSheet === "copy") {
            var link = card.link || appHref || "";
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(link).then(function () {
                toast(zh ? "链接复制好了" : "Link copied");
              }).catch(function () { toast(link); });
            } else toast(link);
          } else if (btn.dataset.songSheet === "external") {
            /* 先存快照再放行外跳；关掉播放层，切回来直接落在聊天里。 */
            saveChatSnapshot(true);
            setTimeout(closeSheet, 60);
            toast(zh ? "聊天还在，切回来接着聊" : "Chat stays open — come back anytime");
          }
        });
        var xBtn = sheet.querySelector(".res-poster-sheet-x");
        if (xBtn && xBtn.focus) { try { xBtn.focus({ preventScroll: true }); } catch (err) {} }
      }

      /* ---------- 同频海报（1080×1440，站内预览长按存相册） ---------- */
      function drawPoster(code, names, tier, badge, headline, footLeft, filename, note) {
        var c = C();
        var W = 1080, H = 1440;
        var canvas = document.createElement("canvas");
        canvas.width = W; canvas.height = H;
        var g = canvas.getContext("2d");
        if (!g) return;
        var imgs = names.map(function (n) {
          return new Promise(function (res) {
            var card = cardOf(n);
            if (!card) { res(null); return; }
            var im = new Image();
            im.onload = function () { res(im); };
            im.onerror = function () { res(null); };
            im.src = fullImgOf(card);
          });
        });
        Promise.all([document.fonts ? document.fonts.ready : Promise.resolve()].concat(imgs)).then(function (all) {
          var loaded = all.slice(1);
          g.fillStyle = "#0a0908"; g.fillRect(0, 0, W, H);
          var glow = g.createRadialGradient(W / 2, 520, 60, W / 2, 560, 760);
          glow.addColorStop(0, "rgba(205,178,135,.16)"); glow.addColorStop(1, "transparent");
          g.fillStyle = glow; g.fillRect(0, 0, W, H);
          g.strokeStyle = "rgba(205,178,135,.75)"; g.lineWidth = 2;
          g.beginPath(); g.roundRect(34, 34, W - 68, H - 68, 36); g.stroke();
          g.strokeStyle = "rgba(205,178,135,.28)"; g.lineWidth = 1;
          g.beginPath(); g.roundRect(48, 48, W - 96, H - 96, 28); g.stroke();
          g.fillStyle = "#c8ccd4"; g.font = "600 30px Archivo, sans-serif"; g.textAlign = "left";
          g.fillText("S A M E   F R E Q U E N C Y", 92, 122);
          g.textAlign = "right"; g.fillStyle = "#e8d5a8"; g.font = "700 30px sans-serif";
          g.fillText(tier ? tierName(tier) + c.tierSuffix : badge, W - 92, 122);
          g.textAlign = "center"; g.fillStyle = "#f4f1ea";
          g.font = "900 128px 'Noto Serif SC', serif";
          g.fillText("同  频", W / 2, 292);
          g.fillStyle = "#9aa1af"; g.font = "600 40px Archivo, sans-serif";
          g.fillText(code.split("").join(" "), W / 2, 356);
          g.strokeStyle = "rgba(205,178,135,.8)"; g.lineWidth = 2;
          g.beginPath(); g.moveTo(W / 2 - 240, 398); g.lineTo(W / 2 - 36, 398); g.stroke();
          g.beginPath(); g.moveTo(W / 2 + 36, 398); g.lineTo(W / 2 + 240, 398); g.stroke();
          g.save(); g.translate(W / 2, 398); g.rotate(Math.PI / 4);
          g.fillStyle = "#e8d5a8"; g.fillRect(-11, -11, 22, 22); g.restore();
          var slots = [
            { x: W / 2, w: 330, rot: 0, y: 452 }, { x: W / 2 - 218, w: 272, rot: -0.12, y: 478 },
            { x: W / 2 + 218, w: 272, rot: 0.12, y: 478 }, { x: W / 2 - 392, w: 224, rot: -0.22, y: 512 },
            { x: W / 2 + 392, w: 224, rot: 0.22, y: 512 }
          ];
          [3, 4, 1, 2, 0].forEach(function (favIndex) {
            var slot = slots[favIndex], im = loaded[favIndex];
            if (!slot || !im) return;
            var w = slot.w, h = w * 1.32;
            g.save();
            g.translate(slot.x, slot.y + h / 2); g.rotate(slot.rot);
            g.shadowColor = "rgba(0,0,0,.8)"; g.shadowBlur = 40; g.shadowOffsetY = 18;
            g.fillStyle = "#14161c";
            g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 22); g.fill();
            g.shadowBlur = 0; g.shadowOffsetY = 0;
            g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 22); g.clip();
            var scale = Math.max(w / im.width, h / im.height);
            g.drawImage(im, (-im.width * scale) / 2, (-im.height * scale) / 2 - h * 0.06, im.width * scale, im.height * scale);
            g.restore();
            g.save();
            g.translate(slot.x, slot.y + h / 2); g.rotate(slot.rot);
            g.strokeStyle = favIndex === 0 ? "rgba(232,213,168,.95)" : "rgba(200,204,212,.4)";
            g.lineWidth = favIndex === 0 ? 3.5 : 2;
            g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 22); g.stroke();
            g.restore();
          });
          g.fillStyle = "#d7dbe4"; g.textAlign = "center";
          var namesLine = names.join(" · ");
          var nameSize = 31;
          g.font = "600 " + nameSize + "px Archivo, sans-serif";
          while (g.measureText(namesLine).width > W - 170 && nameSize > 19) {
            nameSize -= 2;
            g.font = "600 " + nameSize + "px Archivo, sans-serif";
          }
          g.fillText(namesLine, W / 2, 968);
          if (headline) {
            g.fillStyle = "#e8d5a8"; g.font = "800 44px Archivo, sans-serif";
            g.fillText(headline.slice(0, 40), W / 2, 1036);
          }
          var y = headline ? 1096 : 1040;
          topStyles(names).forEach(function (s) {
            g.textAlign = "left"; g.fillStyle = "#c8ccd4"; g.font = "600 28px Archivo, sans-serif";
            g.fillText(poolName(s.pool), 120, y);
            g.textAlign = "right"; g.fillText(s.pct + "%", W - 120, y);
            g.fillStyle = "rgba(255,255,255,.12)";
            g.beginPath(); g.roundRect(120, y + 14, W - 240, 7, 4); g.fill();
            var bar = g.createLinearGradient(120, 0, W - 120, 0);
            bar.addColorStop(0, "#8a744a"); bar.addColorStop(1, "#e8d5a8");
            g.fillStyle = bar;
            g.beginPath(); g.roundRect(120, y + 14, ((W - 240) * s.pct) / 100, 7, 4); g.fill();
            y += 76;
          });
          g.strokeStyle = "rgba(255,255,255,.14)"; g.lineWidth = 1;
          g.beginPath(); g.moveTo(120, H - 118); g.lineTo(W - 120, H - 118); g.stroke();
          g.textAlign = "left"; g.fillStyle = "#9aa1af"; g.font = "28px sans-serif";
          g.fillText((footLeft || c.styleWeight).slice(0, 26), 120, H - 72);
          g.textAlign = "right"; g.font = "600 28px Archivo, sans-serif";
          g.fillText("UDG GACHA · by D.KAI", W - 120, H - 72);
          presentPoster(canvas, filename, note);
        });
      }
      function presentPoster(canvas, filename, note) {
        var c = C();
        canvas.toBlob(function (blob) {
          if (!blob) return;
          var url = URL.createObjectURL(blob);
          var sheet = document.createElement("div");
          sheet.className = "res-poster-sheet";
          sheet.setAttribute("role", "dialog");
          sheet.setAttribute("aria-label", c.savePoster);
          var zh = lang() === "zh";
          sheet.innerHTML = '<div class="res-poster-sheet-card">' +
            '<div class="res-poster-sheet-head"><h2>' + (zh ? "海报好了" : "Your poster") + "</h2>" +
            '<button type="button" class="res-poster-sheet-x" data-poster="close" aria-label="' + (zh ? "关闭" : "Close") + '">×</button></div>' +
            '<p class="res-poster-sheet-hint">' + (zh
              ? "还没存进相册：点下面按钮，在系统菜单里选「存储图像」，就进手机相册了。也可以长按图片选「存储到照片」。"
              : "Not in Photos yet: tap the button below and pick “Save Image”, or long-press the image.") + "</p>" +
            (note ? '<p class="res-poster-sheet-note">' + esc(note) + "</p>" : "") +
            '<img class="res-poster-sheet-img" src="' + url + '" alt="' + (zh ? "生成的海报，长按可以存到相册" : "Generated poster — long-press to save it to your photos") + '">' +
            '<div class="res-poster-sheet-actions">' +
            '<button type="button" class="is-main" data-poster="share">' + (zh ? "存到相册 / 分享" : "Save to photos / Share") + "</button>" +
            '<button type="button" data-poster="download">' + (zh ? "下载图片" : "Download image") + "</button></div></div>";
          document.body.appendChild(sheet);
          sheet.addEventListener("click", function (e) {
            var btn = e.target.closest ? e.target.closest("[data-poster]") : null;
            if (e.target === sheet || (btn && btn.dataset.poster === "close")) {
              sheet.remove(); URL.revokeObjectURL(url); return;
            }
            if (!btn) return;
            if (btn.dataset.poster === "download") {
              var a = document.createElement("a");
              a.href = url; a.download = filename;
              document.body.appendChild(a); a.click(); a.remove();
            } else if (btn.dataset.poster === "share") {
              var file = null;
              try { file = new File([blob], filename, { type: blob.type || "image/jpeg" }); } catch (err) {}
              if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
                navigator.share({ files: [file] }).catch(function () {});
              } else {
                toast(zh ? "系统菜单没打开。长按图片选「存储到照片」也能存相册。" : "Share sheet didn't open — long-press the image to save it.");
              }
            }
          });
        }, "image/jpeg", 0.92);
      }

      /* ---------- 点击动作 ---------- */
      function onClick(e) {
        var btn = e.target.closest ? e.target.closest("[data-act]") : null;
        if (!btn || btn.disabled) return;
        var act = btn.dataset.act, c = C();
        if (act === "back") goBack();
        else if (act === "close") closeWrap();
        else if (act === "menu-open") { menuOpen = true; lastHtml = ""; render(); }
        else if (act === "menu-close") { menuOpen = false; showReport = false; lastHtml = ""; render(); }
        else if (act === "home") { menuOpen = false; view = "home"; lastHtml = ""; render(); scrollWrapTop(); }
        else if (act === "setup") { menuOpen = false; showReport = false; openSetup(); view = "setup"; lastHtml = ""; render(); scrollWrapTop(); }
        else if (act === "card") { menuOpen = false; view = "card"; lastHtml = ""; render(); scrollWrapTop(); }
        else if (act === "book") { menuOpen = false; view = "book"; lastHtml = ""; render(); scrollWrapTop(); }
        else if (act === "chain") {
          menuOpen = false;
          if (btn.dataset.code) chainCode = btn.dataset.code;
          view = "chain"; lastHtml = ""; render(); scrollWrapTop();
        }
        else if (act === "rules") { menuOpen = false; view = "rules"; lastHtml = ""; render(); scrollWrapTop(); }
        else if (act === "match") startMatch(btn.dataset.mode || "same");
        else if (act === "switch-mode") {
          send({ type: "leave_queue" });
          startMatch(btn.dataset.mode || "random");
        }
        else if (act === "cancel-search") cancelSearch();
        else if (act === "dkai") {
          if (!tasteReady()) { openSetup(); view = "setup"; lastHtml = ""; render(); return; }
          var dkaiNames = DKAI_IDS.map(function (id) { var card = cardById(id); return card ? card.name : ""; }).filter(Boolean);
          var local = localScore(taste.favorites, dkaiNames, dkaiNames);
          startPreview({
            kind: "dkai", code: "D.KAI", mode: "same", favorites: dkaiNames, styles: DKAI_STYLES.slice(),
            language: "both", creator: false, score: local.score, tier: local.tier,
            commonFavorites: local.commonFavorites, commonRare: local.commonRare,
            topPool: local.topPool, stylePct: local.stylePct, neighbor: local.neighbor,
            destiny: local.destiny, breakdown: local.breakdown
          });
        }
        else if (act === "invite") {
          var decoded = decodeInvite(inviteRaw);
          if (!decoded) { toast(c.inviteBad); return; }
          var styles = [];
          decoded.favorites.forEach(function (n) {
            var card = cardOf(n);
            if (card && card.pool !== "other" && styles.indexOf(card.pool) < 0) styles.push(card.pool);
          });
          var scored = localScore(taste.favorites, decoded.favorites);
          startPreview({
            kind: "invite", code: "INVITE", mode: "same", favorites: decoded.favorites, styles: styles,
            language: decoded.languageTag, creator: false, score: scored.score, tier: scored.tier,
            commonFavorites: scored.commonFavorites, commonRare: scored.commonRare,
            topPool: scored.topPool, stylePct: scored.stylePct, neighbor: scored.neighbor,
            destiny: scored.destiny, breakdown: scored.breakdown
          });
        }
        else if (act === "to-chat") { buzz(36); beginChat(); }
        else if (act === "fog") { menuOpen = false; guessPick = null; view = "fog"; lastHtml = ""; render(); scrollWrapTop(); }
        else if (act === "guess") {
          guessPick = btn.dataset.name;
          buzz(match.favorites.indexOf(guessPick) >= 0 ? 36 : 24);
          lastHtml = ""; render();
        }
        else if (act === "reveal-now") {
          view = "reveal"; lastHtml = ""; render(); scrollWrapTop();
          if (match) buzz(TIER_FX[match.tier].buzz);
        }
        else if (act === "connect") { menuOpen = false; beginConnect(); }
        else if (act === "connect-pick") pickConnect(btn.dataset.name);
        else if (act === "next-pack") {
          if (match && match.kind === "live") endAndAgain();
          else if (match) {
            saveSettle();
            startMatch(match.mode);
          }
        }
        else if (act === "again") {
          startMatch(match ? match.mode : mode);
        }
        else if (act === "end-again") endAndAgain();
        else if (act === "end-chat") { menuOpen = false; showReport = false; settleChat(); }
        else if (act === "open-picker") {
          attachOpen = true; lastHtml = ""; render();
          var openInputEl = colEl.querySelector('[data-role="chat-input"]');
          if (openInputEl) openInputEl.scrollIntoView({ block: "end" });
        }
        else if (act === "toggle-picker") {
          attachOpen = !attachOpen; showPicker = false; lastHtml = ""; render();
          if (attachOpen) {
            var chatInputEl = colEl.querySelector('[data-role="chat-input"]');
            if (chatInputEl) chatInputEl.scrollIntoView({ block: "end" });
          }
        }
        else if (act === "attach-image") {
          var fileEl = colEl.querySelector('[data-role="image-file"]');
          if (fileEl) fileEl.click();
        }
        else if (act === "attach-song") {
          attachOpen = false; showPicker = true; lastHtml = ""; render();
          var songInputEl = colEl.querySelector('[data-role="chat-input"]');
          if (songInputEl) songInputEl.scrollIntoView({ block: "end" });
        }
        else if (act === "image-cancel") { pendingImage = null; lastHtml = ""; render(); }
        else if (act === "image-confirm") {
          if (pendingImage && sendMedia("image", pendingImage)) {
            pendingImage = null; lastHtml = ""; render();
          }
        }
        else if (act === "image-open") {
          var imgMsg = chatLog.filter(function (m) { return m.id === btn.dataset.id && m.image; })[0];
          if (imgMsg) {
            var imgKey2 = String(imgMsg.id || imgMsg.image.src);
            if (imgMsg.from !== "me" && !revealedImages[imgKey2]) {
              revealedImages[imgKey2] = 1; lastHtml = ""; render();
            } else { lightbox = imgMsg.image.src; lightboxZoom = false; lastHtml = ""; render(); }
          }
        }
        else if (act === "lightbox-close") { lightbox = null; lightboxZoom = false; lastHtml = ""; render(); }
        else if (act === "lightbox-zoom") { lightboxZoom = !lightboxZoom; lastHtml = ""; render(); }
        else if (act === "voice-toggle") {
          var voiceMsg = chatLog.filter(function (m) { return m.id === btn.dataset.id && m.voice; })[0];
          if (voiceMsg) toggleVoice(voiceMsg);
        }
        else if (act === "retry-media") {
          var retryEntry = chatLog.filter(function (m) { return m.id === btn.dataset.id; })[0];
          if (retryEntry) retryMedia(retryEntry);
        }
        else if (act === "rec-cancel") stopRecording(true);
        else if (act === "toggle-report") { showReport = !showReport; render(); }
        else if (act === "report") {
          if (Date.now() - lastSafetyAt < 2000) return;
          lastSafetyAt = Date.now();
          if (match && match.kind === "live") {
            var excerpt = chatLog.map(function (m) {
              var who = m.from === "me" ? "我" : match.code;
              if (m.text) return who + ": " + m.text;
              if (m.image) return who + ": [图片]";
              if (m.voice) return who + ": [语音 " + m.voice.durationSec + "秒]";
              return "";
            }).filter(Boolean).join(" | ").slice(0, 400);
            /* 证据只引用对方发的图片/语音（严重类后端按哈希封禁，别把自己的文件也封了）。 */
            var mediaIds = chatLog.filter(function (m) { return m.from === "them"; })
              .map(function (m) { return m.mediaId; }).filter(Boolean).slice(-5);
            var reportCmd = { type: "report", category: btn.dataset.cat,
              excerpt: (match.code + " " + excerpt).slice(0, 500) };
            if (mediaIds.length) reportCmd.mediaIds = mediaIds;
            send(reportCmd);
            if (["sexual", "sexual_image", "minor", "scam"].indexOf(btn.dataset.cat) >= 0) {
              /* 严重类后端立刻结束聊天+拉黑+冷却，结算由 chat_ended 触发。 */
              lastReportSevereAt = Date.now();
              toast(c.reportedSevere);
            } else toast(c.reported);
          } else {
            toast(c.reported);
          }
          showReport = false; menuOpen = false; lastHtml = ""; render();
        }
        else if (act === "block") {
          if (Date.now() - lastSafetyAt < 2000) return;
          lastSafetyAt = Date.now();
          menuOpen = false; showReport = false;
          if (match && match.kind === "live") {
            send({ type: "block" });
            toast(c.blocked);
            finishFromPeer(c.peerBlockedEnd);
          } else {
            toast(c.blocked);
            view = "home"; lastHtml = ""; render(); scrollWrapTop();
          }
        }
        else if (act === "book-block") {
          book = book.filter(function (b) { return b.code !== btn.dataset.code; });
          store(BOOK_KEY, book);
          toast(c.removedBook);
          lastHtml = ""; render();
        }
        else if (act === "send") sendChat();
        else if (act === "retry-msg") retryMsg(Number(btn.dataset.id));
        else if (act === "jump-new") {
          unreadNew = 0; lastHtml = ""; render();
          var jEnd = colEl.querySelector('[data-role="chat-end"]');
          if (jEnd) jEnd.scrollIntoView({ block: "end" });
        }
        else if (act === "send-song") sendSong(btn.dataset.name);
        else if (act === "song-open") openSongSheet(btn.dataset.name);
        else if (act === "pick") {
          var name = btn.dataset.name, idx = draft.favorites.indexOf(name);
          if (idx >= 0) draft.favorites.splice(idx, 1);
          else if (draft.favorites.length < 5) { draft.favorites.push(name); buzz(18); }
          else { toast(c.needFive(0)); return; }
          lastHtml = ""; render();
        }
        else if (act === "pool") { draftPool = btn.dataset.pool; lastHtml = ""; render(); }
        else if (act === "style") {
          var sid = btn.dataset.pool, si = draft.styles.indexOf(sid);
          if (si >= 0) draft.styles.splice(si, 1); else draft.styles.push(sid);
          buzz(14);
          lastHtml = ""; render();
        }
        else if (act === "lang") { draft.language = btn.dataset.lang; lastHtml = ""; render(); }
        else if (act === "save-taste") {
          taste = JSON.parse(JSON.stringify(draft));
          /* 风格不单独选：按 5 位本命自动算，全是「其他」时兜底 clash */
          var derived = [];
          taste.favorites.forEach(function (n) {
            var card = cardOf(n);
            if (card && card.pool !== "other" && derived.indexOf(card.pool) < 0) derived.push(card.pool);
          });
          taste.styles = derived.length ? derived : ["clash"];
          ensureMyCode();
          store(TASTE_KEY, taste);
          var p = profileCmd(); if (p) send(p);
          buzz(36);
          menuOpen = false;
          view = "home"; lastHtml = ""; render(); scrollWrapTop();
        }
        else if (act === "copy-code") {
          var invite = encodeInvite(taste.favorites, taste.language || "both");
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(invite).then(function () { toast(c.copied); })
              .catch(function () { toast(invite); });
          } else toast(invite);
        }
        else if (act === "poster-mine") {
          drawPoster(myCode(), taste.favorites, null, c.myCard,
            c.headliner + " " + taste.favorites[0],
            encodeInvite(taste.favorites, taste.language || "both"),
            "same-frequency-" + myCode() + ".jpg", c.posterNote);
        }
        else if (act === "poster-match") {
          if (!match) return;
          var score = finalScore != null ? finalScore : match.score;
          var tier = tierOfScore(score);
          drawPoster(match.code, match.favorites, tier, tierName(tier) + c.tierSuffix,
            reasonsOf(c, match)[0], c.scoreLine(score) + " · " + todayStr(),
            "same-frequency-" + match.code + ".jpg", c.matchPosterNote);
        }
        else if (act === "chain-code") { chainCode = btn.dataset.code; lastHtml = ""; render(); }
        else if (act === "chain-add") {
          var entry = book.filter(function (b) { return b.code === chainCode; })[0] || book[0];
          if (entry) chainCode = entry.code;
          if (entry) {
            entry.chain = entry.chain || [];
            entry.chain.push({ name: btn.dataset.name, byMe: true });
            store(BOOK_KEY, book);
          }
          chainQuery = "";
          lastHtml = ""; render();
        }
        else if (act === "chain-export") {
          var activeEntry = book.filter(function (b) { return b.code === chainCode; })[0] || book[0];
          if (activeEntry) chainCode = activeEntry.code;
          var rows = activeEntry ? (activeEntry.chain || []) : [];
          var text = rows.map(function (r, i) {
            var card = cardOf(r.name);
            return (i + 1) + ". " + r.name + " — " + (card ? card.work : "");
          }).join("\n");
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(function () { toast(c.chainCopied); })
              .catch(function () { toast(text); });
          } else toast(text);
        }
      }

      /* ---------- 初始化 ---------- */
      function init() {
        wrapEl = document.createElement("div");
        wrapEl.className = "udg-live-wrap";
        wrapEl.setAttribute("role", "dialog");
        wrapEl.setAttribute("aria-modal", "true");
        wrapEl.setAttribute("aria-label", "同频 SAME FREQUENCY");
        colEl = document.createElement("main");
        colEl.className = "res-page";
        wrapEl.appendChild(colEl);
        document.body.appendChild(wrapEl);
        wrapEl.addEventListener("click", onClick);
        wrapEl.addEventListener("input", function (e) {
          var role = e.target.dataset && e.target.dataset.role;
          if (role === "search") { draftQuery = e.target.value; lastHtml = ""; render(); }
          else if (role === "invite") { inviteRaw = e.target.value; }
          else if (role === "chain-search") { chainQuery = e.target.value; lastHtml = ""; render(); }
          else if (role === "chat-input") {
            var hadDraft = !!chatDraft.trim();
            syncSendBtn();
            if (!!chatDraft.trim() !== hadDraft) { lastHtml = ""; render(); }
            if (match && match.kind === "live" && liveChat) {
              if (e.target.value.trim() && Date.now() - lastTypingSent > 1500) {
                lastTypingSent = Date.now();
                send({ type: "typing" });
              } else if (!e.target.value.trim() && lastTypingSent) {
                lastTypingSent = 0;
                send({ type: "typing_stop" });
              }
            }
          }
        });
        wrapEl.addEventListener("change", function (e) {
          var role = e.target.dataset && e.target.dataset.role;
          if (role === "age" && draft) {
            draft.ageConfirmed = e.target.checked;
            lastHtml = ""; render();
          }
          if (role === "image-file") {
            var file = e.target.files && e.target.files[0];
            e.target.value = "";
            if (file) processImageFile(file);
          }
        });
        /* 粘贴 / 拖放图片（电脑端与个人版一致） */
        wrapEl.addEventListener("paste", function (e) {
          if (view !== "chat" || !e.clipboardData) return;
          var files = Array.prototype.slice.call(e.clipboardData.files || []);
          var file = files.filter(function (f) { return f.type.indexOf("image/") === 0; })[0];
          if (file) { e.preventDefault(); processImageFile(file); }
        });
        wrapEl.addEventListener("dragover", function (e) {
          if (view !== "chat" || !e.dataTransfer) return;
          var types = Array.prototype.slice.call(e.dataTransfer.types || []);
          if (types.indexOf("Files") >= 0) {
            e.preventDefault();
            if (!dragOver) { dragOver = true; lastHtml = ""; render(); }
          }
        });
        wrapEl.addEventListener("dragleave", function (e) {
          if (dragOver && !wrapEl.contains(e.relatedTarget)) {
            dragOver = false; lastHtml = ""; render();
          }
        });
        wrapEl.addEventListener("drop", function (e) {
          if (view !== "chat" || !e.dataTransfer) return;
          e.preventDefault();
          dragOver = false;
          var files = Array.prototype.slice.call(e.dataTransfer.files || []);
          var file = files.filter(function (f) { return f.type.indexOf("image/") === 0; })[0];
          if (file) processImageFile(file);
          else { lastHtml = ""; render(); }
        });
        /* 麦克风手势：按住录、松开发、上滑取消（附件托盘与输入舱同款） */
        function micBtn(e) {
          return e.target.closest ? e.target.closest("[data-mic]") : null;
        }
        wrapEl.addEventListener("pointerdown", function (e) {
          var btn = micBtn(e); if (!btn) return;
          micPointerDown(e, btn);
        });
        wrapEl.addEventListener("pointermove", function (e) {
          if (recPointer) micPointerMove(e);
        });
        wrapEl.addEventListener("pointerup", function (e) {
          if (recPointer) micPointerUp(e);
        });
        wrapEl.addEventListener("pointercancel", function () {
          if (recPointer || recorder) micPointerCancel();
        });
        wrapEl.addEventListener("contextmenu", function (e) {
          if (micBtn(e)) e.preventDefault();
        });
        /* 聊天图片加载失败：双入口同一媒体库，先换另一入口，再不行占位 */
        wrapEl.addEventListener("error", function (e) {
          var img = e.target;
          if (!img || img.tagName !== "IMG" || !img.dataset || img.dataset.mediaImg === undefined) return;
          var src = img.getAttribute("src") || "";
          var cur = BACKENDS.filter(function (h) { return src.indexOf(h) >= 0; })[0];
          var other = BACKENDS.filter(function (h) { return src.indexOf(h) < 0; })[0];
          if (cur && other && !img.dataset.mediaRetried) {
            img.dataset.mediaRetried = "1";
            var next = src.replace(cur, other);
            chatLog.forEach(function (m) {
              if (m.image && m.image.src === src) m.image.src = next;
            });
            if (lightbox === src) lightbox = next;
            img.src = next;
          } else {
            badMediaIds[img.dataset.mediaImg || src] = 1;
            lastHtml = ""; render();
          }
        }, true);
        wrapEl.addEventListener("keyup", function (e) {
          var micEl = e.target.closest ? e.target.closest("[data-mic]") : null;
          if (micEl && (e.key === " " || e.key === "Enter")) {
            e.preventDefault();
            if (!recorder) recReleasedWhileWaiting = true;
            else if (!recTapToSend) stopRecording(recCancel);
          }
        });
        wrapEl.addEventListener("keydown", function (e) {
          var role = e.target.dataset && e.target.dataset.role;
          if (e.key === "Enter" && role === "chat-input") {
            /* 中文输入法选词回车不发送 */
            if (e.isComposing || e.keyCode === 229) return;
            e.preventDefault(); sendChat();
          }
          if (e.key === "Enter" && role === "invite") {
            e.preventDefault();
            var go = colEl.querySelector('[data-act="invite"]');
            if (go) go.click();
          }
          var micEl = e.target.closest ? e.target.closest("[data-mic]") : null;
          if (micEl && (e.key === " " || e.key === "Enter") && !e.repeat) {
            e.preventDefault();
            if (recUi && recUi.phase === "recording" && recTapToSend) stopRecording(false);
            else startRecording();
          }
          if (e.key === "Escape" && recorder) stopRecording(true);
          else if (e.key === "Escape" && lightbox) {
            lightbox = null; lightboxZoom = false; lastHtml = ""; render();
          } else if (e.key === "Escape" && pendingImage) {
            pendingImage = null; lastHtml = ""; render();
          }
          /* 聊天/排队/揭晓中 Esc 不误关整段连接，必须点明确按钮 */
          if (e.key === "Escape" && ["home", "setup", "card", "ended", "book", "chain", "rules"].indexOf(view) >= 0) closeWrap();
        });
        var scrollTick = false;
        wrapEl.addEventListener("scroll", function () {
          if (scrollTick || view !== "chat" || !unreadNew) return;
          scrollTick = true;
          requestAnimationFrame(function () {
            scrollTick = false;
            var end = colEl.querySelector('[data-role="chat-end"]');
            if (end && end.getBoundingClientRect().bottom - wrapEl.getBoundingClientRect().bottom < 300) {
              unreadNew = 0; render();
            }
          });
        }, { passive: true });
        if (window.visualViewport) {
          window.visualViewport.addEventListener("resize", function () {
            var ae = document.activeElement;
            if (wrapEl.classList.contains("is-open") && ae && ae.dataset && ae.dataset.role === "chat-input") {
              setTimeout(function () { ae.scrollIntoView({ block: "end" }); }, 60);
            }
          });
        }

        toastEl = document.createElement("div");
        toastEl.className = "udg-live-toast";
        toastEl.setAttribute("role", "status");
        document.body.appendChild(toastEl);

        var queued = false;
        function queueEnsure() {
          if (queued || (wrapEl && wrapEl.classList.contains("is-open"))) return;
          queued = true;
          requestAnimationFrame(function () { queued = false; ensureEntries(); });
        }
        new MutationObserver(queueEnsure).observe(document.body, { childList: true, subtree: true });
        new MutationObserver(function () { lastHtml = ""; render(); })
          .observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });

        /* 被外链带走/整页刷新后回来：30 分钟内直接回到刚才的聊天，
           不落在抽卡主页装作什么都没发生。 */
        window.addEventListener("pagehide", function () { saveChatSnapshot(true); });
        document.addEventListener("visibilitychange", function () {
          if (document.visibilityState === "hidden") saveChatSnapshot(true);
        });
        ensureEntries();
        ensureConnected();
        if (restoreChatSnapshot()) {
          openWrap();
          if (view === "chat" && chatLog.length) {
            var snapEnd = colEl.querySelector('[data-role="chat-end"]');
            if (snapEnd) snapEnd.scrollIntoView({ block: "end" });
          }
          toast(lang() === "zh" ? "已回到刚才的聊天" : "Back in your chat");
        } else render();
      }
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
      else init();
    })();
    