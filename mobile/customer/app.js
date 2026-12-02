/* ============================================================================
 * 果子来了 · 客户端（会员端）入口脚本
 * 归属目录：mobile/customer/**  （不修改冻结共享层 mobile/shared/** 及后端）
 * ==========================================================================*/
const api = FM.createClient({ tokenKey: 'fm_customer_token' });

const CustomerAPI = {
  products(filters = {}) {
    const query = new URLSearchParams();
    if (filters.keyword) query.set('keyword', filters.keyword);
    if (filters.category && filters.category !== '全部') query.set('category', filters.category);
    const encoded = query.toString();
    return customerRequest('get', '/products' + (encoded ? '?' + encoded : ''));
  },
  product: id => customerRequest('get', '/products/' + encodeURIComponent(id)),
  announcements: () => customerRequest('get', '/announcements'),
  orders: (status = 'all') => customerRequest('get', '/orders?status=' + encodeURIComponent(status)),
  order: id => customerRequest('get', '/orders/' + encodeURIComponent(id)),
  reserve: payload => customerRequest('post', '/orders', payload),
  cancel: id => customerRequest('post', '/orders/' + encodeURIComponent(id) + '/cancel'),
  prizes: () => customerRequest('get', '/prizes'),
  redemptions: () => customerRequest('get', '/redemptions'),
  redeem: prizeId => customerRequest('post', '/redemptions', { prizeId }),
  me: () => customerRequest('get', '/auth/me'),
  profile: nickname => customerRequest('post', '/auth/profile', { nickname }),
  login: (phone, password) => api.login(phone, password),
  register: (phone, password, nickname) => api.register(phone, password, nickname),
  logout: () => api.logout(),
};

const Auth = api.state;
const router = FM.createRouter('/');
const R = router.state;
const Alerts = Vue.reactive({ ids: [], statuses: {}, userKey: '', pendingCount: 0, confirmedCount: 0 });

const STORE_INFO = {
  name: '果子来了 · 鲜果专卖店',
  address: '学府路 88 号鲜果生活馆 1 层（近地铁口）',
  hours: '每日 08:30 – 21:30（09:00 鲜果补货）',
  phone: '138-0000-0000',
  tip: '线上预约锁定库存，到店报手机号即可快速自提。',
};

const ROUTES = [
  { name: 'home', re: /^\/$/, view: 'ct-home' },
  { name: 'order', re: /^\/order$/, view: 'ct-menu' },
  { name: 'product', re: /^\/product\/(\d+)$/, view: 'ct-detail', keys: ['id'] },
  { name: 'order-detail', re: /^\/orders\/(\d+)$/, view: 'ct-order-detail', keys: ['id'], auth: true },
  { name: 'orders', re: /^\/orders$/, view: 'ct-orders', auth: true },
  { name: 'ledger', re: /^\/points\/logs$/, view: 'ct-ledger', auth: true },
  { name: 'points', re: /^\/points$/, view: 'ct-points' },
  { name: 'me', re: /^\/me$/, view: 'ct-me' },
  { name: 'auth', re: /^\/auth$/, view: 'ct-auth' },
];

const TABS = [
  { path: '/', label: '首页', icon: 'home' },
  { path: '/order', label: '点单', icon: 'grid' },
  { path: '/me', label: '会员中心', icon: 'user' },
];

function resolve(path) {
  for (const route of ROUTES) {
    const m = path.match(route.re);
    if (m) return { route, params: Object.fromEntries((route.keys || []).map((key, i) => [key, m[i + 1]])) };
  }
  return { route: ROUTES[0], params: {} };
}

function loginFor(path) {
  const encoded = encodeURIComponent(path);
  router.navigate('/auth?from=' + (path.includes('?') ? encodeURIComponent(encoded) : encoded));
}

async function customerRequest(method, path, payload) {
  const token = Auth.token;
  try {
    return await api[method](path, payload);
  } catch (error) {
    const is401 = (error && error.status === 401) || (token && !Auth.token && !Auth.user);
    if (is401 && R.path !== '/auth') {
      const query = new URLSearchParams(R.query).toString();
      loginFor(R.path + (query ? '?' + query : ''));
    }
    throw error;
  }
}

function localDateTime(d = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
function defaultPickup() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(10, 0, 0, 0);
  return localDateTime(d);
}

function syncAlertUser() {
  const key = Auth.user ? String(Auth.user.id || Auth.user.phone) : '';
  if (Alerts.userKey !== key) {
    Alerts.ids = [];
    Alerts.statuses = {};
    Alerts.pendingCount = 0;
    Alerts.confirmedCount = 0;
    Alerts.userKey = key;
  }
  return key;
}

function recordOrders(orders) {
  if (!syncAlertUser()) return;
  const confirmed = orders.filter(o => o.status === 'confirmed').map(o => o.id);
  Alerts.pendingCount = orders.filter(o => o.status === 'pending').length;
  Alerts.confirmedCount = confirmed.length;
  Alerts.ids = Alerts.ids.filter(id => confirmed.includes(id));
  orders.forEach(o => {
    if (o.status === 'confirmed' && Alerts.statuses[o.id] !== 'confirmed' && !Alerts.ids.includes(o.id)) {
      Alerts.ids.push(o.id);
    }
    Alerts.statuses[o.id] = o.status;
  });
}

function readOrder(id, status) {
  if (!syncAlertUser()) return;
  if (status) Alerts.statuses[id] = status;
  Alerts.ids = Alerts.ids.filter(value => String(value) !== String(id));
}

let accountRequest = 0;
async function loadAccount() {
  const token = Auth.token;
  const request = ++accountRequest;
  if (!token) return null;
  const data = await CustomerAPI.me();
  if (Auth.token !== token || request !== accountRequest) return null;
  Auth.user = data.user;
  return data;
}
async function refreshAccount() {
  try { await loadAccount(); } catch (_) { /* 交易已完成，账户暂时离线不阻断流程 */ }
}

const statusClass = s => ({ pending: 'is-warn', confirmed: 'is-info', completed: 'is-ok', cancelled: 'is-muted' }[s] || 'is-muted');
const statusMessage = s => ({
  pending: '预约已送达，门店正在备货确认',
  confirmed: '门店已备好鲜果，请按预约时间到店取货',
  completed: '感谢光顾，积分已发放到账户',
  cancelled: '预约已取消，期待下次再见',
}[s] || '查看预约信息');

const common = { navigate: router.navigate, fmtMoney: FM.fmtMoney, statusClass, statusMessage };

/* ------------------------------------------------------------ 通用内联图标 */
const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M9.5 20v-6h5v6"/>',
  grid: '<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><circle cx="8" cy="16" r="3"/><circle cx="16" cy="16" r="3"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/>',
  bag: '<path d="M6 8h12l-1 12H7L6 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  pin: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 1 1 13 0c0 5.4-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.3"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/>',
  bell: '<path d="M6 9a6 6 0 1 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9Z"/><path d="M10 19a2 2 0 0 0 4 0"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v8h14v-8"/><path d="M12 8v12"/><path d="M12 8H8.5a2.2 2.2 0 1 1 0-4.4C11 3.6 12 8 12 8Z"/><path d="M12 8h3.5a2.2 2.2 0 1 0 0-4.4C13 3.6 12 8 12 8Z"/>',
  leaf: '<path d="M5 20C5 11 11 5 20 4c-1 9-7 15-15 16Z"/><path d="M5 20c3-4 6-7 11-10"/>',
  'arrow-left': '<path d="M15 6 9 12l6 6"/>',
  'chevron-right': '<path d="m9 6 6 6-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  cart: '<circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/><path d="M3 5h2l2.2 10h10.5l2-7H6.5"/>',
  wallet: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M15 12.5h6"/>',
  box: '<path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>',
  truck: '<path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7z"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17.5" cy="17.5" r="1.8"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z"/><path d="M9 8h6M9 12h6M9 16h4"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3h.1a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1Z"/>',
  store: '<path d="M4 9 5.5 4h13L20 9"/><path d="M4 9a2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 6 0"/><path d="M5 11v9h14v-9"/>',
  diamond: '<path d="M6 4h12l3 5-9 11L3 9l3-5Z"/>',
  ticket: '<path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4V8Z"/><path d="M12 6v12"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  refresh: '<path d="M20 11a8 8 0 1 0 2 5.3"/><path d="M20 4v7h-7"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>',
};

