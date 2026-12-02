/* ============================================================================
 * 果子来了 · 商户端 APP 入口脚本（与客户端 1:1 同源 UI 设计）
 * 归属目录：mobile/merchant/**  （不修改冻结共享层 mobile/shared/** 及后端）
 * ==========================================================================*/
const api = FM.createClient({ tokenKey: 'fm_merchant_token' });
const Auth = api.state;

const router = FM.createRouter('/');
const R = router.state;

const Badge = Vue.reactive({ pendingCount: 0 });

const ROUTES = [
  { name: 'overview', re: /^\/$/,         view: 'mc-overview' },
  { name: 'orders',   re: /^\/orders$/,   view: 'mc-orders' },
  { name: 'products', re: /^\/products$/, view: 'mc-products' },
  { name: 'members',  re: /^\/members$/,  view: 'mc-members' },
  { name: 'more',     re: /^\/more$/,     view: 'mc-more' },
  { name: 'auth',     re: /^\/auth$/,     view: 'mc-auth' },
];

const TABS = [
  { path: '/',         label: '概览', icon: 'home' },
  { path: '/orders',   label: '订单', icon: 'receipt' },
  { path: '/products', label: '商品', icon: 'grid' },
  { path: '/members',  label: '会员', icon: 'users' },
  { path: '/more',     label: '门店', icon: 'store' },
];

function resolve(path) {
  for (const route of ROUTES) {
    if (route.re.test(path)) return { route, params: {} };
  }
  return { route: ROUTES[0], params: {} };
}

const ORDER_TABS = [
  ['pending',   '待确认', 'box'],
  ['confirmed', '待取货', 'truck'],
  ['completed', '已完成', 'check'],
  ['cancelled', '已取消', 'x-circle'],
  ['all',       '全部',   'receipt'],
];

const STATUS_CLASS = {
  pending: 'is-warn', confirmed: 'is-info', completed: 'is-ok', cancelled: 'is-muted',
};

const MAX_IMAGES = 6;

async function refreshPendingBadge() {
  if (!Auth.user || !Auth.user.isMerchant) {
    Badge.pendingCount = 0;
    return;
  }
  try {
    const res = await api.get('/merchant/stats');
    Badge.pendingCount = (res.stats && res.stats.pendingCount) || 0;
  } catch (_) { /* 静默忽略角标错误 */ }
}

/* ------------------------------------------------------------ 统一内联图标（同客户端） */
const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M9.5 20v-6h5v6"/>',
  grid: '<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><circle cx="8" cy="16" r="3"/><circle cx="16" cy="16" r="3"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z"/><path d="M9 8h6M9 12h6M9 16h4"/>',
  bag: '<path d="M6 8h12l-1 12H7L6 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M3 19a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14a4.5 4.5 0 0 1 4 4.5"/>',
  store: '<path d="M4 9 5.5 4h13L20 9"/><path d="M4 9a2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 6 0"/><path d="M5 11v9h14v-9"/>',
  leaf: '<path d="M5 20C5 11 11 5 20 4c-1 9-7 15-15 16Z"/><path d="M5 20c3-4 6-7 11-10"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/>',
  refresh: '<path d="M20 11a8 8 0 1 0 2 5.3"/><path d="M20 4v7h-7"/>',
  'chevron-right': '<path d="m9 6 6 6-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  bell: '<path d="M6 9a6 6 0 1 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9Z"/><path d="M10 19a2 2 0 0 0 4 0"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v8h14v-8"/><path d="M12 8v12"/><path d="M12 8H8.5a2.2 2.2 0 1 1 0-4.4C11 3.6 12 8 12 8Z"/><path d="M12 8h3.5a2.2 2.2 0 1 0 0-4.4C13 3.6 12 8 12 8Z"/>',
  diamond: '<path d="M6 4h12l3 5-9 11L3 9l3-5Z"/>',
  box: '<path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>',
  truck: '<path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7z"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17.5" cy="17.5" r="1.8"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  'x-circle': '<circle cx="12" cy="12" r="9"/><path d="m15 9-6 6M9 9l6 6"/>',
  logout: '<path d="M10 5H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h4"/><path d="m15 16 4-4-4-4"/><path d="M19 12H9"/>',
};

const McIcon = {
  props: { name: String },
  computed: { body() { return ICONS[this.name] || ICONS.leaf; } },
  template: `<span class="mc-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" v-html="body"></svg></span>`,
};

/* ============================================================ 1. 经营概览（同客户端首页风格） */
const McOverview = {
  data() { return { Auth, stats: null, pending: [], loading: true, days: 7 }; },
  computed: {
    trendRows() { return (this.stats && this.stats.revenueTrend) || []; },
    trendMax() { return this.trendRows.reduce((m, d) => Math.max(m, Number(d.salesCents) || 0), 0); },
    trendTotal() { return this.trendRows.reduce((s, d) => s + (Number(d.salesCents) || 0), 0); },
  },
  created() { this.load(); },
  methods: {
    fmtMoney: FM.fmtMoney,
    go(path) { router.navigate(path); },
    setDays(n) { if (this.days === n) return; this.days = n; this.load(); },
    barPx(d) {
      const v = Number(d.salesCents) || 0;
      if (!v) return '2px';
      return Math.max(4, Math.round(v / (this.trendMax || 1) * 84)) + 'px';
    },
    async load() {
      this.loading = true;
      try {
        const [stats, orders] = await Promise.all([
          api.get('/merchant/stats?days=' + this.days),
          api.get('/orders?status=pending'),
        ]);
        this.stats = stats.stats;
        this.pending = orders.orders.slice(0, 5);
        Badge.pendingCount = (this.stats && this.stats.pendingCount) || 0;
      } catch (e) {
        FM.toast(e.message, 'danger');
      } finally { this.loading = false; }
    },
  },
  template: `
  <div>
    <header class="mc-navbar">
      <div class="mc-nav-left">
        <span class="mc-nav-btn mc-nav-btn--ghost" aria-hidden="true"><mc-icon name="store"/></span>
      </div>
      <h1 class="mc-navbar-title">经营概览</h1>
      <div class="mc-nav-right">
        <button class="mc-nav-btn mc-nav-btn--ghost" @click="load" aria-label="刷新数据">
          <mc-icon name="refresh"/>
        </button>
      </div>
    </header>

    <!-- 同客户端首页的门店实景头图 -->
    <div class="mc-store-hero" role="img" aria-label="果子来了门店实景，商户工作台"></div>

    <div v-if="loading" class="mc-home-stack" style="margin-top:12px">
      <div class="fm-skeleton" v-for="n in 4" :key="n"></div>
    </div>

    <template v-else-if="stats">
      <div class="mc-home-stack">
        <!-- 悬浮双入口卡（同客户端「到店自提 | 门店地址」） -->
        <section class="mc-action-card">
          <button class="mc-action-item" @click="go('/orders')">
            <span class="mc-action-icon">
              <mc-icon name="receipt"/>
              <span class="mc-action-badge" v-if="stats.pendingCount > 0">{{ stats.pendingCount > 99 ? '99+' : stats.pendingCount }}</span>
            </span>
            <span class="mc-action-title"><span>处理预约</span><mc-icon name="chevron-right" class="mc-action-chevron"/></span>
            <span class="mc-action-sub">{{ stats.pendingCount ? ('待确认 ' + stats.pendingCount + ' 笔 · 立即接单') : '暂无待确认预约' }}</span>
          </button>
          <div class="mc-action-divider"></div>
          <button class="mc-action-item" @click="go('/products')">
            <span class="mc-action-icon"><mc-icon name="bag"/></span>
            <span class="mc-action-title"><span>商品管理</span><mc-icon name="chevron-right" class="mc-action-chevron"/></span>
            <span class="mc-action-sub">在售 {{ stats.productOnCount }} 款 · 下架 {{ stats.productOffCount }} 款</span>
          </button>
        </section>

        <!-- 四格核心数据卡（同客户端四格展示卡视觉节奏） -->
        <section class="mc-kpi-card" aria-label="核心经营指标">
          <div class="mc-kpi-tile">
            <b class="mc-kpi-num" :class="{ 'is-zero': !stats.salesCents }">{{ fmtMoney(stats.salesCents) }}</b>
            <span class="mc-kpi-label">累计营收</span>
            <span class="mc-kpi-bar"></span>
          </div>
          <div class="mc-kpi-tile">
            <b class="mc-kpi-num" :class="{ 'is-zero': !stats.confirmedCount }">{{ stats.confirmedCount }}</b>
            <span class="mc-kpi-label">待取货</span>
            <span class="mc-kpi-bar"></span>
          </div>
          <div class="mc-kpi-tile">
            <b class="mc-kpi-num" :class="{ 'is-zero': !stats.completedCount }">{{ stats.completedCount }}</b>
            <span class="mc-kpi-label">已完成</span>
            <span class="mc-kpi-bar"></span>
          </div>
          <div class="mc-kpi-tile">
            <b class="mc-kpi-num" :class="{ 'is-zero': !stats.memberCount }">{{ stats.memberCount }}</b>
            <span class="mc-kpi-label">会员数</span>
            <span class="mc-kpi-bar"></span>
          </div>
        </section>

        <!-- 深绿主推横幅（同客户端「积分好礼」深绿渐变 + 礼盒实拍图） -->
        <button class="mc-promo-banner" @click="go('/more')">
          <div class="mc-promo-copy">
            <h2>公告与积分</h2>
            <p>已发 {{ stats.pointsIssued }} 积分 · 兑换 {{ stats.redemptionCount }} 笔</p>
            <span class="mc-promo-pill">门店管理 <mc-icon name="chevron-right" style="width:13px;height:13px"/></span>
          </div>
          <div class="mc-promo-photo" aria-hidden="true"></div>
        </button>

        <!-- VIP 会员储值总览条（同客户端倾斜 VIP 绿卡） -->
        <button class="mc-vip-card" @click="go('/members')">
          <div class="mc-vip-badge"><mc-icon name="diamond" style="width:15px;height:15px"/>VIP</div>
          <div class="mc-vip-main">
            <b>会员储值管理</b>
            <span>共 {{ stats.memberCount }} 位会员 · 余额合计 {{ fmtMoney(stats.balanceCents) }}</span>
          </div>
          <span class="mc-vip-go"><mc-icon name="chevron-right" style="width:16px;height:16px"/></span>
        </button>
      </div>

      <!-- 待处理预约明细 -->
      <template v-if="pending.length">
        <div class="mc-section-head">
          <h2>待处理预约</h2>
          <button class="mc-text-btn" @click="go('/orders')">全部 <mc-icon name="chevron-right" style="width:14px;height:14px"/></button>
        </div>
        <div class="mc-stack--block">
          <div class="fm-list">
            <div class="fm-row" v-for="order in pending" :key="order.id" style="cursor:pointer" @click="go('/orders')">
              <div class="fm-row-main">
                <p class="fm-row-title">{{ order.productName }} × {{ order.quantity }}</p>
                <p class="fm-row-desc">{{ order.memberName }} · {{ order.memberPhone }} · {{ order.pickupTime || '时间不限' }}</p>
              </div>
              <div class="fm-row-side"><b style="color:var(--mc-green-deep)">{{ fmtMoney(order.totalCents) }}</b></div>
            </div>
          </div>
        </div>
      </template>

      <!-- 营收趋势 -->
      <div class="mc-section-head">
        <h2>营收趋势</h2>
        <div class="mc-seg-mini">
          <button :class="{ 'is-on': days === 7 }" @click="setDays(7)">7 天</button>
          <button :class="{ 'is-on': days === 30 }" @click="setDays(30)">30 天</button>
        </div>
      </div>
      <div class="mc-stack--block">
        <div class="fm-card" style="margin-bottom:0">
          <div class="mc-trend" :class="{ 'mc-trend--dense': days === 30 }"
               role="img" :aria-label="days + ' 天营收趋势，合计 ' + fmtMoney(trendTotal)">
            <div class="mc-trend-col" v-for="(d, i) in trendRows" :key="d.date">
              <span class="mc-trend-track">
                <span class="mc-trend-bar" :style="{ height: barPx(d) }"></span>
              </span>
              <span class="mc-trend-x">{{ days === 30 && i % 5 !== 0 ? '\u00A0' : d.date.slice(5) }}</span>
            </div>
          </div>
          <p class="mc-trend-foot">
            近 {{ days }} 天合计 <b style="color:var(--mc-green-deep)">{{ fmtMoney(trendTotal) }}</b>
            <span v-if="!trendTotal"> · 订单完成后自动计入营收</span>
          </p>
        </div>
      </div>

      <!-- 热销商品 -->
      <div class="mc-section-head"><h2>热销商品榜</h2></div>
      <div class="mc-stack--block">
        <div class="fm-list">
          <div class="fm-row" v-for="(item, idx) in stats.topProducts" :key="item.id">
            <span class="mc-rank" :class="{ 'is-top': idx < 3 }">{{ idx + 1 }}</span>
            <div class="fm-row-main">
              <p class="fm-row-title">{{ item.name }}</p>
              <p class="fm-row-desc">剩余库存 {{ item.stock }}</p>
            </div>
            <div class="fm-row-side"><b style="color:var(--c-ink)">已售 {{ item.sales }}</b></div>
          </div>
          <div class="fm-row" v-if="!stats.topProducts.length">
            <div class="fm-row-main"><p class="fm-row-desc">暂无销售数据</p></div>
          </div>
        </div>
      </div>
    </template>
  </div>`,
};