const CtIcon = {
  props: { name: String },
  computed: { body() { return ICONS[this.name] || ICONS.leaf; } },
  template: `<span class="ct-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" v-html="body"></svg></span>`,
};

const CtHeader = {
  props: { title: String, back: String, homeBtn: Boolean },
  methods: common,
  template: `
  <header class="ct-navbar">
    <div>
      <button v-if="back" class="ct-nav-btn ct-nav-btn--ghost" @click="navigate(back)" aria-label="返回"><ct-icon name="arrow-left"/></button>
      <button v-else-if="homeBtn" class="ct-nav-btn" @click="navigate('/')" aria-label="回首页"><ct-icon name="home"/></button>
    </div>
    <h1 class="ct-navbar-title">{{ title }}</h1>
    <div class="ct-nav-right"><slot/></div>
  </header>`,
};

const CtImage = {
  props: { src: String, alt: String, eager: Boolean },
  data() { return { failed: false }; },
  watch: { src() { this.failed = false; } },
  template: `
  <div class="ct-image">
    <img v-if="src && !failed" :src="src" :alt="alt || ''" :loading="eager ? 'eager' : 'lazy'" @error="failed = true">
    <div v-else class="ct-image-fallback" role="img" :aria-label="(alt || '') + '，暂无图片'">
      <ct-icon name="leaf"/><span>果子来了</span>
    </div>
  </div>`,
};

const CtConfirm = {
  props: { title: String, busy: Boolean },
  emits: ['close', 'confirm'],
  template: `
  <div>
    <div class="fm-mask" @click="!busy && $emit('close')"></div>
    <section class="fm-sheet" role="dialog" aria-modal="true">
      <div class="ct-sheet-handle"></div>
      <h2 class="fm-sheet-title">{{ title }}</h2>
      <slot/>
      <div class="fm-sheet-foot">
        <button class="fm-btn" :disabled="busy" @click="$emit('close')">再想想</button>
        <button class="fm-btn fm-btn-primary" :disabled="busy" @click="$emit('confirm')">{{ busy ? '处理中…' : '确认' }}</button>
      </div>
    </section>
  </div>`,
};

const CtStoreSheet = {
  props: { open: Boolean },
  emits: ['close'],
  data() { return { STORE_INFO }; },
  methods: {
    async copyAddr() {
      try {
        await navigator.clipboard.writeText(STORE_INFO.address);
        FM.toast('门店地址已复制');
      } catch (_) {
        FM.toast('请长按地址复制');
      }
    },
  },
  template: `
  <div v-if="open">
    <div class="fm-mask" @click="$emit('close')"></div>
    <section class="fm-sheet" role="dialog" aria-modal="true">
      <div class="ct-sheet-handle"></div>
      <h2 class="fm-sheet-title">门店信息</h2>
      <div class="fm-kv"><span>门店名称</span><b>{{ STORE_INFO.name }}</b></div>
      <div class="fm-kv"><span>门店地址</span><b>{{ STORE_INFO.address }}</b></div>
      <div class="fm-kv"><span>营业时间</span><b>{{ STORE_INFO.hours }}</b></div>
      <div class="fm-kv"><span>门店电话</span><b>{{ STORE_INFO.phone }}</b></div>
      <p class="fm-hint" style="margin-top:10px">{{ STORE_INFO.tip }}</p>
      <div class="fm-sheet-foot">
        <button class="fm-btn" @click="copyAddr">复制地址</button>
        <button class="fm-btn fm-btn-primary" @click="$emit('close')">知道了</button>
      </div>
    </section>
  </div>`,
};

/* ============================================================ 首页 (图 1) */
const CtHome = {
  data() {
    return {
      Auth,
      products: [],
      categories: [],
      notices: [],
      keyword: '',
      category: '全部',
      loading: true,
      error: '',
      visibleCount: 12,
      requestId: 0,
      noticeOpen: false,
      storeOpen: false,
    };
  },
  computed: {
    visibleProducts() { return this.products.slice(0, this.visibleCount); },
    hasMore() { return this.visibleCount < this.products.length; },
    featuredCategories() {
      const list = [];
      const seen = new Set();
      for (const p of this.products) {
        if (!p.category || seen.has(p.category)) continue;
        seen.add(p.category);
        list.push({ name: p.category, imageUrl: p.imageUrl || '' });
        if (list.length >= 4) break;
      }
      if (!list.length) {
        return [
          { name: '时令鲜果', imageUrl: '' },
          { name: '柑橘类', imageUrl: '' },
          { name: '进口水果', imageUrl: '' },
          { name: '热带水果', imageUrl: '' },
        ];
      }
      return list;
    },
  },
  created() { this.load(); },
  beforeUnmount() { this.requestId++; },
  methods: {
    ...common,
    async load() {
      const requestId = ++this.requestId;
      this.loading = true;
      this.error = '';
      try {
        const goods = await CustomerAPI.products({ keyword: this.keyword, category: this.category });
        if (requestId !== this.requestId) return;
        this.products = goods.products || [];
        this.visibleCount = 12;
        this.categories = [...new Set(['全部', ...(goods.categories || [])])];
      } catch (e) {
        if (requestId === this.requestId) this.error = e.message;
      } finally {
        if (requestId === this.requestId) this.loading = false;
      }
      try {
        const data = await CustomerAPI.announcements();
        if (requestId === this.requestId) this.notices = (data.announcements || []).slice(0, 3);
      } catch (_) { /* 公告失败不阻断首页 */ }
    },
    loadMore() { if (!this.loading && !this.error && this.hasMore) this.visibleCount += 12; },
    goCategory(cat) {
      router.navigate('/order?category=' + encodeURIComponent(cat));
    },
  },
  template: `
  <div class="ct-home">
    <ct-header title="首页" :home-btn="true"/>

    <div class="ct-store-hero" role="img" aria-label="果子来了门店实景，有你好果子吃"></div>

    <div class="ct-home-stack">
      <!-- 双入口悬浮卡：到店自提 | 门店地址 -->
      <section class="ct-action-card">
        <button class="ct-action-item" @click="navigate('/order')">
          <span class="ct-action-icon"><ct-icon name="bag"/></span>
          <span class="ct-action-title"><span>到店自提</span><ct-icon name="chevron-right" class="ct-action-chevron"/></span>
          <span class="ct-action-sub">在线预约 · 到店取货</span>
        </button>
        <div class="ct-action-divider"></div>
        <button class="ct-action-item" @click="storeOpen = true">
          <span class="ct-action-icon"><ct-icon name="pin"/></span>
          <span class="ct-action-title"><span>门店地址</span><ct-icon name="chevron-right" class="ct-action-chevron"/></span>
          <span class="ct-action-sub">查看位置 · 营业时间</span>
        </button>
      </section>

      <!-- 四格展示卡（纯展示，高清配图 + 矢量文字） -->
      <section class="ct-cat-showcase" aria-label="水果、果切、团购、礼盒">
        <div class="ct-cat-tile">
          <div class="ct-cat-pic ct-cat-pic--fruit"></div>
          <span class="ct-cat-label">水果</span>
          <span class="ct-cat-bar"></span>
        </div>
        <div class="ct-cat-tile">
          <div class="ct-cat-pic ct-cat-pic--cut"></div>
          <span class="ct-cat-label">果切</span>
          <span class="ct-cat-bar"></span>
        </div>
        <div class="ct-cat-tile">
          <div class="ct-cat-pic ct-cat-pic--group"></div>
          <span class="ct-cat-label">团购</span>
          <span class="ct-cat-bar"></span>
        </div>
        <div class="ct-cat-tile">
          <div class="ct-cat-pic ct-cat-pic--gift"></div>
          <span class="ct-cat-label">礼盒</span>
          <span class="ct-cat-bar"></span>
        </div>
      </section>

      <!-- 深绿横幅：积分好礼 / 鲜果礼盒 -->
      <button class="ct-promo-banner" @click="navigate('/points')">
        <div class="ct-promo-copy">
          <h2>积分好礼</h2>
          <p>消费 1 元积 1 分 · 鲜果好礼免费兑</p>
          <span class="ct-promo-pill">前往兑换 <ct-icon name="chevron-right" style="width:13px;height:13px"/></span>
        </div>
        <div class="ct-promo-photo" aria-hidden="true"></div>
      </button>

      <!-- VIP 会员中心条 -->
      <button class="ct-vip-card" @click="navigate('/me')">
        <div class="ct-vip-badge"><ct-icon name="diamond" style="width:16px;height:16px"/>VIP</div>
        <div class="ct-vip-main">
          <b>会员中心</b>
          <span v-if="Auth.user">{{ Auth.user.nickname }} · 余额 {{ fmtMoney(Auth.user.balanceCents) }} · {{ Auth.user.points }} 积分</span>
          <span v-else>登录成为会员 · 享余额支付与积分好礼</span>
        </div>
        <span class="ct-vip-go"><ct-icon name="chevron-right" style="width:16px;height:16px"/></span>
      </button>

      <!-- 门店公告（后端最新 3 条） -->
      <section v-if="notices.length" class="ct-notice-card">
        <button class="ct-notice-toggle" @click="noticeOpen = !noticeOpen" :aria-expanded="noticeOpen">
          <span class="ct-notice-tag"><ct-icon name="bell" style="width:13px;height:13px"/>门店公告</span>
          <span class="ct-notice-title">{{ notices[0].title }}</span>
          <ct-icon name="chevron-right" style="width:16px;height:16px;color:#8c9690"/>
        </button>
        <div v-if="noticeOpen" class="ct-notice-body">
          <article class="ct-notice-item" v-for="n in notices" :key="n.id">
            <h4>{{ n.title }}</h4>
            <p>{{ n.content }}</p>
          </article>
        </div>
      </section>

      <!-- 给顾客的一封信 -->
      <section class="ct-letter-card">
        <div class="ct-letter-head">
          <span class="ct-letter-envelope"><ct-icon name="mail" style="width:18px;height:18px"/></span>
          <h3>给顾客的一封信</h3>
        </div>
        <div class="ct-letter-wave"></div>
        <div class="ct-letter-body">
          <p>亲爱的朋友：</p>
          <p style="text-indent:2em">感谢你选择「果子来了」！</p>
          <p style="text-indent:2em">我们一直相信，好的水果能带来简单而真实的幸福。我们用心挑选每一份果实，追求新鲜、安心与美味，希望把当季最好的水果，送到你的手上，也送进你的生活里。</p>
          <p style="text-indent:2em">门店每日 09:00 新鲜补货，线上预约即可锁定库存、到店直接自提；订单完成后还可累计积分兑换好礼。</p>
          <p style="text-indent:2em;font-weight:600;color:#184e31">有你在，才有更好的果子吃！</p>
        </div>
        <div class="ct-letter-sign">—— 果子来了 ♥</div>
      </section>
    </div>

    <ct-store-sheet :open="storeOpen" @close="storeOpen = false"/>
  </div>`,
};

/* ============================================================ 点单页 (图 2) */
const CtMenu = {
  data() {
    return {
      allProducts: [],
      products: [],
      categories: [],
      activeCategory: R.query.category || '全部',
      keyword: R.query.keyword || '',
      sortBy: 'default',
      priceAsc: true,
      loading: true,
      error: '',
      requestId: 0,
    };
  },
  computed: {
    hotProducts() {
      const source = this.allProducts.length ? this.allProducts : this.products;
      return [...source]
        .sort((a, b) => (b.sales || 0) - (a.sales || 0))
        .slice(0, 5);
    },
    sidebarCategories() {
      return ['全部', ...this.categories.filter(c => c && c !== '全部')];
    },
    sortedProducts() {
      const list = [...this.products];
      if (this.sortBy === 'sales') {
        list.sort((a, b) => (b.sales || 0) - (a.sales || 0));
      } else if (this.sortBy === 'new') {
        list.sort((a, b) => (b.id || 0) - (a.id || 0));
      } else if (this.sortBy === 'price') {
        list.sort((a, b) => this.priceAsc ? (a.priceCents - b.priceCents) : (b.priceCents - a.priceCents));
      }
      return list;
    },
  },
  created() { this.initLoad(); },
  beforeUnmount() { this.requestId++; },
  methods: {
    ...common,
    async initLoad() {
      const requestId = ++this.requestId;
      this.loading = true;
      this.error = '';
      try {
        const all = await CustomerAPI.products({});
        if (requestId !== this.requestId) return;
        this.allProducts = all.products || [];
        this.categories = all.categories || [];
        if (this.activeCategory !== '全部' || this.keyword) {
          await this.loadFiltered();
        } else {
          this.products = this.allProducts;
        }
      } catch (e) {
        if (requestId === this.requestId) this.error = e.message;
      } finally {
        if (requestId === this.requestId) this.loading = false;
      }
    },
    async loadFiltered() {
      const requestId = ++this.requestId;
      this.loading = true;
      this.error = '';
      try {
        const data = await CustomerAPI.products({
          keyword: this.keyword,
          category: this.activeCategory,
        });
        if (requestId !== this.requestId) return;
        this.products = data.products || [];
        if (!this.categories.length && data.categories) this.categories = data.categories;
      } catch (e) {
        if (requestId === this.requestId) this.error = e.message;
      } finally {
        if (requestId === this.requestId) this.loading = false;
      }
    },
    pickCategory(cat) {
      this.activeCategory = cat;
      this.loadFiltered();
    },
    clearSearch() {
      this.keyword = '';
      this.loadFiltered();
    },
    setSort(mode) {
      if (mode === 'price' && this.sortBy === 'price') {
        this.priceAsc = !this.priceAsc;
      } else {
        this.sortBy = mode;
      }
    },
  },
  template: `
  <div class="ct-menu">
    <ct-header title="果子来了" :home-btn="true"/>

    <!-- 搜索栏 -->
    <div class="ct-menu-search-wrap">
      <form class="ct-menu-search" role="search" @submit.prevent="loadFiltered">
        <ct-icon name="search"/>
        <label class="ct-sr-only" for="ct-menu-search">搜索鲜果</label>
        <input id="ct-menu-search" type="search" v-model.trim="keyword" placeholder="请输入搜索关键字…">
        <button v-if="keyword" type="button" class="ct-menu-search-clear" @click="clearSearch" aria-label="清空">×</button>
        <button type="submit" class="ct-menu-search-btn">搜索</button>
      </form>
    </div>

    <!-- 进店必买【当季热销】 -->
    <template v-if="hotProducts.length && !keyword">
      <div class="ct-hot-bar">进店必买【当季热销】</div>
      <div class="ct-hot-rail">
        <button class="ct-hot-card" v-for="item in hotProducts" :key="item.id" @click="navigate('/product/' + item.id)">
          <div class="ct-hot-img-wrap">
            <span class="ct-hot-badge">HOT</span>
            <ct-image :src="item.imageUrl" :alt="item.name"/>
          </div>
          <div class="ct-hot-body">
            <h3>{{ item.name }}</h3>
            <p>{{ item.description || '当季鲜摘，到店自提锁鲜' }}</p>
            <div class="ct-hot-foot">
              <span class="ct-hot-price">{{ fmtMoney(item.priceCents) }}<small>/{{ item.unit.split('/')[0].trim() }}</small></span>
              <span class="ct-hot-cart" aria-hidden="true"><ct-icon name="cart" style="width:14px;height:14px"/></span>
            </div>
          </div>
        </button>
      </div>

      <!-- 中段主题横幅 + 预约快捷条 -->
      <button class="ct-menu-banner" @click="navigate('/points')">
        <div class="ct-menu-banner-copy">
          <b>细挑鲜果 · 只为一口清甜</b>
          <span>消费 1 元积 1 分，完成订单即兑好礼</span>
        </div>
        <span class="ct-menu-banner-cta">积分好礼</span>
      </button>
      <div class="ct-menu-tipbar">
        <span>在线预约锁定鲜果库存，到店直接取货</span>
        <button @click="navigate('/orders')">我的预约</button>
      </div>
    </template>

    <!-- 左右分栏点单区 -->
    <div class="ct-split">
      <aside class="ct-sidebar" aria-label="商品分类">
        <button v-for="cat in sidebarCategories" :key="cat"
                :class="['ct-side-item', activeCategory === cat ? 'active' : '']"
                @click="pickCategory(cat)">
          <span>{{ cat === '全部' ? '全部鲜果' : cat }}</span>
          <span class="ct-side-sub" v-if="cat === '全部'">精选</span>
        </button>
      </aside>

      <section class="ct-pane">
        <div class="ct-sortbar">
          <button :class="['ct-sort-btn', sortBy === 'default' ? 'active' : '']" @click="setSort('default')">综合</button>
          <button :class="['ct-sort-btn', sortBy === 'sales' ? 'active' : '']" @click="setSort('sales')">销量</button>
          <button :class="['ct-sort-btn', sortBy === 'new' ? 'active' : '']" @click="setSort('new')">新品</button>
          <button :class="['ct-sort-btn', sortBy === 'price' ? 'active' : '']" @click="setSort('price')">
            价格 {{ sortBy === 'price' ? (priceAsc ? '↑' : '↓') : '⇅' }}
          </button>
        </div>

        <div class="ct-menu-list">
          <div v-if="error" class="ct-error">
            <p>{{ error }}</p>
            <button class="fm-btn fm-btn-sm" @click="loadFiltered">重新加载</button>
          </div>
          <template v-else-if="loading">
            <div class="fm-skeleton" v-for="n in 4" :key="n"></div>
          </template>
          <div v-else-if="!sortedProducts.length" class="ct-empty">
            <ct-icon name="search"/>
            <h3>暂无匹配鲜果</h3>
            <p>换个分类或关键词试试看</p>
            <button class="fm-btn fm-btn-sm fm-btn-primary" @click="keyword = ''; pickCategory('全部')">查看全部鲜果</button>
          </div>
          <article v-else class="ct-menu-item" v-for="item in sortedProducts" :key="item.id"
                   @click="navigate('/product/' + item.id)">
            <div class="ct-menu-thumb">
              <ct-image :src="item.imageUrl" :alt="item.name"/>
              <div v-if="item.stock <= 0" class="ct-soldout-mask">售罄</div>
            </div>
            <div class="ct-menu-info">
              <h3>{{ item.name }}</h3>
              <p class="ct-menu-desc">{{ item.description || item.category }}</p>
              <div class="ct-menu-meta">已售 {{ item.sales }} · 库存 {{ item.stock }}</div>
              <div class="ct-menu-foot">
                <div>
                  <span class="ct-menu-price">{{ fmtMoney(item.priceCents) }}<small>/{{ item.unit.split('/')[0].trim() }}</small></span>
                  <span class="fm-origin" v-if="item.originPriceCents > item.priceCents">{{ fmtMoney(item.originPriceCents) }}</span>
                </div>
                <button class="ct-menu-plus" :disabled="item.stock <= 0"
                        :aria-label="'预约 ' + item.name"
                        @click.stop="navigate('/product/' + item.id)">
                  <ct-icon name="plus" style="width:15px;height:15px"/>
                </button>
              </div>
            </div>
          </article>
        </div>
      </section>
    </div>
  </div>`,
};