/* ============================================================ 2. 预约订单 */
const McOrders = {
  data() {
    return {
      orders: [], status: 'pending', keyword: '', dateFrom: '', dateTo: '',
      showDate: false, loading: true, detail: null, tabs: ORDER_TABS,
      pickMode: false, selected: [], batchBusy: false,
    };
  },
  created() { this.load(); },
  computed: {
    groups() {
      const pad = (n) => (n < 10 ? '0' + n : '' + n);
      const dayKey = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
      const now = new Date();
      const today = dayKey(now);
      const yesterday = dayKey(new Date(now.getTime() - 86400000));
      const out = [];
      const index = {};
      (this.orders || []).forEach((o) => {
        const key = String(o.createdAt || '').slice(0, 10) || '未知日期';
        if (!index[key]) {
          let label = key;
          if (key === today) label = '今天';
          else if (key === yesterday) label = '昨天';
          else if (key.length === 10) label = Number(key.slice(5, 7)) + ' 月 ' + Number(key.slice(8, 10)) + ' 日';
          index[key] = { key: key, label: label, items: [] };
          out.push(index[key]);
        }
        index[key].items.push(o);
      });
      return out;
    },
  },
  methods: {
    fmtMoney: FM.fmtMoney,
    statusClass(s) { return STATUS_CLASS[s] || 'is-muted'; },
    clearDates() { this.dateFrom = ''; this.dateTo = ''; this.load(); },
    clearSearch() { this.keyword = ''; this.load(); },
    async load() {
      this.loading = true;
      try {
        const q = new URLSearchParams({ status: this.status });
        if (this.keyword) q.set('keyword', this.keyword);
        if (this.dateFrom) q.set('dateFrom', this.dateFrom);
        if (this.dateTo) q.set('dateTo', this.dateTo);
        this.orders = (await api.get('/orders?' + q.toString())).orders;
        refreshPendingBadge();
      } catch (e) {
        FM.toast(e.message, 'danger');
      } finally { this.loading = false; }
    },
    async change(order, status, label) {
      if (!window.confirm('将订单 ' + order.orderNo + ' 标记为「' + label + '」？')) return;
      try {
        await api.post('/merchant/orders/' + order.id + '/status', { status });
        FM.toast('已' + label);
        this.detail = null;
        this.load();
      } catch (e) {
        FM.toast(e.message, 'danger');
      }
    },
    enterPick() { this.pickMode = true; this.selected = []; this.detail = null; },
    exitPick() { this.pickMode = false; this.selected = []; },
    isPicked(order) { return this.selected.indexOf(order.id) >= 0; },
    togglePick(order) {
      const i = this.selected.indexOf(order.id);
      if (i >= 0) this.selected.splice(i, 1);
      else this.selected.push(order.id);
    },
    eligibleFor(order, status) {
      if (status === 'confirmed') return order.status === 'pending';
      return order.status === 'pending' || order.status === 'confirmed';
    },
    selectAll() {
      const ids = this.orders
        .filter((o) => this.eligibleFor(o, 'confirmed') || this.eligibleFor(o, 'completed'))
        .map((o) => o.id);
      this.selected = ids;
      if (!ids.length) FM.toast('当前列表没有可批量处理的订单', 'danger');
    },
    async batch(status, label) {
      if (this.batchBusy) return;
      const picked = this.orders.filter((o) => this.selected.indexOf(o.id) >= 0 && this.eligibleFor(o, status));
      if (!picked.length) {
        FM.toast('选中的订单当前状态不能「' + label + '」', 'danger');
        return;
      }
      if (!window.confirm('将选中的 ' + picked.length + ' 笔订单批量' + label + '？')) return;

      this.batchBusy = true;
      let done = 0;
      let firstError = '';
      for (const order of picked) {
        try {
          await api.post('/merchant/orders/' + order.id + '/status', { status });
          done += 1;
        } catch (e) {
          if (!firstError) firstError = e.message;
        }
      }
      this.batchBusy = false;

      if (done) FM.toast('已' + label + ' ' + done + ' 笔');
      if (done < picked.length) {
        FM.toast((picked.length - done) + ' 笔失败' + (firstError ? '：' + firstError : ''), 'danger');
      }
      this.exitPick();
      this.load();
    },
    switchStatus(value) { this.status = value; this.exitPick(); this.load(); },
  },
  template: `
  <div>
    <header class="mc-navbar">
      <div class="mc-nav-left">
        <button v-if="!pickMode" :class="['mc-nav-pill', (showDate || dateFrom || dateTo) ? 'is-active' : '']"
                @click="showDate = !showDate">日期</button>
      </div>
      <h1 class="mc-navbar-title">预约订单</h1>
      <div class="mc-nav-right">
        <button v-if="!pickMode" class="mc-nav-pill" @click="enterPick">批量</button>
        <button v-else class="mc-nav-pill is-primary" @click="exitPick">完成</button>
      </div>
    </header>

    <div class="mc-batch-bar" v-if="pickMode">
      <button class="fm-btn fm-btn-sm" @click="selectAll">全选</button>
      <span class="mc-batch-count">已选 {{ selected.length }} 笔</span>
      <button class="fm-btn fm-btn-sm fm-btn-primary" :disabled="batchBusy"
              @click="batch('confirmed', '确认')">{{ batchBusy ? '处理中…' : '批量确认' }}</button>
      <button class="fm-btn fm-btn-sm fm-btn-ghost" :disabled="batchBusy"
              @click="batch('completed', '完成')">批量完成</button>
    </div>

    <!-- 状态图标快捷栏（同客户端订单状态图标风格） -->
    <section class="mc-order-shortcuts" aria-label="订单状态筛选">
      <button v-for="item in tabs" :key="item[0]"
              :class="['mc-shortcut', { 'is-on': status === item[0] }]"
              @click="switchStatus(item[0])">
        <mc-icon :name="item[2]"/>
        <span>{{ item[1] }}</span>
      </button>
    </section>

    <div class="mc-search-wrap mc-search-wrap--float">
      <form class="mc-search-pill" @submit.prevent="load">
        <mc-icon name="search"/>
        <input v-model.trim="keyword" placeholder="搜索订单号 / 商品 / 手机号">
        <button v-if="keyword" type="button" class="mc-search-clear" @click="clearSearch" aria-label="清空">×</button>
        <button class="mc-search-btn" type="submit">搜索</button>
      </form>
    </div>

    <div class="mc-daterow" v-if="showDate">
      <input class="fm-input" type="date" v-model="dateFrom" @change="load" aria-label="开始日期">
      <span class="mc-daterow-sep">至</span>
      <input class="fm-input" type="date" v-model="dateTo" @change="load" aria-label="结束日期">
      <button v-if="dateFrom || dateTo" class="fm-btn fm-btn-sm" @click="clearDates">清除</button>
    </div>

    <div class="mc-stack--block">
      <template v-if="loading">
        <div class="fm-skeleton" v-for="n in 4" :key="n"></div>
      </template>
      <div v-else-if="!orders.length" class="mc-empty">
        <mc-icon name="calendar"/>
        <h3>这个状态下还没有订单</h3>
        <p>切换上方状态图标，查看其他预约单</p>
      </div>
      <template v-else>
        <template v-for="group in groups" :key="group.key">
          <div class="mc-group">
            <span class="mc-group-label">{{ group.label }}</span>
            <span class="mc-group-count">{{ group.items.length }} 笔</span>
          </div>
          <div class="fm-card mc-order" v-for="order in group.items" :key="order.id"
               :class="{ 'mc-card--picked': pickMode && isPicked(order) }"
               @click="pickMode ? togglePick(order) : (detail = order)">
            <div class="mc-order-head">
              <span class="mc-pick" v-if="pickMode" :class="{ 'is-on': isPicked(order) }">{{ isPicked(order) ? '✓' : '' }}</span>
              <span class="mc-order-no">{{ order.orderNo }}</span>
              <span class="fm-badge" :class="statusClass(order.status)">{{ order.statusText }}</span>
            </div>
            <p class="mc-order-name">{{ order.productName }}<span class="mc-order-qty">× {{ order.quantity }}</span></p>
            <p class="mc-order-sub">{{ order.memberName }} · {{ order.memberPhone }}</p>
            <p class="mc-order-sub"><span class="mc-order-when">{{ order.pickupTime || '取货时间不限' }}</span> · {{ order.payMethod === 'balance' ? '余额支付' : '到店支付' }}</p>
            <div class="mc-order-foot">
              <span class="mc-order-price">{{ fmtMoney(order.totalCents) }}</span>
              <span class="mc-order-actions">
                <button v-if="order.status === 'pending'" class="fm-btn fm-btn-sm fm-btn-primary"
                        @click.stop="change(order, 'confirmed', '确认')">确认</button>
                <button v-if="order.status === 'pending' || order.status === 'confirmed'"
                        :class="['fm-btn', 'fm-btn-sm', order.status === 'confirmed' ? 'fm-btn-primary' : 'fm-btn-ghost']"
                        @click.stop="change(order, 'completed', '完成')">完成</button>
                <button v-if="order.status === 'pending' || order.status === 'confirmed'" class="fm-btn fm-btn-sm fm-btn-danger"
                        @click.stop="change(order, 'cancelled', '取消')">取消</button>
              </span>
            </div>
          </div>
        </template>
      </template>
    </div>

    <div class="fm-mask" v-if="detail" @click="detail = null"></div>
    <div class="fm-sheet" v-if="detail">
      <div class="mc-sheet-handle"></div>
      <h3 class="fm-sheet-title">订单详情</h3>
      <div class="fm-kv"><span>订单号</span><b>{{ detail.orderNo }}</b></div>
      <div class="fm-kv"><span>状态</span><b>{{ detail.statusText }}</b></div>
      <div class="fm-kv"><span>会员</span><b>{{ detail.memberName }}（{{ detail.memberPhone }}）</b></div>
      <div class="fm-kv"><span>商品</span><b>{{ detail.productName }} × {{ detail.quantity }}</b></div>
      <div class="fm-kv"><span>单价</span><b>{{ fmtMoney(detail.unitPriceCents) }}</b></div>
      <div class="fm-kv"><span>订单金额</span><b style="color:var(--mc-green-deep)">{{ fmtMoney(detail.totalCents) }}</b></div>
      <div class="fm-kv"><span>支付方式</span><b>{{ detail.payMethod === 'balance' ? '余额支付（已扣款）' : '到店支付' }}</b></div>
      <div class="fm-kv"><span>预约取货</span><b>{{ detail.pickupTime || '时间不限' }}</b></div>
      <div class="fm-kv"><span>会员备注</span><b>{{ detail.note || '无' }}</b></div>
      <div class="fm-kv"><span>下单时间</span><b>{{ detail.createdAt }}</b></div>
      <div class="fm-kv"><span>已发积分</span><b>{{ detail.pointsGained || 0 }}</b></div>
      <div class="fm-sheet-foot">
        <button class="fm-btn" @click="detail = null">关闭</button>
        <button v-if="detail.status === 'pending'" class="fm-btn fm-btn-primary" @click="change(detail, 'confirmed', '确认')">确认接单</button>
        <button v-else-if="detail.status === 'confirmed'" class="fm-btn fm-btn-primary" @click="change(detail, 'completed', '完成')">完成取货</button>
      </div>
    </div>
  </div>`,
};