/* ============================================================ 会员中心 (图 3) */
const CtMe = {
  data() {
    return {
      Auth,
      Alerts,
      balanceLogs: [],
      nickname: '',
      saving: false,
      storeOpen: false,
      balanceOpen: false,
      settingsOpen: false,
      logoutConfirm: false,
      busy: false,
    };
  },
  created() {
    if (Auth.user) this.loadProfile();
  },
  methods: {
    ...common,
    async loadProfile() {
      try {
        const data = await loadAccount();
        if (data) {
          this.nickname = data.user.nickname || '';
          this.balanceLogs = data.balanceLogs || [];
        }
      } catch (_) { /* 静默保留现有用户信息 */ }
    },
    goOrders(status) {
      if (!Auth.user) {
        loginFor('/orders' + (status && status !== 'all' ? '?status=' + status : ''));
        return;
      }
      router.navigate('/orders' + (status && status !== 'all' ? '?status=' + status : ''));
    },
    async openBalance() {
      if (!Auth.user) { loginFor('/me'); return; }
      this.balanceOpen = true;
      await this.loadProfile();
    },
    openSettings() {
      if (!Auth.user) { loginFor('/me'); return; }
      this.nickname = (Auth.user && Auth.user.nickname) || '';
      this.settingsOpen = true;
    },
    async saveNickname() {
      if (this.saving) return;
      if (!this.nickname.trim()) { FM.toast('请填写昵称', 'danger'); return; }
      this.saving = true;
      try {
        const token = Auth.token;
        const data = await CustomerAPI.profile(this.nickname.trim());
        if (Auth.token !== token) return;
        accountRequest++;
        Auth.user = data.user;
        FM.toast('昵称已更新');
        this.settingsOpen = false;
      } catch (e) {
        FM.toast(e.message, 'danger');
      } finally {
        this.saving = false;
      }
    },
    async logout() {
      if (this.busy) return;
      this.busy = true;
      await CustomerAPI.logout();
      recordOrders([]);
      this.logoutConfirm = false;
      this.settingsOpen = false;
      this.busy = false;
      FM.toast('已退出登录');
    },
  },
  template: `
  <div class="ct-me-page">
    <ct-header title="会员中心" :home-btn="true"/>

    <!-- 顶部头像 / 登录态行 -->
    <section class="ct-me-top">
      <div class="ct-avatar" :class="{ 'is-login': !!Auth.user }">
        <template v-if="Auth.user">{{ (Auth.user.nickname || '果').slice(0, 1) }}</template>
        <ct-icon v-else name="user" style="width:24px;height:24px"/>
      </div>
      <template v-if="Auth.user">
        <div class="ct-me-user">
          <b>{{ Auth.user.nickname || '果友' }}</b>
          <span>{{ Auth.user.phone }}</span>
        </div>
        <span class="ct-member-chip">鲜果会员</span>
      </template>
      <template v-else>
        <button class="ct-me-login-pill" @click="navigate('/auth?from=%2Fme')">登录/注册</button>
      </template>
    </section>

    <div class="ct-me-stack">
      <!-- 门店图片展示卡（对应图 3“放果王店铺图片”） -->
      <div class="ct-me-store-card" role="img" aria-label="果子来了门店实景"></div>

      <!-- 欢迎登录卡 / 会员资产卡 -->
      <section v-if="!Auth.user" class="ct-welcome-card">
        <div>
          <h2>欢迎光临果子来了</h2>
          <p>登录成为会员，享余额支付与积分好礼</p>
        </div>
        <button class="ct-welcome-btn" @click="navigate('/auth?from=%2Fme')">立即登录</button>
      </section>
      <section v-else class="ct-wallet-card">
        <button class="ct-wallet-cell" @click="openBalance">
          <b>{{ fmtMoney(Auth.user.balanceCents) }}</b>
          <span>账户余额（点击看明细）</span>
        </button>
        <div class="ct-action-divider"></div>
        <button class="ct-wallet-cell" @click="navigate('/points/logs')">
          <b>{{ Auth.user.points }}</b>
          <span>我的积分（点击看明细）</span>
        </button>
      </section>

      <!-- 订单状态四格快捷入口（待制作 / 待取货 / 已完成 / 我的订单） -->
      <section class="ct-order-shortcuts" aria-label="订单快捷入口">
        <button class="ct-shortcut" @click="goOrders('pending')">
          <ct-icon name="box"/>
          <span>待制作</span>
          <span class="ct-shortcut-badge" v-if="Auth.user && Alerts.pendingCount > 0">{{ Alerts.pendingCount > 9 ? '9+' : Alerts.pendingCount }}</span>
        </button>
        <button class="ct-shortcut" @click="goOrders('confirmed')">
          <ct-icon name="truck"/>
          <span>待取货</span>
          <span class="ct-shortcut-badge" v-if="Auth.user && Alerts.confirmedCount > 0">{{ Alerts.confirmedCount > 9 ? '9+' : Alerts.confirmedCount }}</span>
        </button>
        <button class="ct-shortcut" @click="goOrders('completed')">
          <ct-icon name="check"/>
          <span>已完成</span>
        </button>
        <button class="ct-shortcut" @click="goOrders('all')">
          <ct-icon name="receipt"/>
          <span>我的订单</span>
        </button>
      </section>

      <!-- 我的服务网格（图 3 圆底图标样式） -->
      <section class="ct-services-card">
        <h3 class="ct-services-title">我的服务</h3>
        <div class="ct-services-grid">
          <button class="ct-service-item" @click="openBalance">
            <span class="ct-service-circle"><ct-icon name="diamond"/></span>
            <span>余额明细</span>
          </button>
          <button class="ct-service-item" @click="openSettings">
            <span class="ct-service-circle"><ct-icon name="settings"/></span>
            <span>设置</span>
          </button>
          <button class="ct-service-item" @click="storeOpen = true">
            <span class="ct-service-circle"><ct-icon name="store"/></span>
            <span>门店地址</span>
          </button>
          <button class="ct-service-item" @click="navigate('/points')">
            <span class="ct-service-circle"><ct-icon name="gift"/></span>
            <span>积分商城</span>
          </button>
          <button class="ct-service-item" @click="Auth.user ? navigate('/points/logs') : navigate('/auth?from=%2Fpoints%2Flogs')">
            <span class="ct-service-circle"><ct-icon name="ticket"/></span>
            <span>积分明细</span>
          </button>
        </div>
      </section>
    </div>

    <!-- 余额明细弹层 -->
    <div v-if="balanceOpen">
      <div class="fm-mask" @click="balanceOpen = false"></div>
      <section class="fm-sheet" role="dialog" aria-modal="true">
        <div class="ct-sheet-handle"></div>
        <h2 class="fm-sheet-title">账户余额与流水</h2>
        <div class="fm-kv"><span>当前可用余额</span><b style="color:var(--c-brand);font-size:18px">{{ Auth.user ? fmtMoney(Auth.user.balanceCents) : '¥0.00' }}</b></div>
        <p class="fm-hint" style="margin-bottom:12px">如需充值，请到门店由店员现场为您充值，充值后即时到账。</p>
        <div v-if="!balanceLogs.length" class="ct-empty" style="padding:24px 0">
          <p>暂无余额变动记录</p>
        </div>
        <div v-else class="fm-list">
          <div class="fm-row" v-for="log in balanceLogs" :key="log.id">
            <div class="fm-row-main">
              <p class="fm-row-title">{{ log.reason }}</p>
              <p class="fm-row-desc">{{ log.createdAt }}</p>
            </div>
            <b :class="log.changeCents > 0 ? 'ct-up' : 'ct-down'">
              {{ log.changeCents > 0 ? '+' : '' }}{{ fmtMoney(log.changeCents) }}
            </b>
          </div>
        </div>
        <div class="fm-sheet-foot"><button class="fm-btn fm-btn-block" @click="balanceOpen = false">关闭</button></div>
      </section>
    </div>

    <!-- 资料设置弹层 -->
    <div v-if="settingsOpen">
      <div class="fm-mask" @click="settingsOpen = false"></div>
      <section class="fm-sheet" role="dialog" aria-modal="true">
        <div class="ct-sheet-handle"></div>
        <h2 class="fm-sheet-title">账户设置</h2>
        <form @submit.prevent="saveNickname">
          <div class="fm-field">
            <label class="fm-label" for="ct-me-nick">会员昵称</label>
            <input id="ct-me-nick" class="fm-input" v-model.trim="nickname" maxlength="32" required>
          </div>
          <div class="fm-sheet-foot">
            <button type="button" class="fm-btn fm-btn-danger" @click="logoutConfirm = true">退出登录</button>
            <button type="submit" class="fm-btn fm-btn-primary" :disabled="saving">{{ saving ? '保存中…' : '保存昵称' }}</button>
          </div>
        </form>
      </section>
    </div>

    <ct-confirm v-if="logoutConfirm" title="退出当前账户？" :busy="busy" @close="logoutConfirm = false" @confirm="logout">
      <p class="fm-muted">退出后仍可浏览鲜果，预约下单与积分兑换需重新登录。</p>
    </ct-confirm>

    <ct-store-sheet :open="storeOpen" @close="storeOpen = false"/>
  </div>`,
};

/* ============================================================ 商品详情与预约 */
const CtDetail = {
  props: { id: String },
  data() {
    return {
      Auth,
      product: null,
      loading: true,
      error: '',
      submitting: false,
      activeImage: 0,
      form: { quantity: 1, pickupTime: defaultPickup(), payMethod: 'onsite', note: '' },
    };
  },
  computed: {
    totalCents() { return this.product ? this.product.priceCents * Number(this.form.quantity || 0) : 0; },
    images() {
      if (!this.product) return [];
      const fromArr = Array.isArray(this.product.images)
        ? this.product.images.filter(v => typeof v === 'string' && v.trim())
        : [];
      const list = fromArr.length ? fromArr.slice(0, 6) : (this.product.imageUrl ? [this.product.imageUrl] : []);
      return [...new Set(list)];
    },
    maxQuantity() { return this.product ? Math.min(this.product.stock, 99) : 0; },
    quantityValid() { const n = Number(this.form.quantity); return Number.isInteger(n) && n >= 1 && n <= this.maxQuantity; },
  },
  created() { this.load(); },
  methods: {
    ...common,
    localDateTime,
    async load() {
      this.loading = true;
      this.error = '';
      try {
        this.product = (await CustomerAPI.product(this.id)).product;
      } catch (e) {
        this.error = e.message;
      } finally {
        this.loading = false;
      }
    },
    step(delta) {
      const next = (Number(this.form.quantity) || 1) + delta;
      if (next >= 1 && next <= this.maxQuantity) this.form.quantity = next;
    },
    imageScroll(e) {
      if (e.target.clientWidth) this.activeImage = Math.round(e.target.scrollLeft / e.target.clientWidth);
    },
    selectImage(i) {
      this.$refs.gallery.scrollTo({
        left: i * this.$refs.gallery.clientWidth,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      });
    },
    async submit() {
      if (this.submitting || !this.product) return;
      if (!Auth.user) { loginFor('/product/' + this.id); return; }
      if (!this.quantityValid) { FM.toast('请输入库存范围内的整数数量', 'danger'); return; }
      if (this.form.pickupTime && (!Number.isFinite(new Date(this.form.pickupTime).getTime()) || new Date(this.form.pickupTime) < new Date())) {
        FM.toast('请选择未来的取货时间', 'danger');
        return;
      }
      this.submitting = true;
      try {
        const data = await CustomerAPI.reserve({
          productId: this.product.id,
          quantity: Number(this.form.quantity),
          pickupTime: this.form.pickupTime ? this.form.pickupTime.replace('T', ' ') : '',
          payMethod: this.form.payMethod,
          note: this.form.note,
        });
        await refreshAccount();
        FM.toast('预约成功，等待门店确认');
        router.navigate('/orders/' + data.order.id);
      } catch (e) {
        FM.toast(e.message, 'danger');
      } finally {
        this.submitting = false;
      }
    },
  },
  template: `
  <div>
    <ct-header title="商品详情" back="/order"/>
    <div class="fm-section">
      <div v-if="loading" class="fm-skeleton" style="height:260px"></div>
      <div v-else-if="error" class="ct-error">
        <p>{{ error }}</p>
        <button class="fm-btn fm-btn-sm" @click="load">重新加载</button>
      </div>
      <template v-else-if="product">
        <div class="ct-gallery" ref="gallery" @scroll.passive="imageScroll" aria-label="商品图片">
          <ct-image v-for="(image, i) in (images.length ? images : [''])" :key="image + i"
                    :src="image" :alt="product.name" :eager="i === 0"/>
        </div>
        <div class="ct-gallery-dots" v-if="images.length > 1">
          <button v-for="(image, i) in images" :key="i" :class="{ active: activeImage === i }"
                  :aria-label="'查看第 ' + (i + 1) + ' 张图片'" @click="selectImage(i)"></button>
        </div>

        <section class="ct-product-intro">
          <span class="ct-eyebrow">{{ product.category }}</span>
          <h2>{{ product.name }}</h2>
          <p class="ct-description">{{ product.description }}</p>
          <div class="ct-price-row">
            <strong class="fm-price">{{ fmtMoney(product.priceCents) }}</strong>
            <span class="fm-unit">/ {{ product.unit }}</span>
            <span class="fm-origin" v-if="product.originPriceCents > product.priceCents">{{ fmtMoney(product.originPriceCents) }}</span>
          </div>
          <div class="ct-product-meta">
            <span>库存 {{ product.stock }}</span>
            <span>已售 {{ product.sales }}</span>
            <span>到店自提</span>
          </div>
        </section>

        <form class="fm-card" @submit.prevent="submit">
          <h3 class="fm-card-title">预约到店自提</h3>
          <div class="fm-field">
            <label class="fm-label" for="ct-quantity">预约数量</label>
            <div class="fm-stepper">
              <button type="button" class="fm-btn fm-btn-sm" :disabled="form.quantity <= 1" @click="step(-1)" aria-label="减少"><ct-icon name="minus" style="width:15px;height:15px"/></button>
              <input id="ct-quantity" class="fm-input" type="number" inputmode="numeric" min="1" step="1" :max="maxQuantity" v-model.number="form.quantity" required>
              <button type="button" class="fm-btn fm-btn-sm" :disabled="form.quantity >= maxQuantity" @click="step(1)" aria-label="增加"><ct-icon name="plus" style="width:15px;height:15px"/></button>
              <span class="fm-unit">{{ product.unit }}</span>
            </div>
          </div>
          <div class="fm-field">
            <label class="fm-label" for="ct-pickup">预约取货时间</label>
            <input id="ct-pickup" class="fm-input" type="datetime-local" :min="localDateTime()" v-model="form.pickupTime">
          </div>
          <div class="fm-field">
            <label class="fm-label" for="ct-payment">支付方式</label>
            <select id="ct-payment" class="fm-select" v-model="form.payMethod">
              <option value="onsite">到店支付（取货时结算）</option>
              <option value="balance">余额支付（{{ Auth.user ? fmtMoney(Auth.user.balanceCents) : '登录后查看余额' }}）</option>
            </select>
          </div>
          <div class="fm-field">
            <label class="fm-label" for="ct-note">备注 <span class="fm-muted">选填</span></label>
            <input id="ct-note" class="fm-input" v-model.trim="form.note" maxlength="128" placeholder="例如：需要帮忙切块、挑硬一点的">
          </div>
          <div class="ct-checkout">
            <span>预约合计<strong>{{ quantityValid ? fmtMoney(totalCents) : '请选择数量' }}</strong></span>
            <button class="fm-btn fm-btn-primary fm-btn-lg" :disabled="submitting || product.stock <= 0" type="submit">
              {{ product.stock <= 0 ? '暂时缺货' : (submitting ? '提交中…' : '提交预约') }}
            </button>
          </div>
        </form>
      </template>
    </div>
  </div>`,
};