/* ============================================================ 3. 商品管理（同客户端点单页左右分栏） */
const McProducts = {
  data() {
    return {
      products: [], categories: [], keyword: '', category: '', loading: true,
      formOpen: false, mode: 'create', form: null, errors: {}, saving: false,
      uploading: false, urlDraft: '', maxImages: MAX_IMAGES,
    };
  },
  created() { this.load(); },
  computed: {
    formTitle() { return this.mode === 'create' ? '新增商品' : '编辑商品'; },
    summary() {
      const list = this.products || [];
      const on = list.filter((p) => p.status === 'on').length;
      return {
        total: list.length,
        on: on,
        off: list.length - on,
        out: list.filter((p) => Number(p.stock) <= 0).length,
      };
    },
    sidebarCategories() {
      return ['', ...this.categories.filter(Boolean)];
    },
  },
  methods: {
    fmtMoney: FM.fmtMoney,
    centsToYuan: FM.centsToYuan,
    yuanToCents: FM.yuanToCents,
    clearSearch() { this.keyword = ''; this.load(); },
    async load() {
      this.loading = true;
      try {
        const q = new URLSearchParams({ scope: 'all' });
        if (this.keyword) q.set('keyword', this.keyword);
        if (this.category) q.set('category', this.category);
        const data = await api.get('/products?' + q.toString());
        this.products = data.products;
        if (data.categories && data.categories.length) this.categories = data.categories;
      } catch (e) {
        FM.toast(e.message, 'danger');
      } finally { this.loading = false; }
    },
    pickCategory(name) { this.category = name; this.load(); },
    blankForm() {
      return {
        id: null, name: '', category: '时令鲜果', priceYuan: '', originPriceYuan: '',
        unit: '份', stock: 0, status: 'on', description: '', images: [],
      };
    },
    openCreate() {
      this.mode = 'create';
      this.form = this.blankForm();
      this.errors = {};
      this.urlDraft = '';
      this.formOpen = true;
    },
    openEdit(product) {
      this.mode = 'edit';
      const gallery = Array.isArray(product.images) && product.images.length
        ? product.images.slice()
        : (product.imageUrl ? [product.imageUrl] : []);
      this.form = {
        id: product.id,
        name: product.name,
        category: product.category,
        priceYuan: this.centsToYuan(product.priceCents),
        originPriceYuan: product.originPriceCents ? this.centsToYuan(product.originPriceCents) : '',
        unit: product.unit,
        stock: product.stock,
        status: product.status,
        description: product.description || '',
        images: gallery.slice(0, MAX_IMAGES),
      };
      this.errors = {};
      this.urlDraft = '';
      this.formOpen = true;
    },
    closeForm() {
      if (this.saving || this.uploading) return;
      this.formOpen = false;
      this.form = null;
      this.errors = {};
      this.urlDraft = '';
    },
    validate() {
      const f = this.form;
      const errors = {};
      const name = String(f.name || '').trim();
      if (!name) errors.name = '请填写商品名称';
      else if (name.length > 64) errors.name = '名称不能超过 64 个字';

      if (f.priceYuan === '' || f.priceYuan === null || f.priceYuan === undefined || isNaN(Number(f.priceYuan))) {
        errors.priceYuan = '请填写售价';
      } else if (Number(f.priceYuan) < 0) {
        errors.priceYuan = '售价不能为负数';
      }

      if (f.originPriceYuan !== '' && f.originPriceYuan !== null && f.originPriceYuan !== undefined) {
        if (isNaN(Number(f.originPriceYuan)) || Number(f.originPriceYuan) < 0) {
          errors.originPriceYuan = '划线价不能为负数';
        }
      }

      const stockRaw = String(f.stock === null || f.stock === undefined ? '' : f.stock).trim();
      const stock = stockRaw === '' ? 0 : Number(stockRaw);
      if (!Number.isInteger(stock) || stock < 0) errors.stock = '库存必须是 0 或正整数';

      if (String(f.category || '').length > 32) errors.category = '分类不能超过 32 个字';
      if (String(f.unit || '').length > 32) errors.unit = '规格单位不能超过 32 个字';
      if (String(f.description || '').length > 2000) errors.description = '商品详情不能超过 2000 个字';
      const gallery = Array.isArray(f.images) ? f.images : [];
      if (gallery.length > MAX_IMAGES) errors.images = '最多只能放 ' + MAX_IMAGES + ' 张图';
      else if (gallery.some((u) => String(u).trim().length > 512)) errors.images = '单张图片地址不能超过 512 个字符';

      this.errors = errors;
      const count = Object.keys(errors).length;
      if (count) {
        FM.toast('还有 ' + count + ' 处需要修正', 'danger');
        return false;
      }
      return true;
    },
    async save() {
      if (!this.validate()) return;
      const f = this.form;
      const stockRaw = String(f.stock === null || f.stock === undefined ? '' : f.stock).trim();
      const payload = {
        name: String(f.name || '').trim(),
        category: String(f.category || '').trim() || '时令鲜果',
        priceCents: this.yuanToCents(f.priceYuan),
        originPriceCents: (f.originPriceYuan === '' || f.originPriceYuan === null || f.originPriceYuan === undefined)
          ? 0 : this.yuanToCents(f.originPriceYuan),
        unit: String(f.unit || '').trim() || '份',
        stock: stockRaw === '' ? 0 : Number(stockRaw),
        status: f.status === 'off' ? 'off' : 'on',
        description: String(f.description || '').trim(),
        images: (Array.isArray(f.images) ? f.images : [])
          .map((u) => String(u || '').trim()).filter(Boolean).slice(0, MAX_IMAGES),
      };
      payload.imageUrl = payload.images[0] || '';
      this.saving = true;
      try {
        if (this.mode === 'create') {
          await api.post('/merchant/products', payload);
        } else {
          await api.put('/merchant/products/' + f.id, payload);
        }
        FM.toast(this.mode === 'create'
          ? (payload.status === 'on' ? '商品已上架' : '已保存，暂未上架')
          : '商品已更新');
        this.formOpen = false;
        this.form = null;
        this.urlDraft = '';
        this.load();
      } catch (e) {
        FM.toast(e.message, 'danger');
      } finally { this.saving = false; }
    },
    async pickImage(event) {
      const input = event.target;
      const files = Array.from(input.files || []);
      input.value = '';
      if (!files.length) return;

      const room = MAX_IMAGES - this.form.images.length;
      if (room <= 0) { FM.toast('最多 ' + MAX_IMAGES + ' 张，先删掉一张再加', 'danger'); return; }

      let accepted = 0;
      for (const file of files) {
        if (accepted >= room) break;
        if (!/^image\//.test(file.type)) { FM.toast(file.name + ' 不是图片，已跳过', 'danger'); continue; }
        if (file.size > 5 * 1024 * 1024) { FM.toast(file.name + ' 超过 5MB，已跳过', 'danger'); continue; }
        accepted += 1;
        await this.uploadImage(file);
      }
      if (files.length > accepted) {
        FM.toast('最多 ' + MAX_IMAGES + ' 张，多出来的没有添加', 'danger');
      }
    },
    async uploadImage(file) {
      this.uploading = true;
      try {
        const fd = new FormData();
        fd.append('file', file);
        const base = String(api.config.baseUrl || '/api').replace(/\/+$/, '');
        const headers = { Accept: 'application/json' };
        if (api.state.token) headers.Authorization = 'Bearer ' + api.state.token;
        const res = await fetch(base + '/merchant/upload', { method: 'POST', headers: headers, body: fd });

        let data = null;
        try { data = await res.json(); } catch (err) { data = null; }
        if (!res.ok || !data || data.ok !== true || !data.url) {
          throw new Error((data && data.ok === false && data.error) ? data.error : 'NOT_READY');
        }

        if (this.form.images.length >= MAX_IMAGES) return;
        this.form.images.push(data.url);
        FM.toast('已添加第 ' + this.form.images.length + ' 张');
      } catch (e) {
        const msg = String((e && e.message) || '');
        FM.toast(msg === 'NOT_READY'
          ? '上传失败：服务端没有返回图片地址，请重试'
          : msg, 'danger');
      } finally { this.uploading = false; }
    },
    removeImage(index) {
      if (this.saving) return;
      this.form.images.splice(index, 1);
    },
    setCover(index) {
      if (index <= 0 || this.saving) return;
      const list = this.form.images;
      const url = list.splice(index, 1)[0];
      list.unshift(url);
      FM.toast('已设为封面');
    },
    addUrl() {
      const url = String(this.urlDraft || '').trim();
      if (!url) return;
      if (this.form.images.length >= MAX_IMAGES) {
        FM.toast('最多 ' + MAX_IMAGES + ' 张，先删掉一张再加', 'danger');
        return;
      }
      if (url.length > 512) { FM.toast('图片地址不能超过 512 个字符', 'danger'); return; }
      this.form.images.push(url);
      this.urlDraft = '';
    },
    async toggle(product) {
      const next = product.status === 'on' ? 'off' : 'on';
      try {
        await api.post('/products/' + product.id + '/status', { status: next });
        FM.toast(next === 'on' ? '已上架' : '已下架');
        this.load();
      } catch (e) { FM.toast(e.message, 'danger'); }
    },
    async remove(product) {
      const sold = Number(product.sales) || 0;
      const extra = sold > 0
        ? '\n\n该商品已有 ' + sold + ' 笔销售记录。删除后历史订单仍在，但看不到商品信息了，建议改为「下架」。'
        : '';
      if (!window.confirm('确定删除「' + product.name + '」？\n此操作不可恢复。' + extra)) return;
      try {
        await api.del('/merchant/products/' + product.id + '/delete');
        FM.toast('商品已删除');
        this.load();
      } catch (e) { FM.toast(e.message, 'danger'); }
    },
  },
  template: `
  <div class="mc-goods-page">
    <header class="mc-navbar">
      <div class="mc-nav-left"></div>
      <h1 class="mc-navbar-title">商品管理</h1>
      <div class="mc-nav-right">
        <button class="mc-nav-pill is-primary" @click="openCreate">
          <mc-icon name="plus" style="width:14px;height:14px"/>新增
        </button>
      </div>
    </header>

    <!-- 圆角搜索栏（同客户端点单页） -->
    <div class="mc-search-wrap">
      <form class="mc-search-pill" @submit.prevent="load">
        <mc-icon name="search"/>
        <input v-model.trim="keyword" placeholder="请输入商品名称 / 关键词…">
        <button v-if="keyword" type="button" class="mc-search-clear" @click="clearSearch" aria-label="清空">×</button>
        <button class="mc-search-btn" type="submit">搜索</button>
      </form>
    </div>

    <!-- 深色库存概览条（同客户端「进店必买」深色横栏） -->
    <div class="mc-dark-bar">
      <span>在售<em>{{ summary.on }}</em>款</span>
      <span>已下架<em>{{ summary.off }}</em>款</span>
      <span>缺货<em :class="{ 'is-warn': summary.out > 0 }">{{ summary.out }}</em>款</span>
    </div>

    <!-- 左右分栏商品管理（同客户端点单页布局） -->
    <div class="mc-split">
      <aside class="mc-sidebar" aria-label="商品分类">
        <button v-for="cat in sidebarCategories" :key="cat || '__all'"
                :class="['mc-side-item', category === cat ? 'active' : '']"
                @click="pickCategory(cat)">
          <span>{{ cat === '' ? '全部鲜果' : cat }}</span>
          <span class="mc-side-sub" v-if="cat === ''">全部</span>
        </button>
      </aside>

      <section class="mc-pane">
        <template v-if="loading">
          <div class="fm-skeleton" v-for="n in 4" :key="n"></div>
        </template>
        <div v-else-if="!products.length" class="mc-empty" style="box-shadow:none;padding:32px 10px">
          <mc-icon name="bag"/>
          <template v-if="keyword || category">
            <h3>暂无匹配商品</h3>
            <p>换个关键词或分类试试看</p>
            <button class="fm-btn fm-btn-sm fm-btn-primary" @click="keyword = ''; pickCategory('')">查看全部</button>
          </template>
          <template v-else>
            <h3>店铺里还没有商品</h3>
            <p>点击右上角新增，上架第一款鲜果</p>
            <button class="fm-btn fm-btn-sm fm-btn-primary" @click="openCreate">+ 新增商品</button>
          </template>
        </div>
        <article v-else class="mc-menu-item" v-for="item in products" :key="item.id">
          <div class="mc-menu-top">
            <div class="mc-menu-thumb">
              <img v-if="item.imageUrl" :src="item.imageUrl" :alt="item.name" loading="lazy" @error="item.imageUrl = ''">
              <div v-else class="mc-goods-img--empty"><mc-icon name="leaf" style="width:18px;height:18px"/><span>无图</span></div>
              <div v-if="item.status === 'off'" class="mc-status-mask">已下架</div>
              <div v-else-if="Number(item.stock) <= 0" class="mc-status-mask">缺货</div>
            </div>
            <div class="mc-menu-info">
              <h3>{{ item.name }}</h3>
              <p class="mc-menu-meta">{{ item.unit }} · 已售 {{ item.sales }}</p>
              <div class="mc-menu-price-row">
                <span class="mc-goods-price">{{ fmtMoney(item.priceCents) }}</span>
                <span class="fm-origin" v-if="item.originPriceCents > item.priceCents">{{ fmtMoney(item.originPriceCents) }}</span>
                <span class="mc-stock" :class="{ 'is-low': Number(item.stock) > 0 && Number(item.stock) <= 10, 'is-out': Number(item.stock) <= 0 }">
                  {{ Number(item.stock) <= 0 ? '缺货' : (Number(item.stock) <= 10 ? '仅剩 ' + item.stock : '库存 ' + item.stock) }}
                </span>
              </div>
            </div>
          </div>
          <div class="mc-menu-actions">
            <button class="mc-mini-btn" @click="openEdit(item)">编辑</button>
            <button class="mc-mini-btn is-green" @click="toggle(item)">{{ item.status === 'on' ? '下架' : '上架' }}</button>
            <button class="mc-mini-btn is-danger" @click="remove(item)">删除</button>
          </div>
        </article>
      </section>
    </div>

    <!-- 新增 / 编辑商品弹层（含 6 图集上传） -->
    <div class="fm-mask" v-if="formOpen" @click="closeForm"></div>
    <div class="fm-sheet" v-if="formOpen && form">
      <div class="mc-sheet-handle"></div>
      <h3 class="fm-sheet-title">{{ formTitle }}</h3>

      <div class="fm-field">
        <label class="fm-label">商品图集 <span class="mc-label-note">最多 {{ maxImages }} 张，第一张为封面</span></label>
        <div class="mc-gallery" v-if="form">
          <div class="mc-gallery-item" v-for="(url, i) in form.images" :key="url + '@' + i">
            <img :src="url" :alt="'第 ' + (i + 1) + ' 张图'" @click="setCover(i)"
                 :title="i === 0 ? '当前封面' : '点一下设为封面'">
            <span class="mc-gallery-cover" v-if="i === 0">封面</span>
            <button type="button" class="mc-gallery-del" :disabled="saving"
                    :aria-label="'删除第 ' + (i + 1) + ' 张图'" @click.stop="removeImage(i)">×</button>
          </div>
          <div class="mc-gallery-add" v-if="form.images.length < maxImages">
            <div class="mc-gallery-add-hint">{{ uploading ? '上传中…' : '添加图片' }}</div>
            <div class="mc-gallery-add-btns">
              <label class="mc-gallery-btn">
                拍照
                <input class="mc-file" type="file" accept="image/*" capture="environment" multiple
                       :disabled="uploading" @change="pickImage">
              </label>
              <label class="mc-gallery-btn">
                相册
                <input class="mc-file" type="file" accept="image/*" multiple
                       :disabled="uploading" @change="pickImage">
              </label>
            </div>
          </div>
        </div>
        <input class="fm-input" v-model.trim="urlDraft" @change="addUrl" @keyup.enter="addUrl"
               :disabled="!form || form.images.length >= maxImages"
               placeholder="或粘贴图片地址后回车添加">
        <p class="mc-hint">支持 jpg / png / webp / gif，单张不超过 5MB</p>
        <p class="mc-form-error" v-if="errors.images">{{ errors.images }}</p>
      </div>

      <div class="fm-field">
        <label class="fm-label">商品名称 <em class="mc-req">*</em></label>
        <input class="fm-input" v-model.trim="form.name" maxlength="64" placeholder="例：丹东红颜草莓 500g">
        <p class="mc-form-error" v-if="errors.name">{{ errors.name }}</p>
      </div>

      <div class="mc-form-row">
        <div class="fm-field">
          <label class="fm-label">售价（元）<em class="mc-req">*</em></label>
          <input class="fm-input" type="number" step="0.01" min="0" v-model="form.priceYuan" placeholder="0.00">
          <p class="mc-form-error" v-if="errors.priceYuan">{{ errors.priceYuan }}</p>
        </div>
        <div class="fm-field">
          <label class="fm-label">划线价（元）</label>
          <input class="fm-input" type="number" step="0.01" min="0" v-model="form.originPriceYuan" placeholder="选填">
          <p class="mc-form-error" v-if="errors.originPriceYuan">{{ errors.originPriceYuan }}</p>
        </div>
      </div>

      <div class="mc-form-row">
        <div class="fm-field">
          <label class="fm-label">库存</label>
          <input class="fm-input" type="number" min="0" step="1" v-model="form.stock">
          <p class="mc-form-error" v-if="errors.stock">{{ errors.stock }}</p>
        </div>
        <div class="fm-field">
          <label class="fm-label">规格单位</label>
          <input class="fm-input" v-model.trim="form.unit" maxlength="32" placeholder="份 / 斤 / 盒">
          <p class="mc-form-error" v-if="errors.unit">{{ errors.unit }}</p>
        </div>
      </div>

      <div class="fm-field">
        <label class="fm-label">分类</label>
        <input class="fm-input" v-model.trim="form.category" maxlength="32" list="mc-category-list" placeholder="时令鲜果">
        <datalist id="mc-category-list">
          <option v-for="name in categories" :key="name" :value="name"></option>
        </datalist>
        <p class="mc-form-error" v-if="errors.category">{{ errors.category }}</p>
      </div>

      <div class="fm-field">
        <label class="fm-label">上架状态</label>
        <select class="fm-select" v-model="form.status">
          <option value="on">立即上架（客户端可见）</option>
          <option value="off">先存为下架</option>
        </select>
      </div>

      <div class="fm-field">
        <label class="fm-label">商品详情</label>
        <textarea class="fm-textarea" v-model.trim="form.description" maxlength="2000" placeholder="产地、口感、保存方式…"></textarea>
        <p class="mc-hint">{{ (form.description || '').length }}/2000</p>
        <p class="mc-form-error" v-if="errors.description">{{ errors.description }}</p>
      </div>

      <div class="fm-sheet-foot mc-sheet-foot">
        <button class="fm-btn" :disabled="saving || uploading" @click="closeForm">取消</button>
        <button class="fm-btn fm-btn-primary" :disabled="saving || uploading" @click="save">
          {{ saving ? '保存中…' : (mode === 'create' ? '保存' : '保存修改') }}
        </button>
      </div>
    </div>
  </div>`,
};

/* ============================================================ 4. 会员管理 */
const McMembers = {
  data() {
    return {
      members: [], keyword: '', loading: true,
      target: null, form: { type: 'in', amount: '', reason: '' }, saving: false,
      detail: null, detailData: null,
    };
  },
  created() { this.load(); },
  methods: {
    fmtMoney: FM.fmtMoney,
    yuanToCents: FM.yuanToCents,
    clearSearch() { this.keyword = ''; this.load(); },
    async load() {
      this.loading = true;
      try {
        const q = new URLSearchParams();
        if (this.keyword) q.set('keyword', this.keyword);
        this.members = (await api.get('/merchant/members?' + q.toString())).members;
      } catch (e) {
        FM.toast(e.message, 'danger');
      } finally { this.loading = false; }
    },
    openBalance(member) {
      this.target = member;
      this.form = { type: 'in', amount: '', reason: '' };
    },
    async submitBalance() {
      const amount = Number(this.form.amount);
      if (!amount || amount <= 0) { FM.toast('请输入大于 0 的金额', 'danger'); return; }
      const changeCents = this.form.type === 'in' ? this.yuanToCents(amount) : -this.yuanToCents(amount);
      this.saving = true;
      try {
        await api.post('/merchant/members/' + this.target.id + '/balance', {
          changeCents: changeCents,
          reason: this.form.reason || (this.form.type === 'in' ? '门店充值' : '门店扣减'),
        });
        FM.toast(this.form.type === 'in' ? '充值成功' : '扣减成功');
        this.target = null;
        this.load();
      } catch (e) {
        FM.toast(e.message, 'danger');
      } finally { this.saving = false; }
    },
    async openDetail(member) {
      try {
        this.detailData = await api.get('/merchant/members/' + member.id);
        this.detail = member;
      } catch (e) { FM.toast(e.message, 'danger'); }
    },
  },
  template: `
  <div>
    <header class="mc-navbar">
      <div class="mc-nav-left"></div>
      <h1 class="mc-navbar-title">会员管理</h1>
      <div class="mc-nav-right">
        <button class="mc-nav-btn mc-nav-btn--ghost" @click="load" aria-label="刷新会员">
          <mc-icon name="refresh"/>
        </button>
      </div>
    </header>

    <div class="mc-search-wrap mc-search-wrap--float">
      <form class="mc-search-pill" @submit.prevent="load">
        <mc-icon name="search"/>
        <input v-model.trim="keyword" placeholder="搜索手机号 / 会员昵称">
        <button v-if="keyword" type="button" class="mc-search-clear" @click="clearSearch" aria-label="清空">×</button>
        <button class="mc-search-btn" type="submit">搜索</button>
      </form>
    </div>

    <div class="mc-stack--block">
      <template v-if="loading">
        <div class="fm-skeleton" v-for="n in 4" :key="n"></div>
      </template>
      <div v-else-if="!members.length" class="mc-empty">
        <mc-icon name="users"/>
        <h3>还没有会员</h3>
        <p>顾客在会员端用手机号注册后，会出现在这里</p>
      </div>
      <div v-else class="fm-card" v-for="member in members" :key="member.id">
        <div class="mc-member-head">
          <div class="mc-avatar" aria-hidden="true">{{ String(member.nickname || '果').slice(0, 1) }}</div>
          <div class="mc-member-id">
            <b>{{ member.nickname }}</b>
            <p class="mc-member-phone">{{ member.phone }}</p>
          </div>
          <div class="mc-member-money">
            <b class="mc-member-balance">{{ fmtMoney(member.balanceCents) }}</b>
            <span class="mc-member-points">{{ member.points }} 积分</span>
          </div>
        </div>
        <div class="mc-member-stats">
          <span>预约 <b>{{ member.orderCount }}</b> 笔</span>
          <span>累计消费 <b>{{ fmtMoney(member.totalSpentCents) }}</b></span>
        </div>
        <div class="mc-member-actions">
          <button class="fm-btn fm-btn-sm fm-btn-primary" @click="openBalance(member)">调整余额</button>
          <button class="fm-btn fm-btn-sm fm-btn-ghost" @click="openDetail(member)">账户明细</button>
        </div>
      </div>
    </div>

    <div class="fm-mask" v-if="target" @click="target = null"></div>
    <div class="fm-sheet" v-if="target">
      <div class="mc-sheet-handle"></div>
      <h3 class="fm-sheet-title">调整余额 · {{ target.nickname }}</h3>
      <p class="fm-muted" style="margin:0 0 14px">当前可用余额：<b style="color:var(--mc-green-deep)">{{ fmtMoney(target.balanceCents) }}</b></p>
      <div class="fm-field">
        <label class="fm-label">操作类型</label>
        <select class="fm-select" v-model="form.type">
          <option value="in">充值 / 增加</option>
          <option value="out">扣减</option>
        </select>
      </div>
      <div class="fm-field">
        <label class="fm-label">金额（元）</label>
        <input class="fm-input" type="number" step="0.01" min="0.01" v-model="form.amount" placeholder="0.00">
      </div>
      <div class="fm-field">
        <label class="fm-label">事由</label>
        <input class="fm-input" v-model.trim="form.reason" placeholder="例：门店充值 100 元">
      </div>
      <div class="fm-sheet-foot">
        <button class="fm-btn" @click="target = null">取消</button>
        <button class="fm-btn fm-btn-primary" :disabled="saving" @click="submitBalance">{{ saving ? '提交中…' : '确认调整' }}</button>
      </div>
    </div>

    <div class="fm-mask" v-if="detail && detailData" @click="detail = null; detailData = null"></div>
    <div class="fm-sheet" v-if="detail && detailData">
      <div class="mc-sheet-handle"></div>
      <h3 class="fm-sheet-title">账户明细 · {{ detail.nickname }}</h3>
      <div class="mc-wallet-box">
        <div class="mc-wallet-cell"><span>当前余额</span><b>{{ fmtMoney(detailData.member.balanceCents) }}</b></div>
        <div class="mc-summary-divider"></div>
        <div class="mc-wallet-cell"><span>可用积分</span><b>{{ detailData.member.points }}</b></div>
      </div>
      <h4 class="fm-card-title">余额流水</h4>
      <div class="fm-list" style="margin-bottom:14px">
        <div class="fm-row" v-for="log in detailData.balanceLogs" :key="log.id">
          <div class="fm-row-main">
            <p class="fm-row-title">{{ log.reason }}</p>
            <p class="fm-row-desc">{{ log.createdAt }} · {{ log.operator }}</p>
          </div>
          <div class="fm-row-side">
            <b :class="log.changeCents > 0 ? 'mc-up' : 'mc-down'">
              {{ log.changeCents > 0 ? '+' : '' }}{{ fmtMoney(log.changeCents) }}
            </b>
          </div>
        </div>
        <div class="fm-row" v-if="!detailData.balanceLogs.length"><div class="fm-row-main"><p class="fm-row-desc">暂无余额流水</p></div></div>
      </div>
      <h4 class="fm-card-title">积分流水</h4>
      <div class="fm-list">
        <div class="fm-row" v-for="log in detailData.pointsLogs" :key="log.id">
          <div class="fm-row-main">
            <p class="fm-row-title">{{ log.reason }}</p>
            <p class="fm-row-desc">{{ log.createdAt }} · {{ log.operator }}</p>
          </div>
          <div class="fm-row-side">
            <b :class="log.change > 0 ? 'mc-up' : 'mc-down'">
              {{ log.change > 0 ? '+' : '' }}{{ log.change }}
            </b>
          </div>
        </div>
        <div class="fm-row" v-if="!detailData.pointsLogs.length"><div class="fm-row-main"><p class="fm-row-desc">暂无积分流水</p></div></div>
      </div>
      <div class="fm-sheet-foot"><button class="fm-btn fm-btn-block" @click="detail = null; detailData = null">关闭</button></div>
    </div>
  </div>`,
};

/* ============================================================ 5. 门店管理（同客户端会员中心风格） */
const McMore = {
  data() {
    return {
      Auth,
      tab: 'notice', notices: [], prizes: [], redemptions: [], loading: true,
      noticeForm: null, noticeMode: 'create', noticeSaving: false,
      prizeForm: null, prizeMode: 'create', prizeSaving: false,
    };
  },
  created() { this.load(); },
  methods: {
    go(path) { router.navigate(path); },
    async load() {
      this.loading = true;
      try {
        const [notices, prizes, redemptions] = await Promise.all([
          api.get('/announcements'),
          api.get('/prizes?scope=all'),
          api.get('/redemptions'),
        ]);
        this.notices = notices.announcements;
        this.prizes = prizes.prizes;
        this.redemptions = redemptions.redemptions;
      } catch (e) {
        FM.toast(e.message, 'danger');
      } finally { this.loading = false; }
    },
    async issue(item) {
      if (!window.confirm('确认已向 ' + item.memberName + ' 发放「' + item.prizeName + '」？')) return;
      try {
        await api.post('/redemptions/' + item.id + '/status', { status: 'done' });
        FM.toast('已发放');
        this.load();
      } catch (e) { FM.toast(e.message, 'danger'); }
    },
    async cancelRedemption(item) {
      if (!window.confirm('取消「' + item.prizeName + '」的兑换？\n'
        + item.costPoints + ' 积分会退还给 ' + item.memberName + '，奖品库存 +1。')) return;
      try {
        await api.post('/redemptions/' + item.id + '/status', { status: 'cancelled' });
        FM.toast('已取消并退还积分');
        this.load();
      } catch (e) { FM.toast(e.message, 'danger'); }
    },
    openNoticeCreate() {
      this.tab = 'notice';
      this.noticeMode = 'create';
      this.noticeForm = { id: null, title: '', content: '' };
    },
    openNoticeEdit(item) {
      this.noticeMode = 'edit';
      this.noticeForm = { id: item.id, title: item.title, content: item.content || '' };
    },
    closeNoticeForm() { if (this.noticeSaving) return; this.noticeForm = null; },
    async saveNotice() {
      const f = this.noticeForm;
      const title = String(f.title || '').trim();
      const content = String(f.content || '').trim();
      if (!title) { FM.toast('请填写公告标题', 'danger'); return; }
      if (title.length > 128) { FM.toast('标题不能超过 128 个字', 'danger'); return; }
      if (content.length > 2000) { FM.toast('内容不能超过 2000 个字', 'danger'); return; }
      this.noticeSaving = true;
      try {
        if (this.noticeMode === 'create') {
          await api.post('/merchant/announcements', { title: title, content: content });
        } else {
          await api.put('/merchant/announcements/' + f.id, { title: title, content: content });
        }
        FM.toast(this.noticeMode === 'create' ? '公告已发布' : '公告已更新');
        this.noticeForm = null;
        this.load();
      } catch (e) {
        FM.toast(e.message, 'danger');
      } finally { this.noticeSaving = false; }
    },
    async removeNotice(item) {
      if (!window.confirm('删除公告「' + item.title + '」？')) return;
      try {
        await api.del('/merchant/announcements/' + item.id + '/delete');
        FM.toast('公告已删除');
        this.load();
      } catch (e) { FM.toast(e.message, 'danger'); }
    },
    openPrizeCreate() {
      this.tab = 'prize';
      this.prizeMode = 'create';
      this.prizeForm = { id: null, name: '', costPoints: '', stock: 0, description: '', imageUrl: '', status: 'on' };
    },
    openPrizeEdit(p) {
      this.prizeMode = 'edit';
      this.prizeForm = {
        id: p.id, name: p.name, costPoints: p.costPoints, stock: p.stock,
        description: p.description || '', imageUrl: p.imageUrl || '', status: p.status,
      };
    },
    closePrizeForm() { if (this.prizeSaving) return; this.prizeForm = null; },
    async savePrize() {
      const f = this.prizeForm;
      const name = String(f.name || '').trim();
      const cost = Number(f.costPoints);
      const stockRaw = String(f.stock === null || f.stock === undefined ? '' : f.stock).trim();
      const stock = stockRaw === '' ? 0 : Number(stockRaw);
      if (!name) { FM.toast('请填写奖品名称', 'danger'); return; }
      if (name.length > 64) { FM.toast('名称不能超过 64 个字', 'danger'); return; }
      if (!Number.isInteger(cost) || cost < 1) { FM.toast('所需积分必须是 1 以上的整数', 'danger'); return; }
      if (!Number.isInteger(stock) || stock < 0) { FM.toast('库存必须是 0 或正整数', 'danger'); return; }
      if (String(f.description || '').length > 255) { FM.toast('说明不能超过 255 个字', 'danger'); return; }
      if (String(f.imageUrl || '').length > 512) { FM.toast('图片地址不能超过 512 个字符', 'danger'); return; }
      const payload = {
        name: name, costPoints: cost, stock: stock,
        description: String(f.description || '').trim(),
        imageUrl: String(f.imageUrl || '').trim(),
        status: f.status === 'off' ? 'off' : 'on',
      };
      this.prizeSaving = true;
      try {
        if (this.prizeMode === 'create') await api.post('/merchant/prizes', payload);
        else await api.put('/merchant/prizes/' + f.id, payload);
        FM.toast(this.prizeMode === 'create' ? '奖品已创建' : '奖品已更新');
        this.prizeForm = null;
        this.load();
      } catch (e) {
        FM.toast(e.message, 'danger');
      } finally { this.prizeSaving = false; }
    },
    async togglePrize(p) {
      const next = p.status === 'on' ? 'off' : 'on';
      try {
        await api.put('/merchant/prizes/' + p.id, { status: next });
        FM.toast(next === 'on' ? '已上架' : '已下架');
        this.load();
      } catch (e) { FM.toast(e.message, 'danger'); }
    },
    async removePrize(p) {
      if (!window.confirm('删除奖品「' + p.name + '」？\n已有的兑换记录不会消失。')) return;
      try {
        await api.del('/merchant/prizes/' + p.id + '/delete');
        FM.toast('奖品已删除');
        this.load();
      } catch (e) { FM.toast(e.message, 'danger'); }
    },
    async logout() {
      if (!window.confirm('确定退出商户工作台？')) return;
      await api.logout();
      Badge.pendingCount = 0;
      FM.toast('已退出登录');
      router.navigate('/auth');
    },
  },
  template: `
  <div>
    <header class="mc-navbar">
      <div class="mc-nav-left"></div>
      <h1 class="mc-navbar-title">门店管理</h1>
      <div class="mc-nav-right">
        <button class="mc-nav-btn mc-nav-btn--ghost" @click="load" aria-label="刷新">
          <mc-icon name="refresh"/>
        </button>
      </div>
    </header>

    <!-- 顶部店长头像栏（同客户端会员中心顶部） -->
    <section class="mc-me-top">
      <div class="mc-avatar">{{ Auth.user ? String(Auth.user.nickname || '店').slice(0, 1) : '店' }}</div>
      <div class="mc-me-user">
        <b>{{ Auth.user ? Auth.user.nickname : '店长' }}</b>
        <span>{{ Auth.user ? Auth.user.phone : '' }}</span>
      </div>
      <span class="mc-role-chip">门店店长</span>
    </section>

    <div class="mc-stack">
      <!-- 门店实景图展示卡（同客户端会员中心门店图卡） -->
      <div class="mc-me-store-card" role="img" aria-label="果子来了门店实景"></div>

      <!-- 快捷服务网格（同客户端「我的服务」深色圆底白图标） -->
      <section class="mc-services-card">
        <h3 class="mc-services-title">门店快捷操作</h3>
        <div class="mc-services-grid">
          <button class="mc-service-item" @click="openNoticeCreate">
            <span class="mc-service-circle"><mc-icon name="bell"/></span>
            <span>发布公告</span>
          </button>
          <button class="mc-service-item" @click="openPrizeCreate">
            <span class="mc-service-circle"><mc-icon name="gift"/></span>
            <span>新增奖品</span>
          </button>
          <button class="mc-service-item" @click="go('/products')">
            <span class="mc-service-circle"><mc-icon name="bag"/></span>
            <span>商品上新</span>
          </button>
          <button class="mc-service-item" @click="logout">
            <span class="mc-service-circle"><mc-icon name="logout"/></span>
            <span>退出登录</span>
          </button>
        </div>
      </section>

      <!-- 三标签切换：公告 / 奖品 / 兑换 -->
      <div class="mc-seg-bar" role="tablist" aria-label="门店内容">
        <button :class="['mc-seg-tab', tab === 'notice' ? 'is-on' : '']" role="tab"
                :aria-selected="tab === 'notice'" @click="tab = 'notice'">公告 {{ notices.length }}</button>
        <button :class="['mc-seg-tab', tab === 'prize' ? 'is-on' : '']" role="tab"
                :aria-selected="tab === 'prize'" @click="tab = 'prize'">奖品 {{ prizes.length }}</button>
        <button :class="['mc-seg-tab', tab === 'exchange' ? 'is-on' : '']" role="tab"
                :aria-selected="tab === 'exchange'" @click="tab = 'exchange'">兑换 {{ redemptions.length }}</button>
      </div>

      <template v-if="loading">
        <div class="fm-skeleton" v-for="n in 3" :key="n"></div>
      </template>
      <template v-else>
        <template v-if="tab === 'notice'">
          <div class="fm-card" style="margin-bottom:0" v-for="item in notices" :key="item.id">
            <b class="mc-notice-title">{{ item.title }}</b>
            <p class="mc-notice-body">{{ item.content }}</p>
            <p class="mc-notice-date">{{ item.createdAt }}</p>
            <div class="mc-card-actions">
              <button class="fm-btn fm-btn-sm" @click="openNoticeEdit(item)">编辑</button>
              <button class="fm-btn fm-btn-sm fm-btn-danger" @click="removeNotice(item)">删除</button>
            </div>
          </div>
          <div class="mc-empty" v-if="!notices.length">
            <mc-icon name="bell"/>
            <h3>还没有发布公告</h3>
            <p>点上方「发布公告」，顾客会在客户端首页看到</p>
          </div>
        </template>

        <template v-else-if="tab === 'prize'">
          <div class="fm-list" v-if="prizes.length">
            <div class="fm-row mc-prize-row" v-for="prize in prizes" :key="prize.id">
              <img v-if="prize.imageUrl" class="fm-thumb" :src="prize.imageUrl" :alt="prize.name"
                   loading="lazy" @error="prize.imageUrl = ''">
              <div v-else class="fm-thumb mc-thumb--empty">礼</div>
              <div class="fm-row-main">
                <p class="fm-row-title">{{ prize.name }}</p>
                <p class="fm-row-desc">{{ prize.costPoints }} 积分 · 剩余 {{ prize.stock }}</p>
              </div>
              <span class="fm-badge" :class="prize.status === 'on' ? 'is-ok' : 'is-muted'">
                {{ prize.status === 'on' ? '可兑换' : '已下架' }}
              </span>
              <div class="mc-row-actions">
                <button class="fm-btn fm-btn-sm" @click="openPrizeEdit(prize)">编辑</button>
                <button class="fm-btn fm-btn-sm fm-btn-ghost" @click="togglePrize(prize)">{{ prize.status === 'on' ? '下架' : '上架' }}</button>
                <button class="fm-btn fm-btn-sm fm-btn-danger" @click="removePrize(prize)">删除</button>
              </div>
            </div>
          </div>
          <div class="mc-empty" v-else>
            <mc-icon name="gift"/>
            <h3>还没有积分奖品</h3>
            <p>点上方「新增奖品」，顾客即可在积分商城兑换</p>
          </div>
        </template>

        <template v-else>
          <div class="fm-card" style="margin-bottom:0" v-for="item in redemptions" :key="item.id">
            <div class="mc-exchange-head">
              <b>{{ item.prizeName }}</b>
              <span class="fm-badge" :class="item.status === 'done' ? 'is-ok' : (item.status === 'cancelled' ? 'is-muted' : 'is-warn')">
                {{ item.statusText }}
              </span>
            </div>
            <p class="fm-muted" style="margin:2px 0">{{ item.memberName }} · {{ item.memberPhone }} · {{ item.costPoints }} 积分</p>
            <p class="fm-muted" style="margin:2px 0">{{ item.createdAt }}</p>
            <div class="mc-card-actions" v-if="item.status === 'pending'">
              <button class="fm-btn fm-btn-sm fm-btn-primary" @click="issue(item)">确认发放</button>
              <button class="fm-btn fm-btn-sm fm-btn-danger" @click="cancelRedemption(item)">取消并退积分</button>
            </div>
          </div>
          <div class="mc-empty" v-if="!redemptions.length">
            <mc-icon name="gift"/>
            <h3>还没有兑换记录</h3>
            <p>顾客用积分兑换奖品后，会出现在这里等待发放</p>
          </div>
        </template>
      </template>
    </div>

    <!-- 公告编辑弹层 -->
    <div class="fm-mask" v-if="noticeForm" @click="closeNoticeForm"></div>
    <div class="fm-sheet" v-if="noticeForm">
      <div class="mc-sheet-handle"></div>
      <h3 class="fm-sheet-title">{{ noticeMode === 'create' ? '发布公告' : '编辑公告' }}</h3>
      <div class="fm-field">
        <label class="fm-label">标题 <em class="mc-req">*</em></label>
        <input class="fm-input" v-model.trim="noticeForm.title" maxlength="128" placeholder="例：本周新到阳山水蜜桃">
        <p class="mc-hint">{{ (noticeForm.title || '').length }}/128</p>
      </div>
      <div class="fm-field">
        <label class="fm-label">内容</label>
        <textarea class="fm-textarea" v-model.trim="noticeForm.content" maxlength="2000" placeholder="活动时间、优惠内容、到货情况…"></textarea>
        <p class="mc-hint">{{ (noticeForm.content || '').length }}/2000</p>
      </div>
      <div class="fm-sheet-foot mc-sheet-foot">
        <button class="fm-btn" :disabled="noticeSaving" @click="closeNoticeForm">取消</button>
        <button class="fm-btn fm-btn-primary" :disabled="noticeSaving" @click="saveNotice">
          {{ noticeSaving ? '保存中…' : (noticeMode === 'create' ? '发布' : '保存修改') }}
        </button>
      </div>
    </div>

    <!-- 奖品编辑弹层 -->
    <div class="fm-mask" v-if="prizeForm" @click="closePrizeForm"></div>
    <div class="fm-sheet" v-if="prizeForm">
      <div class="mc-sheet-handle"></div>
      <h3 class="fm-sheet-title">{{ prizeMode === 'create' ? '新增奖品' : '编辑奖品' }}</h3>
      <div class="fm-field">
        <label class="fm-label">奖品名称 <em class="mc-req">*</em></label>
        <input class="fm-input" v-model.trim="prizeForm.name" maxlength="64" placeholder="例：一箱红富士苹果">
      </div>
      <div class="mc-form-row">
        <div class="fm-field">
          <label class="fm-label">所需积分 <em class="mc-req">*</em></label>
          <input class="fm-input" type="number" min="1" step="1" v-model="prizeForm.costPoints" placeholder="500">
        </div>
        <div class="fm-field">
          <label class="fm-label">库存</label>
          <input class="fm-input" type="number" min="0" step="1" v-model="prizeForm.stock">
        </div>
      </div>
      <div class="fm-field">
        <label class="fm-label">图片地址</label>
        <input class="fm-input" v-model.trim="prizeForm.imageUrl" maxlength="512" placeholder="选填，粘贴图片链接">
      </div>
      <div class="fm-field">
        <label class="fm-label">兑换状态</label>
        <select class="fm-select" v-model="prizeForm.status">
          <option value="on">可兑换（会员端可见）</option>
          <option value="off">暂不开放</option>
        </select>
      </div>
      <div class="fm-field">
        <label class="fm-label">说明</label>
        <textarea class="fm-textarea" v-model.trim="prizeForm.description" maxlength="255" placeholder="选填"></textarea>
      </div>
      <div class="fm-sheet-foot mc-sheet-foot">
        <button class="fm-btn" :disabled="prizeSaving" @click="closePrizeForm">取消</button>
        <button class="fm-btn fm-btn-primary" :disabled="prizeSaving" @click="savePrize">
          {{ prizeSaving ? '保存中…' : (prizeMode === 'create' ? '创建' : '保存修改') }}
        </button>
      </div>
    </div>
  </div>`,
};

/* ============================================================ 6. 登录页（带门店头图呼应品牌） */
/* 登录：密码 / 验证码 双模式 + 申请入驻入口
   注意：验证码相关接口（/auth/sms/send、/auth/login/sms）由后端在
   backend/sms-code-login 分支提供，主线合入前调用会报接口不存在，
   这里只负责把错误如实抛给用户，不做任何假成功。 */
const McAuth = {
  data() {
    return {
      mode: 'password',                                  // password | sms
      form: { phone: '', password: '', code: '' },
      submitting: false,
      showPassword: false,
      sending: false,                                    // 正在请求验证码
      cooldown: 0,                                       // 重发倒计时（秒）
      timer: null,
      applying: false,                                   // 申请入驻说明展开
    };
  },
  computed: {
    phoneOk() { return /^1\d{10}$/.test(this.form.phone); },
    codeOk() { return /^\d{6}$/.test(this.form.code); },
    canSubmit() {
      if (this.submitting || !this.phoneOk) return false;
      return this.mode === 'password' ? this.form.password.length >= 6 : this.codeOk;
    },
    codeBtnText() {
      if (this.sending) return '发送中…';
      if (this.cooldown > 0) return this.cooldown + ' 秒后重发';
      return '获取验证码';
    },
  },
  beforeUnmount() { this.stopTimer(); },
  methods: {
    fill() { this.form.phone = '13800000000'; this.form.password = 'admin123'; },
    switchMode(next) {
      if (this.mode === next) return;
      this.mode = next;
      this.applying = false;
    },
    stopTimer() {
      if (this.timer) { clearInterval(this.timer); this.timer = null; }
    },
    /** 验证码接口来自后端 backend/sms-code-login 分支；未合入前请求会落到兜底路由并因 CSRF 返回 403，
        直接弹「请求失败（403）」没人看得懂，这里翻译成人话。 */
    smsFail(e) {
      const status = e && e.status;
      if (status === 403 || status === 404) return '验证码服务尚未开放，请先用密码登录';
      return (e && e.message) || '验证码服务暂时不可用';
    },
    startCooldown(sec) {
      this.stopTimer();
      this.cooldown = Math.max(1, Math.round(sec || 60));
      this.timer = setInterval(() => {
        this.cooldown -= 1;
        if (this.cooldown <= 0) this.stopTimer();
      }, 1000);
    },
    async sendCode() {
      if (this.sending || this.cooldown > 0) return;
      if (!this.phoneOk) { FM.toast('请输入正确的 11 位手机号', 'danger'); return; }
      this.sending = true;
      try {
        const res = await api.post('/auth/sms/send', { phone: this.form.phone });
        this.startCooldown(res.retryAfter || 60);
        const input = this.$refs.codeInput;
        if (input) input.focus();
        if (res.debugCode) {
          // 仅后端 DEBUG + mock 短信通道时才会返回
          this.form.code = res.debugCode;
          FM.toast('验证码已发送（本地测试码 ' + res.debugCode + '）');
        } else {
          const mins = Math.max(1, Math.round((Number(res.ttl) || 300) / 60));
          FM.toast('验证码已发送，' + mins + ' 分钟内有效');
        }
      } catch (e) {
        FM.toast(this.smsFail(e), 'danger');
      } finally {
        this.sending = false;
      }
    },
    async submit() {
      if (this.submitting) return;
      if (!this.phoneOk) { FM.toast('请输入正确的 11 位手机号', 'danger'); return; }
      if (this.mode === 'password' && this.form.password.length < 6) {
        FM.toast('密码至少 6 位', 'danger');
        return;
      }
      if (this.mode === 'sms' && !this.codeOk) { FM.toast('请输入 6 位短信验证码', 'danger'); return; }
      this.submitting = true;
      try {
        let user;
        if (this.mode === 'password') {
          user = await api.login(this.form.phone, this.form.password);
        } else {
          const data = await api.post('/auth/login/sms', {
            phone: this.form.phone, code: this.form.code,
          });
          api.saveToken(data.token);
          Auth.user = data.user;
          user = data.user;
        }
        if (!user.isMerchant) {
          await api.logout();
          FM.toast('该账号不是商户，请使用平台开通的商户账号', 'danger');
          return;
        }
        FM.toast('欢迎回来，' + user.nickname);
        this.stopTimer();
        refreshPendingBadge();
        router.navigate('/');
      } catch (e) {
        FM.toast(this.mode === 'sms' ? this.smsFail(e) : e.message, 'danger');
      } finally {
        this.submitting = false;
      }
    },
  },
  template: `
  <div>
    <div class="mc-auth-hero" role="img" aria-label="果子来了门店实景"></div>
    <main class="mc-auth">
      <div class="mc-auth-card">
        <span class="mc-auth-eyebrow">果子来了 · 商户端</span>
        <h1>商户工作台</h1>
        <p class="mc-auth-sub">管理门店鲜果上下架、预约订单流转、会员储值与门店公告。</p>

        <div class="mc-auth-tabs" role="tablist" aria-label="登录方式">
          <button type="button" role="tab" id="mc-tab-password"
                  :aria-selected="mode === 'password' ? 'true' : 'false'"
                  :class="['mc-auth-tab', mode === 'password' ? 'is-on' : '']"
                  @click="switchMode('password')">密码登录</button>
          <button type="button" role="tab" id="mc-tab-sms"
                  :aria-selected="mode === 'sms' ? 'true' : 'false'"
                  :class="['mc-auth-tab', mode === 'sms' ? 'is-on' : '']"
                  @click="switchMode('sms')">验证码登录</button>
        </div>

        <form @submit.prevent="submit" novalidate>
          <div class="fm-field">
            <label class="fm-label" for="mc-phone">商户手机号</label>
            <input id="mc-phone" class="fm-input" type="tel" inputmode="numeric" maxlength="11"
                   autocomplete="tel" v-model.trim="form.phone" placeholder="请输入 11 位商户账号">
          </div>

          <div class="fm-field" v-if="mode === 'password'">
            <label class="fm-label" for="mc-pwd">密码</label>
            <div class="mc-password">
              <input id="mc-pwd" class="fm-input" :type="showPassword ? 'text' : 'password'"
                     autocomplete="current-password" v-model="form.password" placeholder="请输入密码">
              <button type="button" @click="showPassword = !showPassword">{{ showPassword ? '隐藏' : '显示' }}</button>
            </div>
          </div>

          <div class="fm-field" v-else>
            <label class="fm-label" for="mc-code">短信验证码</label>
            <div class="mc-auth-code">
              <input id="mc-code" ref="codeInput" class="fm-input" type="text" inputmode="numeric" maxlength="6"
                     autocomplete="one-time-code" v-model.trim="form.code" placeholder="6 位数字">
              <button type="button" class="mc-auth-code-btn"
                      :disabled="sending || cooldown > 0" @click="sendCode">{{ codeBtnText }}</button>
            </div>
            <p class="mc-auth-hint">验证码只用于已开通的商户账号；平台未开通的手机号无法进入工作台。</p>
          </div>

          <button class="fm-btn fm-btn-primary fm-btn-block fm-btn-lg"
                  :disabled="!canSubmit" type="submit">
            {{ submitting ? '登录中…' : (mode === 'password' ? '立即登录' : '验证码登录') }}
          </button>
        </form>

        <div class="mc-auth-apply" :class="{ 'is-open': applying }">
          <button type="button" class="mc-auth-apply-toggle"
                  :aria-expanded="applying ? 'true' : 'false'" @click="applying = !applying">
            <span>没有商户账号？申请入驻</span>
            <span class="mc-auth-chevron" aria-hidden="true">›</span>
          </button>
          <div class="mc-auth-apply-body" v-if="applying">
            <p>商户账号由平台审核后开通，暂不支持自助注册。需要准备：</p>
            <ul>
              <li>门店名称与所在区域</li>
              <li>营业执照或经营场所凭证</li>
              <li>联系人手机号（开通后作为登录账号）</li>
            </ul>
            <p class="mc-auth-apply-note">审核通过后即可用该手机号在此页登录。</p>
            <button type="button" class="fm-btn fm-btn-block fm-btn-sm" @click="applying = false">我知道了</button>
          </div>
        </div>
      </div>

      <details class="mc-demo">
        <summary>演示商户账号</summary>
        <p>13800000000 / admin123</p>
        <button class="fm-btn fm-btn-sm" @click="fill">填入演示账号</button>
      </details>
    </main>
  </div>`,
};

/* ============================================================ 根组件 */
const App = {
  data() { return { Auth, R, Badge, resolved: { route: ROUTES[0], params: {} }, tabs: TABS }; },
  computed: {
    view() {
      if (!Auth.user || !Auth.user.isMerchant) return 'mc-auth';
      return this.resolved.route.view;
    },
    showTab() { return !!Auth.user && Auth.user.isMerchant && R.path !== '/auth'; },
    activeTab() { return R.path; },
  },
  created() {
    router.onStart((r) => {
      this.resolved = resolve(r.path);
      window.scrollTo(0, 0);
      refreshPendingBadge();
    });
    refreshPendingBadge();
  },
  methods: {
    go(path) { router.navigate(path); },
  },
  template: `
  <div class="fm-app mc-app">
    <div class="fm-body">
      <component :is="view" :key="R.path"></component>
    </div>
    <nav class="fm-tabbar mc-tabbar" v-if="showTab" aria-label="商户主导航">
      <button v-for="tab in tabs" :key="tab.path"
              :class="['fm-tab', activeTab === tab.path ? 'active' : '']"
              :aria-current="activeTab === tab.path ? 'page' : undefined"
              @click="go(tab.path)">
        <span class="mc-tab-icon">
          <mc-icon :name="tab.icon"/>
          <span class="mc-tab-badge" v-if="tab.path === '/orders' && Badge.pendingCount > 0">{{ Badge.pendingCount > 99 ? '99+' : Badge.pendingCount }}</span>
        </span>
        <span>{{ tab.label }}</span>
      </button>
    </nav>
  </div>`,
};

(async function main() {
  await api.loadMe();
  const app = Vue.createApp(App);
  app.component('mc-icon', McIcon);
  app.component('mc-overview', McOverview);
  app.component('mc-orders', McOrders);
  app.component('mc-products', McProducts);
  app.component('mc-members', McMembers);
  app.component('mc-more', McMore);
  app.component('mc-auth', McAuth);
  app.mount('#app');
})();