/* ============================================================ 我的预约 / 详情 */
const orderActions = {
  ...common,
  askCancel(order) { this.target = order; },
  async cancel() {
    if (this.busy || !this.target) return;
    this.busy = true;
    try {
      await CustomerAPI.cancel(this.target.id);
      readOrder(this.target.id);
      this.target = null;
      await refreshAccount();
      FM.toast('预约已取消，库存已恢复，余额支付款项已退回');
      await this.load();
    } catch (e) {
      FM.toast(e.message, 'danger');
    } finally {
      this.busy = false;
    }
  },
};

const CtOrdersGuest = {
  methods: { ...common, login() { loginFor('/orders'); } },
  template: `
  <div>
    <ct-header title="我的订单" back="/me"/>
    <div class="fm-section">
      <div class="ct-empty">
        <ct-icon name="receipt"/>
        <h3>登录后查看你的预约</h3>
        <p>登录会员账户，查看备货进度与到店取货信息。</p>
        <button class="fm-btn fm-btn-primary" @click="login">立即登录</button>
      </div>
    </div>
  </div>`,
};

const CtOrders = {
  data() {
    const valid = ['all', 'pending', 'confirmed', 'completed', 'cancelled'];
    const initial = valid.includes(R.query.status) ? R.query.status : 'all';
    return { Alerts, orders: [], status: initial, loading: true, error: '', target: null, busy: false, requestId: 0 };
  },
  created() { this.load(); },
  beforeUnmount() { this.requestId++; },
  methods: {
    ...orderActions,
    async load() {
      const requestId = ++this.requestId;
      this.loading = true;
      this.error = '';
      try {
        const data = await CustomerAPI.orders(this.status);
        if (requestId !== this.requestId) return;
        this.orders = data.orders || [];
        if (this.status === 'all') recordOrders(this.orders);
      } catch (e) {
        if (requestId === this.requestId) this.error = e.message;
      } finally {
        if (requestId === this.requestId) this.loading = false;
      }
    },
  },
  template: `
  <div>
    <ct-header title="我的订单" back="/me">
      <button class="ct-nav-btn ct-nav-btn--ghost" @click="load" aria-label="刷新"><ct-icon name="refresh"/></button>
    </ct-header>
    <div v-if="Alerts.ids.length" class="ct-order-alert" role="status">
      <ct-icon name="bell" style="width:16px;height:16px"/>{{ Alerts.ids.length }} 笔预约已备好，请按时到店取货
    </div>
    <div class="fm-chips">
      <button v-for="item in [['all','全部'],['pending','待制作'],['confirmed','待取货'],['completed','已完成'],['cancelled','已取消']]"
              :key="item[0]" :class="['fm-chip', { active: status === item[0] }]"
              @click="status = item[0]; load()">{{ item[1] }}</button>
    </div>
    <div class="fm-section">
      <div v-if="error" class="ct-error"><p>{{ error }}</p><button class="fm-btn fm-btn-sm" @click="load">重试</button></div>
      <template v-else-if="loading"><div class="fm-skeleton" v-for="n in 3" :key="n"></div></template>
      <div v-else-if="!orders.length" class="ct-empty">
        <ct-icon name="calendar"/>
        <h3>这里还没有预约</h3>
        <p>去挑一份新鲜水果，线上预约到店自提吧。</p>
        <button class="fm-btn fm-btn-primary fm-btn-sm" @click="navigate('/order')">去点单</button>
      </div>
      <article v-else class="fm-card" v-for="order in orders" :key="order.id">
        <div class="ct-order-head">
          <span class="ct-order-no">{{ order.orderNo }}</span>
          <span class="fm-badge" :class="statusClass(order.status)">{{ order.statusText }}</span>
        </div>
        <button class="ct-order-product" @click="navigate('/orders/' + order.id)">
          <ct-image :src="order.imageUrl" :alt="order.productName"/>
          <div>
            <h3>{{ order.productName }}<span v-if="Alerts.ids.includes(order.id)" class="ct-unread"></span></h3>
            <p>{{ fmtMoney(order.unitPriceCents) }} × {{ order.quantity }}</p>
            <strong>{{ fmtMoney(order.totalCents) }}</strong>
          </div>
          <ct-icon name="chevron-right" style="color:#95a099"/>
        </button>
        <p class="fm-muted" style="margin:8px 0 0">预约取货：{{ order.pickupTime || '时间不限' }}</p>
        <div class="ct-order-foot">
          <span class="fm-muted">{{ order.payMethod === 'balance' ? '余额支付' : '到店支付' }}</span>
          <div class="ct-order-actions">
            <button v-if="['pending','confirmed'].includes(order.status)" class="fm-btn fm-btn-sm" @click="askCancel(order)">取消预约</button>
            <button class="fm-btn fm-btn-ghost fm-btn-sm" @click="navigate('/orders/' + order.id)">查看详情</button>
          </div>
        </div>
      </article>
    </div>
    <ct-confirm v-if="target" title="取消这次预约？" :busy="busy" @close="target = null" @confirm="cancel">
      <p>预约号 {{ target.orderNo }}</p>
      <p class="fm-muted">取消后将释放商品库存；余额支付款项会原路退回账户。</p>
    </ct-confirm>
  </div>`,
};

const CtOrderDetail = {
  props: { id: String },
  data() { return { order: null, loading: true, error: '', target: null, busy: false }; },
  created() { this.load(); },
  methods: {
    ...orderActions,
    async load() {
      this.loading = true;
      this.error = '';
      try {
        this.order = (await CustomerAPI.order(this.id)).order;
        readOrder(this.id, this.order.status);
      } catch (e) {
        this.error = e.message;
      } finally {
        this.loading = false;
      }
    },
    async copyOrder() {
      try { await navigator.clipboard.writeText(this.order.orderNo); FM.toast('预约号已复制'); }
      catch (_) { FM.toast('请长按预约号复制'); }
    },
  },
  template: `
  <div>
    <ct-header title="预约详情" back="/orders">
      <button class="ct-nav-btn ct-nav-btn--ghost" @click="load" aria-label="刷新"><ct-icon name="refresh"/></button>
    </ct-header>
    <div class="fm-section">
      <div v-if="loading" class="fm-skeleton" style="height:180px"></div>
      <div v-else-if="error" class="ct-error"><p>{{ error }}</p><button class="fm-btn fm-btn-sm" @click="load">重试</button></div>
      <template v-else-if="order">
        <section class="ct-status-panel">
          <span class="fm-badge" :class="statusClass(order.status)">{{ order.statusText }}</span>
          <h2>{{ statusMessage(order.status) }}</h2>
          <p>预约取货时间：{{ order.pickupTime || '时间不限' }}</p>
        </section>
        <div class="ct-progress" v-if="order.status !== 'cancelled'">
          <span class="done">1. 已提交预约</span>
          <span :class="{ done: ['confirmed','completed'].includes(order.status) }">2. 门店确认</span>
          <span :class="{ done: order.status === 'completed' }">3. 完成取货</span>
        </div>
        <section class="fm-card">
          <div class="ct-order-product" style="cursor:default">
            <ct-image :src="order.imageUrl" :alt="order.productName"/>
            <div>
              <h3>{{ order.productName }}</h3>
              <p>{{ fmtMoney(order.unitPriceCents) }} × {{ order.quantity }}</p>
              <strong>{{ fmtMoney(order.totalCents) }}</strong>
            </div>
          </div>
          <div class="fm-kv" style="margin-top:10px"><span>支付方式</span><b>{{ order.payMethod === 'balance' ? '余额支付' : '到店支付' }}</b></div>
          <div class="fm-kv" v-if="order.pointsGained"><span>本单获得积分</span><b class="ct-up">+{{ order.pointsGained }}</b></div>
        </section>
        <section class="fm-card">
          <h3 class="fm-card-title">取货信息</h3>
          <div class="fm-kv"><span>预约人</span><b>{{ order.memberName }}</b></div>
          <div class="fm-kv"><span>手机号</span><b>{{ order.memberPhone }}</b></div>
          <div class="fm-kv"><span>备注</span><b>{{ order.note || '无' }}</b></div>
        </section>
        <section class="fm-card">
          <h3 class="fm-card-title">订单信息</h3>
          <div class="fm-kv"><span>预约号</span><b>{{ order.orderNo }} <button class="ct-text-btn" @click="copyOrder">复制</button></b></div>
          <div class="fm-kv"><span>下单时间</span><b>{{ order.createdAt }}</b></div>
          <div class="fm-kv"><span>更新时间</span><b>{{ order.updatedAt }}</b></div>
        </section>
        <button v-if="['pending','confirmed'].includes(order.status)" class="fm-btn fm-btn-danger fm-btn-block" @click="askCancel(order)">取消预约</button>
        <button v-else class="fm-btn fm-btn-primary fm-btn-block" @click="navigate('/order')">再去点单</button>
      </template>
    </div>
    <ct-confirm v-if="target" title="取消这次预约？" :busy="busy" @close="target = null" @confirm="cancel">
      <p>预约号 {{ target.orderNo }}</p>
      <p class="fm-muted">取消后将释放商品库存；余额支付款项会原路退回账户。</p>
    </ct-confirm>
  </div>`,
};

/* ============================================================ 积分商城 / 明细 */
const CtPoints = {
  data() { return { Auth, prizes: [], redemptions: [], loading: true, error: '', target: null, busy: false }; },
  created() { this.load(); },
  methods: {
    ...common,
    async load() {
      this.loading = true;
      this.error = '';
      try {
        const data = await CustomerAPI.prizes();
        this.prizes = data.prizes || [];
        if (Auth.user) {
          await refreshAccount();
          if (Auth.user) this.redemptions = (await CustomerAPI.redemptions()).redemptions || [];
        }
      } catch (e) {
        this.error = e.message;
      } finally {
        this.loading = false;
      }
    },
    ask(prize) {
      if (!Auth.user) { loginFor('/points'); return; }
      if (prize.stock <= 0) return;
      this.target = prize;
    },
    async confirm() {
      if (this.busy || !this.target) return;
      this.busy = true;
      try {
        await CustomerAPI.redeem(this.target.id);
        this.target = null;
        await refreshAccount();
        FM.toast('兑换成功，请到门店凭手机号领取');
        await this.load();
      } catch (e) {
        FM.toast(e.message, 'danger');
      } finally {
        this.busy = false;
      }
    },
  },
  template: `
  <div>
    <ct-header title="积分商城" back="/me">
      <button class="ct-text-btn" @click="Auth.user ? navigate('/points/logs') : navigate('/auth?from=%2Fpoints%2Flogs')">明细</button>
    </ct-header>
    <div class="fm-section">
      <section class="ct-points-banner">
        <div>
          <span>我的可用积分</span>
          <b>{{ Auth.user ? Auth.user.points : '未登录' }}</b>
          <p>预约订单完成后，每消费 1 元积 1 分</p>
        </div>
        <button v-if="!Auth.user" class="fm-btn fm-btn-ghost fm-btn-sm" @click="navigate('/auth?from=%2Fpoints')">去登录</button>
      </section>

      <div class="ct-section-head"><h3>积分好礼</h3></div>
      <div v-if="error" class="ct-error"><p>{{ error }}</p><button class="fm-btn fm-btn-sm" @click="load">重试</button></div>
      <template v-else-if="loading"><div class="fm-skeleton" v-for="n in 3" :key="n"></div></template>
      <div v-else-if="!prizes.length" class="ct-empty">
        <ct-icon name="gift"/><h3>好礼正在准备中</h3><p>先去挑点新鲜水果攒积分吧。</p>
      </div>
      <article v-else class="fm-card ct-prize" v-for="prize in prizes" :key="prize.id">
        <ct-image :src="prize.imageUrl" :alt="prize.name"/>
        <div class="ct-prize-main">
          <h3>{{ prize.name }}</h3>
          <p>{{ prize.description }}</p>
          <div class="ct-prize-foot">
            <strong>{{ prize.costPoints }} 积分</strong>
            <button class="fm-btn fm-btn-sm fm-btn-primary" :disabled="prize.stock <= 0" @click="ask(prize)">
              {{ prize.stock <= 0 ? '已兑完' : '兑换' }}
            </button>
          </div>
          <span class="fm-muted">剩余 {{ prize.stock }} 份</span>
        </div>
      </article>

      <template v-if="redemptions.length">
        <div class="ct-section-head"><h3>我的兑换记录</h3></div>
        <div class="fm-list">
          <div class="fm-row" v-for="item in redemptions" :key="item.id">
            <div class="fm-row-main">
              <p class="fm-row-title">{{ item.prizeName }}</p>
              <p class="fm-row-desc">{{ item.createdAt }} · {{ item.costPoints }} 积分</p>
            </div>
            <span class="fm-badge" :class="item.status === 'done' ? 'is-ok' : (item.status === 'cancelled' ? 'is-muted' : 'is-warn')">{{ item.statusText }}</span>
          </div>
        </div>
      </template>
    </div>

    <ct-confirm v-if="target" title="确认兑换这份好礼？" :busy="busy" @close="target = null" @confirm="confirm">
      <p>使用 <b>{{ target.costPoints }} 积分</b>兑换「{{ target.name }}」。</p>
      <p class="fm-muted">兑换成功后，请到门店凭手机号领取。</p>
    </ct-confirm>
  </div>`,
};

const CtLedger = {
  data() { return { logs: [], loading: true, error: '', filter: 'all', Auth }; },
  computed: {
    filteredLogs() {
      return this.logs.filter(log => this.filter === 'all' || (this.filter === 'in' ? log.change > 0 : log.change < 0));
    },
  },
  created() { this.load(); },
  methods: {
    ...common,
    async load() {
      this.loading = true;
      this.error = '';
      try {
        const data = await loadAccount();
        if (data) this.logs = data.pointsLogs || [];
      } catch (e) {
        this.error = e.message;
      } finally {
        this.loading = false;
      }
    },
  },
  template: `
  <div>
    <ct-header title="积分明细" back="/points"/>
    <div class="fm-section">
      <section class="ct-points-banner">
        <div>
          <span>当前可用积分</span>
          <b>{{ Auth.user ? Auth.user.points : 0 }}</b>
          <p>订单完成自动到账，兑换好礼即时扣减</p>
        </div>
      </section>
      <div class="fm-chips" style="padding:0 0 12px">
        <button v-for="item in [['all','全部'],['in','收入'],['out','支出']]" :key="item[0]"
                :class="['fm-chip', { active: filter === item[0] }]" @click="filter = item[0]">{{ item[1] }}</button>
      </div>
      <div v-if="error" class="ct-error"><p>{{ error }}</p><button class="fm-btn fm-btn-sm" @click="load">重试</button></div>
      <template v-else-if="loading"><div class="fm-skeleton" v-for="n in 3" :key="n"></div></template>
      <div v-else-if="!filteredLogs.length" class="ct-empty">
        <ct-icon name="receipt"/><h3>暂无积分记录</h3><p>完成预约订单后，积分会自动到账。</p>
      </div>
      <div v-else class="fm-list">
        <div class="fm-row" v-for="log in filteredLogs" :key="log.id">
          <div class="fm-row-main">
            <p class="fm-row-title">{{ log.reason }}</p>
            <p class="fm-row-desc">{{ log.createdAt }}</p>
          </div>
          <b :class="log.change > 0 ? 'ct-up' : 'ct-down'">{{ log.change > 0 ? '+' : '' }}{{ log.change }}</b>
        </div>
      </div>
    </div>
  </div>`,
};

/* ============================================================ 登录 / 注册 */
const CtAuth = {
  data() { return { mode: 'login', form: { phone: '', password: '', confirm: '', nickname: '' }, submitting: false, showPassword: false }; },
  computed: { backTarget() { return R.query.from && R.query.from.startsWith('/') ? R.query.from : '/'; } },
  methods: {
    ...common,
    fill() { this.form.phone = '13900000001'; this.form.password = '123456'; },
    async submit() {
      if (this.submitting) return;
      if (!/^1[3-9]\d{9}$/.test(this.form.phone)) { FM.toast('请输入正确的 11 位手机号', 'danger'); return; }
      if (this.form.password.length < 6 || this.form.password.length > 64) { FM.toast('密码需为 6 至 64 位', 'danger'); return; }
      if (this.mode === 'register' && this.form.password !== this.form.confirm) { FM.toast('两次输入的密码不一致', 'danger'); return; }
      this.submitting = true;
      const destination = R.query.from || (R.path !== '/auth' ? R.path : '/me');
      try {
        if (this.mode === 'login') await CustomerAPI.login(this.form.phone, this.form.password);
        else await CustomerAPI.register(this.form.phone, this.form.password, this.form.nickname);
        FM.toast(this.mode === 'login' ? '欢迎回来，今天也要吃点水果' : '注册成功，欢迎加入果子来了');
        router.navigate(destination.startsWith('/') && resolve(destination).route.name !== 'auth' ? destination : '/me');
      } catch (e) {
        FM.toast(e.message, 'danger');
      } finally {
        this.submitting = false;
      }
    },
  },
  template: `
  <div>
    <ct-header title="果子来了" :back="backTarget"/>
    <main class="ct-auth">
      <div class="ct-auth-brand"><ct-icon name="leaf" style="width:28px;height:28px"/></div>
      <h2>{{ mode === 'login' ? '欢迎回到果子来了' : '注册鲜果会员' }}</h2>
      <p class="ct-auth-sub">手机号一键登录，在线预约鲜果、到店自提、消费攒积分。</p>
      <div class="ct-auth-tabs">
        <button :class="{ active: mode === 'login' }" @click="mode = 'login'" :disabled="submitting">会员登录</button>
        <button :class="{ active: mode === 'register' }" @click="mode = 'register'" :disabled="submitting">注册账户</button>
      </div>
      <form @submit.prevent="submit">
        <div class="fm-field">
          <label class="fm-label" for="ct-phone">手机号</label>
          <input id="ct-phone" class="fm-input" type="tel" inputmode="numeric" maxlength="11" v-model.trim="form.phone" placeholder="请输入 11 位手机号" required>
        </div>
        <div class="fm-field" v-if="mode === 'register'">
          <label class="fm-label" for="ct-reg-nick">昵称（选填）</label>
          <input id="ct-reg-nick" class="fm-input" maxlength="32" v-model.trim="form.nickname" placeholder="怎么称呼你？">
        </div>
        <div class="fm-field">
          <label class="fm-label" for="ct-pwd">密码</label>
          <div class="ct-password">
            <input id="ct-pwd" class="fm-input" :type="showPassword ? 'text' : 'password'" minlength="6" maxlength="64" v-model="form.password" placeholder="至少 6 位密码" required>
            <button type="button" @click="showPassword = !showPassword">{{ showPassword ? '隐藏' : '显示' }}</button>
          </div>
        </div>
        <div class="fm-field" v-if="mode === 'register'">
          <label class="fm-label" for="ct-pwd2">确认密码</label>
          <input id="ct-pwd2" class="fm-input" type="password" minlength="6" maxlength="64" v-model="form.confirm" placeholder="再次输入密码" required>
        </div>
        <button class="fm-btn fm-btn-primary fm-btn-block fm-btn-lg" :disabled="submitting" type="submit">
          {{ submitting ? '提交中…' : (mode === 'login' ? '立即登录' : '注册并登录') }}
        </button>
      </form>
      <button class="ct-guest-link" @click="navigate('/')">先逛逛鲜果 →</button>
      <details class="ct-demo">
        <summary>演示会员账号</summary>
        <p>13900000001 / 123456</p>
        <button class="fm-btn fm-btn-sm" @click="fill">填入演示账号</button>
      </details>
    </main>
  </div>`,
};

/* ============================================================ 根组件 */
const App = {
  data() { return { Auth, R, Alerts, resolved: { route: ROUTES[0], params: {} }, tabs: TABS, polling: false }; },
  computed: {
    view() {
      const route = this.resolved.route;
      if (route.auth && !Auth.user) return route.name === 'orders' ? 'ct-orders-guest' : 'ct-auth';
      return route.view;
    },
    showTab() { return TABS.some(t => t.path === R.path); },
    authKey() { return Auth.user ? String(Auth.user.id || Auth.user.phone) : ''; },
  },
  watch: {
    authKey() {
      recordOrders([]);
      this.pollOrders();
    },
  },
  created() {
    router.onStart(r => {
      this.resolved = resolve(r.path);
      window.scrollTo(0, 0);
    });
  },
  mounted() {
    this.pollOrders();
    this.timer = setInterval(this.pollOrders, 30000);
    this.visibilityHandler = () => { if (!document.hidden) this.pollOrders(); };
    document.addEventListener('visibilitychange', this.visibilityHandler);
  },
  beforeUnmount() {
    clearInterval(this.timer);
    document.removeEventListener('visibilitychange', this.visibilityHandler);
  },
  methods: {
    go: router.navigate,
    async pollOrders() {
      if (!Auth.user || document.hidden || this.polling) return;
      const key = this.authKey;
      this.polling = true;
      try {
        const data = await CustomerAPI.orders();
        if (this.authKey === key) recordOrders(data.orders || []);
      } catch (_) { /* 后台轮询失败静默忽略 */ }
      finally { this.polling = false; }
    },
  },
  template: `
  <div class="fm-app ct-app">
    <div class="fm-body">
      <component :is="view" v-bind="resolved.params" :key="R.path + ':' + view"/>
    </div>
    <nav class="fm-tabbar ct-tabbar" v-if="showTab" aria-label="主导航">
      <button v-for="tab in tabs" :key="tab.path"
              :class="['fm-tab', { active: R.path === tab.path }]"
              :aria-current="R.path === tab.path ? 'page' : undefined"
              @click="go(tab.path)">
        <span class="ct-tab-icon">
          <ct-icon :name="tab.icon"/>
          <span v-if="tab.path === '/me' && Alerts.ids.length" class="ct-tab-badge">{{ Alerts.ids.length > 9 ? '9+' : Alerts.ids.length }}</span>
        </span>
        <span>{{ tab.label }}</span>
      </button>
    </nav>
  </div>`,
};

(async function main() {
  await api.loadMe();
  const app = Vue.createApp(App);
  Object.entries({
    'ct-icon': CtIcon,
    'ct-header': CtHeader,
    'ct-image': CtImage,
    'ct-confirm': CtConfirm,
    'ct-store-sheet': CtStoreSheet,
    'ct-home': CtHome,
    'ct-menu': CtMenu,
    'ct-detail': CtDetail,
    'ct-orders-guest': CtOrdersGuest,
    'ct-orders': CtOrders,
    'ct-order-detail': CtOrderDetail,
    'ct-points': CtPoints,
    'ct-ledger': CtLedger,
    'ct-me': CtMe,
    'ct-auth': CtAuth,
  }).forEach(([name, component]) => app.component(name, component));
  app.mount('#app');
})();
