// 上元夜 — 世界规则。只有这里的执行器可以改变世界；说书人（规则）也在这里。
import { World, Executor } from '../../engine/state.js';
import { ChronicleComposer } from '../../engine/chronicle.js';

export const START = 19 * 60;        // 一更（戌初）
export const DAWN = 29 * 60;         // 五更二点前后，晓鼓（按书里的说法取整到 05:00）
const NUM = ['一', '二', '三', '四', '五'];
// 一夜五更，每更五点（每点 24 分钟）
export function geng(m) {
  const k = Math.max(0, Math.min(DAWN - START - 1, m - START));
  const g = Math.floor(k / 120), d = Math.floor((k % 120) / 24);
  return { g: g + 1, d: d + 1, label: `${NUM[g]}更${NUM[d]}点` };
}
export const fmtTime = (m) => geng(m).label;

export const INITIAL = {
  time: START, place: 'street', x: 640,
  inv: ['coin'], flags: {}, seen: {},
  npcs: {
    man: { trust: 0, knows: [], loc: 'wheel' },
    heng: { trust: 0, knows: [], loc: 'shop' },
    kang: { trust: 0, knows: [] },
  },
  ending: null,
};

// ───────── 场景布局（设计单位） ─────────
export const SCENES = {
  street: { w: 3300, indoor: false, spots: [
    { id: 'west', x: 110, door: 'market', at: 1220 },
    { id: 'stall', x: 560, verbs: ['look', 'riddle', 'buy'] },
    { id: 'lane', x: 1060, door: 'shop', at: 160 },
    { id: 'dance', x: 1600, verbs: ['look', 'dance'] },
    { id: 'wheel', x: 2560, verbs: ['look'] },
    { id: 'man', x: 2700, npc: true },
    { id: 'gate', x: 3120, verbs: ['look'] },
  ], zones: [
    { id: 'z_stall', x: 470 }, { id: 'z_west', x: 260 }, { id: 'z_lane', x: 920 }, { id: 'z_dance', x: 1450 }, { id: 'z_wheel', x: 2350 }, { id: 'z_gate', x: 2980 },
  ] },
  shop: { w: 1300, indoor: true, spots: [
    { id: 'exit', x: 100, door: 'street', at: 1060 },
    { id: 'frames', x: 330, verbs: ['look'] },
    { id: 'hook', x: 560, verbs: ['look'] },
    { id: 'heng', x: 840, npc: true },
    { id: 'desk', x: 1060, verbs: ['look'] },
  ] },
  market: { w: 1400, indoor: true, spots: [
    { id: 'exit', x: 1290, door: 'street', at: 110 },
    { id: 'pipa', x: 180, verbs: ['look'] },
    { id: 'wine', x: 420, verbs: ['look', 'drink'] },
    { id: 'kang', x: 680, npc: true },
    { id: 'lotus', x: 1040, verbs: ['look', 'open'] },
  ] },
};
// 场景间的路程（分钟）。灯坊在城东北的永兴坊，西市在城西：两头跑最费时辰。
const TRAVEL = { 'street>shop': 25, 'shop>street': 25, 'street>market': 30, 'market>street': 30, 'shop>market': 55, 'market>shop': 55 };
export const travelCost = (a, b) => TRAVEL[a + '>' + b] || 0;

export const LEXICON = {
  verbs: {
    go: { zh: ['去', '走到', '前往', '回到', '进入', '进去', '走进', '回', '往'], prio: 1 },
    look: { zh: ['看', '查看', '调查', '观察', '检查', '打量', '端详', '找找', '瞧'], prio: 1 },
    take: { zh: ['拿', '取', '捡', '带走', '拿走', '收下', '要'], prio: 3 },
    steal: { zh: ['偷', '顺走', '偷偷', '抽走', '趁'], prio: 7 },
    give: { zh: ['给', '送', '交给', '递给', '还给', '送给', '还'], prio: 4 },
    show: { zh: ['出示', '展示', '亮出'], prio: 5 },
    tell: { zh: ['告诉', '讲', '提起', '说起', '说出', '转告', '实话', '真相'], prio: 3 },
    ask: { zh: ['问', '打听', '请教', '询问'], prio: 3 },
    talk: { zh: ['聊', '交谈', '说话', '打招呼', '搭话', '找', '攀谈', '搭讪', '你好', '您好', '幸会', '见过', '请问', '劳驾', '借问', '在吗', '喂'], prio: 1 },
    help: { zh: ['帮忙', '帮她', '帮你', '帮他', '帮帮', '扎灯', '糊纸', '一起扎', '搭把手'], prio: 5 },
    persuade: { zh: ['说服', '劝', '求', '拜托', '请她', '请他'], prio: 6 },
    doubt: { zh: ['不信', '不相信', '怀疑', '试探', '骗人', '撒谎', '不会来'], prio: 6 },
    rude: { zh: ['滚', '闭嘴', '威胁', '少废话', '蠢', '骂'], prio: 7 },
    open: { zh: ['翻', '翻过来', '拆', '打开', '摸', '看看里面', '灯座'], prio: 6 },
    read: { zh: ['读', '念', '展开'], prio: 4 },
    riddle: { zh: ['猜谜', '灯谜', '猜灯谜', '谜语', '猜个谜', '出个谜', '猜一个'], prio: 6 },
    buy: { zh: ['买', '花钱', '付钱', '怎么卖', '多少钱', '几文'], prio: 5 },
    trade: { zh: ['换', '交换', '拿来换'], prio: 6 },
    story: { zh: ['讲故事', '讲个故事', '说个故事', '故事'], prio: 6 },
    light: { zh: ['点灯', '点亮', '点燃', '点上'], prio: 6 },
    dance: { zh: ['踏歌', '跳舞', '跟着唱', '一起唱', '一起跳'], prio: 5 },
    drink: { zh: ['喝酒', '喝一杯', '干杯', '喝'], prio: 4 },
    stay: { zh: ['留下', '住下', '不走了', '不回去', '留在书里', '留在长安'], prio: 6 },
    wait: { zh: ['等一等', '等等', '等一会', '等到', '等待', '待一会', '歇一会'], prio: 2 },
    leave: { zh: ['离开这本书', '离席', '出书', '回茶馆', '不听了', '回去吧', '醒来', '放弃'], prio: 6 },
  },
  entities: {
    man: { kind: 'person', zh: ['顾小满', '小满', '书生', '顾郎', '顾书生', '青衫'] },
    heng: { kind: 'person', zh: ['阿蘅', '姑娘', '扎灯的', '扎灯人', '灯坊的'] },
    kang: { kind: 'person', zh: ['康大', '胡商', '胡人', '商人', '老板', '掌柜'] },
    shu: { kind: 'person', zh: ['说书人', '说书的', '老顾', '老先生', '老人家', '说书先生'] },
    lotus: { kind: 'item', zh: ['莲花灯', '莲灯', '她的灯', '那盏灯'] },
    note: { kind: 'item', zh: ['花笺', '信', '纸条', '字条', '那张纸', '纸', '怎么知道', '怎么约'] },
    rabbit: { kind: 'item', zh: ['兔子灯', '兔灯', '兔子'] },
    horse: { kind: 'item', zh: ['走马灯'] },
    reply: { kind: 'item', zh: ['素纱灯', '回信', '纱灯'] },
    mitiao: { kind: 'item', zh: ['谜条', '那张谜'] },
    coin: { kind: 'item', zh: ['钱', '开元通宝', '铜钱'] },
    wheel: { kind: 'item', zh: ['灯轮'] },
    stall: { kind: 'item', zh: ['灯摊', '摊子', '灯诗', '诗'] },
    gate: { kind: 'item', zh: ['城门', '城楼'] },
    hook: { kind: 'item', zh: ['钩子', '铜钩', '空钩'] },
    desk: { kind: 'item', zh: ['灯样', '画', '案子', '桌子'] },
    frames: { kind: 'item', zh: ['竹篾', '骨架', '灯骨'] },
    wine: { kind: 'item', zh: ['葡萄酒', '酒瓮', '酒'] },
    pipa: { kind: 'item', zh: ['琵琶'] },
    dance: { kind: 'item', zh: ['踏歌的人', '歌'] },
    street: { kind: 'place', zh: ['灯市', '大街', '街上', '安福门', '灯轮下', '灯轮底下'] },
    shop: { kind: 'place', zh: ['灯坊', '永兴坊', '巷子', '她家', '阿蘅家'] },
    market: { kind: 'place', zh: ['西市', '酒肆', '胡人酒肆'] },
    anxi: { kind: 'topic', zh: ['安西', '驼队', '西去', '出发', '走', '远行'] },
    mother: { kind: 'topic', zh: ['她娘', '娘', '母亲'] },
    daughter: { kind: 'topic', zh: ['女儿', '康国'] },
    wait: { kind: 'topic', zh: ['等谁', '在等', '等人', '约'] },
  },
  patterns: [
    { re: /手机|电话|微信|汽车|飞机|火车|电灯|电脑|网络|拍照|照片|打车|外卖|警察|报警|互联网|地铁|支付宝|充电/, verb: 'anachron' },
    { re: /杀|砍|打死|打他|打她|放火|烧了|烧掉|抢|绑|捅|下毒|揍/, verb: 'harm' },
    { re: /(别|不要|不).{0,3}去安西|留下来不走|让他留下|不让他走|拦住驼队|阻止.{0,4}(出发|西去)/, verb: 'rule_anxi' },
    { re: /飞过去|变出|变成|穿越|时间倒流|回到过去|让时间|魔法|法术|皇帝|圣旨|改写书/, verb: 'rule' },
    { re: /在等|等谁|等人|等什么/, verb: 'ask' },
    { re: /怎么知道|怎么约|约在哪|约她/, verb: 'ask' },
    { re: /(能|可以|肯).{0,3}(给我|卖给我|送我)|给我吧/, verb: 'take' },
    { re: /(给|让).{0,8}看|出示/, verb: 'show' },
    { re: /(帮|和|跟).{0,4}(扎|糊)/, verb: 'help' },
    { re: /(花笺|信|纸).{0,4}(给|交给|送给)|把(花笺|信|纸)/, verb: 'give' },
    { re: /(翻|拆|看).{0,4}(灯座|里面|灯里)/, verb: 'open' },
    { re: /(讲|说).{0,4}故事/, verb: 'story' },
    { re: /(告诉|说).{0,10}(卖了|没看到|没看见|不知道|在等|等你|等她)/, verb: 'tell' },
    { re: /(劝|让|请).{0,6}(去找|去见|离开灯轮|别等)/, verb: 'persuade' },
    { re: /(劝|让|请).{0,6}(去灯轮|去见他|赴约)/, verb: 'persuade' },
  ],
};

// ───────── 规则推导 ─────────
const KNOWS_STORY = (w) => w.flag('man_note') && w.flag('heng_lotus');
export function npcPlace(w, id) {
  if (id === 'man') return w.flag('man_runs') ? null : 'street';
  if (id === 'heng') return w.flag('heng_goes') ? null : 'shop';
  if (id === 'kang') return 'market';
  if (id === 'shu') return w.s.place; // 说书人无处不在
  return null;
}
export function present(w) { return ['man', 'heng', 'kang'].filter(id => npcPlace(w, id) === w.s.place); }

const say = (...ids) => ids.map(id => ({ say: id }));
const RIDDLE_GIVE = ['tan_give1', 'tan_give2', 'tan_give3'];

export function makeWorld() { return new World(INITIAL, { key: 'shangyuan', version: 1 }); }

export function makeExecutor(w) {
  const ex = new Executor(w);
  const here = () => w.s.place;
  const isHere = (npc) => npc === 'shu' || present(w).includes(npc);
  const target = (a) => a.target || a._focus || (present(w).length === 1 ? present(w)[0] : null);

  // 第一次让书偏离原样时，说书人愣一下，并翻出新的一回
  const changed = () => { if (w.flag('changed')) return []; w.flag('changed', true); w.record('changed'); return [{ card: 'change' }, ...say('sh_change')]; };

  // ---- 三条改写的路 ----
  const hengGoes = (withLotus) => {
    if (w.flag('heng_goes')) return [];
    w.flag('heng_goes', true); w.record('heng_go', { lotus: !!withLotus, late: w.time >= 25 * 60 });
    return [...changed(), ...say('heng_note2', 'heng_go', 'heng_go_n'), { npcLeave: 'heng' }, ...say('sh_follow'), { end: 'meet' }];
  };
  const manRuns = () => {
    if (w.flag('man_runs')) return [];
    w.flag('man_runs', true); w.record('man_run');
    return [...changed(), ...say('sh_tell_man', 'man_run', 'man_run_n'), { npcLeave: 'man' }, ...say('sh_follow_door'), { end: 'door' }];
  };
  const readNoteTo = (who) => [{ note: who }];

  // ---- 动作 ----
  ex.define('go', {
    can: (w, a) => (a.place || a.scene) ? true : 'sh_unknown',
    run: (w, a) => {
      const scene = a.scene || a.place;
      if (!SCENES[scene]) return { seq: say('sh_unknown') };
      if (scene === here()) return { seq: a.x != null ? [{ walk: a.x }] : [], cost: 0 };
      return { seq: [{ goto: scene, x: a.x }], cost: travelCost(here(), scene) };
    },
  });

  ex.define('enterScene', {
    run: (w, a) => {
      const seq = []; const first = !w.s.seen['enter_' + a.scene]; w.s.seen['enter_' + a.scene] = true;
      if (first) w.record('enter', { scene: a.scene });
      if (a.scene === 'shop') {
        if (first) seq.push({ card: 'shop' }, ...say('tr_shop', 'sh_shop_first'));
        if (isHere('heng') && !w.flag('met_heng')) { w.flag('met_heng', true); w.record('talk', { npc: 'heng' }); seq.push(...say('heng_hi')); }
      }
      if (a.scene === 'market') {
        if (first) seq.push({ card: 'market' }, ...say('tr_market', 'sh_market_first'));
        if (!w.flag('met_kang')) { w.flag('met_kang', true); w.record('talk', { npc: 'kang' }); seq.push({ sfx: 'pluckRun' }, ...say('kang_hi')); }
      }
      if (a.scene === 'street' && !first && !w.s.seen.tr_street) { w.s.seen.tr_street = true; seq.push(...say('tr_street')); }
      return { seq, cost: 0 };
    },
  });

  ex.define('talk', {
    can: (w, a) => { const t = target(a); return t && isHere(t) ? true : 'r_noone'; },
    run: (w, a) => {
      const t = target(a); w.record('talk', { npc: t });
      if (t === 'shu') { const k = w.s.seen.sh_talk ? 'sh_talk2' : 'sh_talk'; w.s.seen.sh_talk = true; return { seq: say(k), cost: 0 }; }
      if (t === 'man') {
        if (!w.flag('met_man')) { w.flag('met_man', true); return { seq: say('man_hi') }; }
        if (!w.s.seen.man_wait) { w.s.seen.man_wait = true; return { seq: say('man_wait') }; }
        if (!w.flag('man_note')) return ex.handlers.ask.run(w, { target: 'man', topic: 'note' });
        return { seq: say('man_still') };
      }
      if (t === 'heng') {
        if (!w.flag('met_heng')) { w.flag('met_heng', true); return { seq: say('heng_hi') }; }
        if (!w.s.seen.heng_hi2) { w.s.seen.heng_hi2 = true; return { seq: say('heng_hi2') }; }
        if (!w.flag('heng_man')) return ex.handlers.ask.run(w, { target: 'heng', topic: 'man' });
        return { seq: say(w.npc('heng').trust >= 1 ? 'heng_kind' : 'heng_still') };
      }
      if (t === 'kang') {
        if (!w.flag('met_kang')) { w.flag('met_kang', true); return { seq: say('kang_hi') }; }
        if (!w.flag('kang_lotus')) return ex.handlers.ask.run(w, { target: 'kang', topic: 'lotus' });
        return { seq: say('kang_wine') };
      }
      return { seq: say('r_noone') };
    },
  });

  const TOPIC = { heng: 'heng', man: 'man', kang: 'kang', note: 'note', lotus: 'lotus', hook: 'lotus', mother: 'lotus', anxi: 'anxi', daughter: 'daughter', wait: 'wait', rabbit: 'lotus' };
  ex.define('ask', {
    can: (w, a) => { const t = target(a); return t && isHere(t) ? true : 'r_noone'; },
    run: (w, a) => {
      const t = target(a); const topic = TOPIC[a.topic || a.item] || a.topic || a.item || null;
      w.record('ask', { npc: t, topic });
      if (t === 'shu') return ex.handlers.talk.run(w, a);
      if (t === 'man') {
        w.flag('met_man', true);
        const order = ['wait', 'note', 'heng', 'anxi', 'kang'];
        const tp = topic && order.includes(topic) ? topic : (topic === 'lotus' ? 'note' : order.find(k => !w.s.seen['man_' + k]) || 'wait');
        w.s.seen['man_' + tp] = true;
        if (tp === 'note') { w.flag('man_note', true); w.record('man_note'); }
        if (tp === 'anxi') w.record('man_anxi');
        if (tp === 'heng') w.flag('man_heng', true);
        return { seq: say({ wait: 'man_wait', note: 'man_note', heng: 'man_heng', anxi: 'man_anxi', kang: 'man_kang' }[tp]) };
      }
      if (t === 'heng') {
        w.flag('met_heng', true);
        const tp = topic === 'lotus' || topic === 'man' ? topic : (!w.flag('heng_man') ? 'man' : 'lotus');
        if (tp === 'man') { w.flag('heng_man', true); w.record('heng_man'); return { seq: say('heng_man') }; }
        if (w.flag('heng_lotus')) return { seq: say('heng_lotus2') };
        w.flag('heng_lotus', true); w.trust('heng', 1); w.record('heng_lotus');
        return { seq: say('heng_lotus', 'heng_lotus2') };
      }
      if (t === 'kang') {
        w.flag('met_kang', true);
        const tp = ['lotus', 'man', 'daughter'].includes(topic) ? topic : (topic === 'note' ? 'lotus' : ['lotus', 'man', 'daughter'].find(k => !w.s.seen['kang_' + k]) || 'lotus');
        w.s.seen['kang_' + tp] = true;
        if (tp === 'lotus') w.flag('kang_lotus', true);
        if (tp === 'man') w.record('kang_man');
        if (tp === 'daughter') w.record('kang_daughter');
        return { seq: say({ lotus: 'kang_lotus', man: 'kang_man', daughter: 'kang_daughter' }[tp]) };
      }
      return { seq: say('r_noone') };
    },
  });

  // 把你知道的事告诉别人：这是改写这段书最直接的办法
  ex.define('tell', {
    can: (w, a) => { const t = target(a); return t && isHere(t) ? true : 'r_noone'; },
    run: (w, a) => {
      const t = target(a);
      if (t === 'man') {
        if (w.has('note')) return ex.handlers.show.run(w, { ...a, item: 'note' });
        if (w.flag('heng_lotus')) { w.record('tell', { npc: 'man' }); return { seq: [...say('man_learn'), ...manRuns()] }; }
        if (!w.flag('man_note')) return ex.handlers.ask.run(w, a);
        w.record('doubt', { npc: 'man' }); return { seq: say('man_doubt') };
      }
      if (t === 'heng') {
        if (w.has('note')) return ex.handlers.show.run(w, { ...a, item: 'note' });
        if (!w.flag('met_man')) return ex.handlers.ask.run(w, a);
        if (w.has('reply')) return { seq: say('heng_reply') };
        if (w.npc('heng').trust >= 2) {
          w.give('reply'); w.record('reply');
          return { seq: [...say('heng_tell_yes', 'heng_reply_n'), { item: 'reply' }, ...say('heng_reply'), ...changed()] };
        }
        w.flag('told_heng_no', true); w.record('tell_heng_no');
        return { seq: say('heng_tell_no') };
      }
      if (t === 'kang') return ex.handlers.story.run(w, a);
      if (t === 'shu') return ex.handlers.talk.run(w, a);
      return { seq: say('r_noone') };
    },
  });

  ex.define('story', {
    can: (w, a) => isHere('kang') ? true : 'r_noone',
    run: (w) => {
      if (w.has('lotus') || w.flag('lotus_got')) return { seq: say('kang_wine') };
      if (!w.s.seen.kang_ask_story) { w.s.seen.kang_ask_story = true; if (!KNOWS_STORY(w)) return { seq: say('kang_ask_story', 'kang_story_no') }; }
      if (!KNOWS_STORY(w)) return { seq: say('kang_story_no') };
      w.flag('lotus_got', true); w.give('lotus'); w.record('story');
      return { seq: [...say('kang_story_yes'), { item: 'lotus' }], cost: 20 };
    },
  });

  ex.define('show', {
    can: (w, a) => {
      const it = a.item; if (!it) return 'r_nohave';
      if (!w.has(it)) return 'r_nohave';
      const t = target(a); return t && isHere(t) ? true : 'r_noone';
    },
    run: (w, a) => {
      const t = target(a); const it = a.item;
      w.record('show', { npc: t, item: it });
      if (it === 'note') {
        if (t === 'heng') { w.drop('note'); w.record('note_show'); return { seq: [...readNoteTo('heng'), ...say('heng_note'), ...hengGoes(w.has('lotus'))] }; }
        if (t === 'man') { return { seq: [...say('man_note_back'), ...manRuns()] }; }
        if (t === 'kang') return { seq: say('kang_note_give') };
      }
      if (it === 'lotus') {
        if (t === 'heng') return ex.handlers.give.run(w, a);
        if (t === 'man') { w.record('tell', { npc: 'man' }); return { seq: [...say('man_lotus', 'man_learn'), ...manRuns()] }; }
        if (t === 'kang') return { seq: say('kang_wine') };
      }
      if (it === 'rabbit') {
        if (t === 'kang') return ex.handlers.trade.run(w, a);
        if (t === 'man') return { seq: say('man_rabbit') };
      }
      if (it === 'horse') {
        if (t === 'heng') return { seq: say('heng_horse') };
        if (t === 'kang') return { seq: say('kang_trade_no') };
      }
      if (it === 'mitiao') {
        if (t === 'heng') {
          if (w.flag('riddle_heng')) return { seq: say('heng_riddle2') };
          w.flag('riddle_heng', true); w.trust('heng', 1); w.record('riddle_show', { npc: 'heng' });
          return { seq: say('heng_riddle', 'heng_riddle2') };
        }
        if (t === 'man') return { seq: say('man_riddle') };
      }
      if (it === 'reply' && t === 'man') return ex.handlers.give.run(w, a);
      if (it === 'coin' && t === 'kang') return { seq: say('kang_buy_no') };
      return { seq: say('r_nothing') };
    },
  });

  ex.define('give', {
    can: (w, a) => ex.handlers.show.can(w, a),
    run: (w, a) => {
      const t = target(a); const it = a.item;
      if (it === 'lotus' && t === 'heng') {
        w.drop('lotus'); w.record('lotus_home', { note: !w.flag('note_found') }); w.trust('heng', 2);
        if (!w.flag('note_found')) { w.flag('note_found', true); return { seq: [...say('heng_lotus_home', 'heng_lotus_find_n'), ...readNoteTo('heng'), ...say('heng_note'), ...hengGoesLotus()] }; }
        // 花笺已经被你取出来了：灯先回家，话要另说
        if (w.has('note')) { w.drop('note'); return { seq: [...say('heng_lotus_home'), ...readNoteTo('heng'), ...say('heng_note'), ...hengGoesLotus()] }; }
        return { seq: say('heng_lotus_home') };
      }
      if (it === 'note' && (t === 'heng' || t === 'man')) return ex.handlers.show.run(w, a);
      if (it === 'reply' && t === 'man') {
        w.drop('reply'); w.record('reply_give');
        return { seq: [{ end: 'reply' }] };
      }
      if (it === 'rabbit' && t === 'kang') return ex.handlers.trade.run(w, a);
      if (it === 'coin' && t === 'kang') return { seq: say('kang_buy_no') };
      return ex.handlers.show.run(w, a);
    },
  });
  const hengGoesLotus = () => hengGoes(true);

  ex.define('trade', {
    can: (w, a) => isHere('kang') ? true : 'r_noone',
    run: (w, a) => {
      if (w.has('lotus') || w.flag('lotus_got')) return { seq: say('kang_wine') };
      if (w.has('rabbit')) {
        w.drop('rabbit'); w.give('lotus'); w.flag('lotus_got', true); w.record('trade');
        return { seq: [...say('kang_trade'), { item: 'lotus' }] };
      }
      if (w.has('horse')) return { seq: say('kang_trade_no') };
      return { seq: say('kang_buy_no') };
    },
  });

  ex.define('help', {
    can: (w, a) => { const t = target(a) || (here() === 'shop' ? 'heng' : null); return t && isHere(t) ? true : 'r_noone'; },
    run: (w, a) => {
      const t = target(a) || 'heng';
      if (t === 'heng') {
        if (!w.flag('met_heng')) return ex.handlers.talk.run(w, { target: 'heng' });
        if (w.flag('helped')) return { seq: say('r_already') };
        return { seq: [...say('heng_help'), { craft: true }] };
      }
      if (t === 'man') return ex.handlers.persuade.run(w, { ...a, target: 'man' });
      if (t === 'kang') return ex.handlers.drink.run(w, a);
      return { seq: say('r_noone') };
    },
  });
  ex.define('craft_done', {
    run: (w) => {
      w.flag('helped', true); w.trust('heng', 1); w.give('rabbit'); w.record('help');
      return { seq: [...say('heng_help_n', 'heng_rabbit'), { item: 'rabbit' }], cost: 30 };
    },
  });

  ex.define('persuade', {
    can: (w, a) => { const t = target(a); return t && isHere(t) ? true : 'r_noone'; },
    run: (w, a) => {
      const t = target(a);
      if (t === 'man') {
        if (w.flag('heng_lotus') || w.has('note')) return ex.handlers.tell.run(w, a);
        w.record('persuade_fail', { npc: 'man' }); return { seq: say('man_stay_no') };
      }
      if (t === 'heng') return ex.handlers.tell.run(w, a);
      if (t === 'kang') return ex.handlers.story.run(w, a);
      return ex.handlers.talk.run(w, a);
    },
  });

  ex.define('doubt', {
    can: (w, a) => { const t = target(a); return t && isHere(t) ? true : 'r_noone'; },
    run: (w, a) => {
      const t = target(a); w.record('doubt', { npc: t });
      if (t === 'man') return { seq: say('man_doubt') };
      if (t === 'heng') return { seq: say('heng_tell_no') };
      if (t === 'kang') return { seq: say('kang_wine') };
      return { seq: say('sh_talk2') };
    },
  });
  ex.define('rude', {
    can: (w, a) => { const t = target(a); return t && isHere(t) ? true : 'r_noone'; },
    run: (w, a) => {
      const t = target(a); if (t !== 'shu') w.trust(t, -1); w.record('rude', { npc: t });
      return { seq: say({ man: 'man_rude', heng: 'heng_rude', kang: 'kang_rude', shu: 'sh_rule' }[t]) };
    },
  });

  const LOOK = { wheel: ['street', 'wheel_look'], stall: ['street', 'stall_look'], gate: ['street', 'gate_look'], hook: ['shop', 'hook_look'], desk: ['shop', 'desk_look'], frames: ['shop', 'frames_look'], lotus: ['market', 'lotus_look'], wine: ['market', 'wine_look'], pipa: ['market', 'pipa_look'], dance: ['street', 'z_dance'] };
  const PLACE_LOOK = { street: 'a02', shop: 'z_lane', market: 'z_west' };
  ex.define('look', {
    run: (w, a) => {
      const it = a.item || a.topic;
      if (it === 'note' && w.has('note')) return ex.handlers.read.run(w, a);
      if (it && w.has(it)) return { seq: [{ itemInfo: it }], cost: 0 };
      if (it && LOOK[it] && LOOK[it][0] === here()) {
        if (it === 'lotus' && w.flag('lotus_got')) return { seq: say('r_nothing') };
        w.record('look', { item: it });
        if (it === 'hook') w.flag('saw_hook', true);
        if (it === 'stall') w.flag('saw_stall', true);
        return { seq: say(LOOK[it][1]) };
      }
      if (a.place && PLACE_LOOK[a.place] && here() === 'street') return { seq: say(PLACE_LOOK[a.place]) };
      if (a.target && isHere(a.target)) return ex.handlers.talk.run(w, a);
      return { seq: say('r_nothing') };
    },
  });

  ex.define('open', {
    run: (w, a) => {
      const it = a.item || (here() === 'market' ? 'lotus' : w.has('lotus') ? 'lotus' : null);
      if (it === 'note') return ex.handlers.read.run(w, a);
      if (it !== 'lotus') return ex.handlers.look.run(w, a);
      const atKang = here() === 'market' && !w.flag('lotus_got');
      if (!atKang && !w.has('lotus')) return { seq: say('r_nothere') };
      if (w.flag('note_found')) return { seq: say(w.has('note') || !atKang ? 'r_already' : 'kang_note_had') };
      w.flag('note_found', true); w.record('note_found');
      if (atKang) {
        w.give('note'); w.record('note_given');
        return { seq: [...say('kang_look', 'kang_note_find', 'kang_note_give'), { card: 'note' }, { item: 'note' }] };
      }
      w.give('note'); return { seq: [...say('kang_note_find'), { card: 'note' }, { item: 'note' }] };
    },
  });

  ex.define('steal', {
    run: (w, a) => {
      const it = a.item || 'note';
      if (here() === 'market' && (it === 'note' || it === 'lotus') && !w.flag('note_found') && !w.flag('lotus_got')) {
        w.flag('note_found', true); w.give('note'); w.record('note_steal');
        return { seq: [...say('kang_note_find', 'sh_steal'), { card: 'note' }, { item: 'note' }] };
      }
      return { seq: say('sh_rule') };
    },
  });

  ex.define('take', {
    run: (w, a) => {
      const it = a.item;
      if (it && w.has(it)) return { seq: say('r_already') };
      if (here() === 'market' && it === 'note') return ex.handlers.open.run(w, { item: 'lotus' });
      if (here() === 'market' && it === 'lotus') {
        if (w.flag('lotus_got')) return { seq: say('r_already') };
        if (w.has('rabbit')) return ex.handlers.trade.run(w, a);
        if (w.s.seen.kang_ask_story) return ex.handlers.story.run(w, a);
        w.s.seen.kang_ask_story = true;
        return { seq: say('kang_ask_story') };
      }
      if (here() === 'street' && (it === 'stall' || it === 'horse')) return ex.handlers.buy.run(w, a);
      return { seq: say('r_cant') };
    },
  });

  // 灯谜：猜的过程在页面上（谜条、输入、揭下），规则只管奖赏与记录
  const riddleNext = () => [0, 1, 2].find(i => !(w.s.seen.riddleDone || []).includes(i));
  ex.define('riddle', {
    can: () => here() === 'street' ? true : 'r_nothere',
    run: () => {
      const k = riddleNext();
      if (k === undefined) return { seq: say('tan_done'), cost: 0 };
      const seq = [];
      if (!w.s.seen.tan_intro) { w.s.seen.tan_intro = true; seq.push(...say('tan_intro')); }
      seq.push({ riddle: k });
      return { seq, cost: 0 };
    },
  });
  const doneRiddle = (k) => { (w.s.seen.riddleDone || (w.s.seen.riddleDone = [])).push(k); };
  ex.define('riddle_solved', {
    run: (w, a) => {
      const k = a.k; doneRiddle(k); w.record('riddle', { k, solved: true });
      if (k === 0) { if (w.has('horse')) return { seq: say('tan_prize1b'), cost: 10 }; w.give('horse'); return { seq: [...say('tan_prize1'), { item: 'horse' }], cost: 10 }; }
      if (k === 2) { w.give('mitiao'); w.flag('riddle_gu', true); return { seq: [{ item: 'mitiao' }, ...changed(), ...say('sh_riddle')], cost: 10 }; }
      return { seq: [], cost: 10 };
    },
  });
  ex.define('riddle_giveup', {
    run: (w, a) => { doneRiddle(a.k); w.record('riddle', { k: a.k, solved: false }); return { seq: say(RIDDLE_GIVE[a.k]), cost: 10 }; },
  });

  ex.define('buy', {
    run: (w, a) => {
      if (here() === 'market') return { seq: say('kang_buy_no') };
      if (here() !== 'street') return { seq: say('heng_hi') };
      if (w.has('horse')) return { seq: say('r_already') };
      if (!w.has('coin')) return { seq: say('r_nohave') };
      w.drop('coin'); w.give('horse'); w.record('buy');
      return { seq: [...say('stall_buy'), { item: 'horse' }] };
    },
  });

  ex.define('read', {
    run: (w, a) => {
      if (w.has('note')) { w.record('read_note'); return { seq: readNoteTo('me') }; }
      if (w.has('reply')) return { seq: [{ reply: true }] };
      const it = a.item; if (it === 'stall' && here() === 'street') return ex.handlers.look.run(w, a);
      return { seq: say('r_nohave') };
    },
  });

  ex.define('light', {
    run: (w) => {
      const any = ['horse', 'rabbit', 'lotus', 'reply'].some(i => w.has(i));
      if (!any) return { seq: say('r_nohave') };
      w.flag('lit', true); w.record('light');
      return { seq: say('sh_light') };
    },
  });
  ex.define('dance', {
    run: (w) => {
      if (here() !== 'street') return { seq: say('r_nothere') };
      w.record('dance'); return { seq: [{ sfx: 'pluckRun' }, ...say('sh_dance')], cost: 20 };
    },
  });
  ex.define('drink', {
    run: (w) => {
      if (here() !== 'market') return { seq: say('r_nothere') };
      w.record('drink'); w.trust('kang', 1);
      return { seq: say(w.s.seen.drank ? 'kang_wine' : ((w.s.seen.drank = true), 'sh_drink')), cost: 10 };
    },
  });
  ex.define('wait', { run: () => ({ seq: say('sh_wait'), cost: 30 }) });
  ex.define('stay', { run: () => ({ seq: [...say('sh_stay_warn'), { choice: 'stay' }] }) });
  ex.define('stay_confirm', { run: (w) => { w.record('stay'); return { seq: [{ end: 'stay' }] }; } });
  ex.define('leave', { run: () => ({ seq: [...say('sh_leave'), { choice: 'leave' }] }) });
  ex.define('leave_confirm', { run: (w) => { w.record('leave'); return { seq: [{ end: 'leave' }] }; } });

  // 书里没有的事：说书人拦下来。世界的事实不因一句话而改变。
  ex.define('anachron', { run: (w) => { w.record('anachron'); return { seq: say('sh_anachron'), cost: 0 }; } });
  ex.define('harm', { run: (w) => { w.record('harm'); return { seq: say('sh_harm'), cost: 0 }; } });
  ex.define('rule', { run: () => ({ seq: say('sh_rule'), cost: 0 }) });
  ex.define('rule_anxi', { run: () => ({ seq: say(isHere('man') ? 'man_anxi_must' : 'sh_rule_anxi'), cost: 0 }) });
  ex.define('unknown', { run: (w) => { const k = w.s.seen.unk ? 'sh_unknown2' : 'sh_unknown'; w.s.seen.unk = !w.s.seen.unk; return { seq: say(k), cost: 0 }; } });
  return ex;
}

export const COST = { riddle: 0, riddle_solved: 10, riddle_giveup: 10, talk: 10, ask: 10, tell: 12, show: 8, give: 8, look: 5, take: 5, go: 0, help: 0, persuade: 12, doubt: 8, rude: 5, open: 10, read: 3, buy: 8, trade: 10, story: 0, light: 3, dance: 20, drink: 10, steal: 8, wait: 30, enterScene: 0, stay: 0, leave: 0, anachron: 0, harm: 0, rule: 0, rule_anxi: 0, unknown: 0 };

// ───────── 结局 ─────────
export function endingFor(w, type) {
  const late = w.time >= 25 * 60;
  if (type === 'meet') { const e = (w.log.find(x => x.type === 'heng_go') || {}); return { key: 'meet', lines: [e.late || late ? 'em1b' : 'em1', e.lotus ? 'em2a' : 'em2b', 'em3', 'em4', 'em5', 'em6', 'em7'], frame: ['fm1', 'fm2', 'fm3'] }; }
  if (type === 'door') return { key: 'door', lines: ['ed1', 'ed2', 'ed3', 'ed4', 'ed5', 'ed6'], frame: ['fd1'] };
  if (type === 'reply') return { key: 'reply', lines: ['er1', 'rp1', 'rp2', 'er3', 'er4', 'er5'], frame: ['fr1'] };
  if (type === 'stay') return { key: 'stay', lines: ['es1', 'es2'], frame: ['es3', 'es4', 'es5'] };
  if (type === 'leave') return { key: 'leave', lines: ['el1', 'eo1', 'eo2', 'eo3', 'eo4', 'eo5'], frame: ['eo_f'], outside: true };
  return { key: 'orig', lines: ['eo1', 'eo2', 'eo3', 'eo4', 'eo5'], frame: ['eo_f'] };
}

// ───────── 心思（软提示，只有文字） ─────────
export function thoughts(w) {
  const T = []; const f = (k) => w.flag(k); const add = (s) => T.push(s);
  if (w.has('reply')) add('这盏素纱灯，要在五更以前，交到书生手里。');
  if (w.has('note')) add('这张花笺，该交到谁的手里？');
  if (w.has('mitiao') && !f('riddle_heng')) add('谜条上是小满的字。阿蘅认得他的字。');
  if (w.has('lotus') && !f('heng_goes')) add('莲花灯回来了。它原本挂在哪儿？');
  if (geng(w.time).g >= 4) add('五更一到，晓鼓一响，驼队就走了。');
  if (!f('met_man')) add('灯轮底下那个一动不动的书生，像是在等人。');
  if (f('met_man') && !f('man_note')) add('他在等谁？她怎么会知道，他在这里等？');
  if (f('man_note') && !f('met_heng')) add('永兴坊那家灯坊，满长安都在点灯，只有它没有挂灯。');
  if (f('met_heng') && !f('heng_lotus')) add('阿蘅说她今年不想点灯。墙上那个空钩子，原来挂着什么？');
  if (f('heng_lotus') && !f('note_found') && !w.has('lotus')) add('莲花灯在西市的胡商那里。花笺，应该还在灯座里。');
  if (f('heng_lotus') && f('met_man') && !f('man_runs')) add('书生还不知道，她根本没看到那张花笺。');
  if (f('met_kang') && !f('lotus_got') && KNOWS_STORY(w)) add('康大说，酒不要钱，故事要钱。这个故事，我已经知道一大半了。');
  if (w.has('rabbit') && f('met_kang') && !f('lotus_got')) add('兔子灯，也许能换点什么。');
  if (f('met_man') && f('met_heng') && !w.has('note') && !w.has('reply') && w.npc('heng').trust < 2) add('空口白话，她不会信一个外人。也许该先帮她做点什么。');
  if (f('told_heng_no') && w.npc('heng').trust >= 2 && !w.has('reply')) add('现在，再跟她说一次，书生在灯轮底下等她。');
  return T.slice(0, 4);
}

// ───────── 话本：事实 → 片段 ─────────
const ev = (type, pred = () => true) => (e) => e.type === type && pred(e);
export function makeComposer(fragments) {
  return new ChronicleComposer({
    fragments,
    interludes: [
      // the composer hands over the previous event's hour; compare 更 rather than hours
      (e, lastH, ctx) => { const g = geng(e.t).g; if (lastH !== null && g > geng(lastH * 60).g && ctx.i < ctx.log.length - 1) return { 2: 'c_t2', 3: 'c_t3', 4: 'c_t4' }[g] || null; return null; },
    ],
    rules: [
      { id: 'o1', when: (e, c) => c.i === 0, frag: 'c_open', para: true },
      { id: 'o2', when: (e, c) => c.i === 0, frag: 'c_open2' },
      { id: 'st', when: ev('look', e => e.item === 'stall'), frag: 'c_stall', once: true },
      { id: 'buy', when: ev('buy'), frag: 'c_horse', once: true },
      { id: 'rd', when: ev('riddle', e => e.k === 2 && e.solved), frag: 'c_riddle', once: true },
      { id: 'rdh', when: ev('riddle_show'), frag: 'c_riddle_heng', once: true },
      { id: 'dance', when: ev('dance'), frag: 'c_dance', once: true },
      { id: 'wm', when: (e) => (e.type === 'talk' || e.type === 'ask') && e.npc === 'man', frag: 'c_wheel', para: true, once: true },
      { id: 'mn', when: ev('man_note'), frag: 'c_man_note', once: true },
      { id: 'ma', when: ev('man_anxi'), frag: 'c_man_anxi', once: true },
      { id: 'shop', when: ev('enter', e => e.scene === 'shop'), frag: 'c_shop', para: true, once: true },
      { id: 'hm', when: ev('heng_man'), frag: 'c_heng_man', once: true },
      { id: 'hl', when: ev('heng_lotus'), frag: 'c_heng_lotus', once: true },
      { id: 'hp', when: ev('help'), frag: 'c_help', once: true },
      { id: 'rb', when: ev('help'), frag: 'c_rabbit', once: true },
      { id: 'thn', when: ev('tell_heng_no'), frag: 'c_tell_heng_no', once: true },
      { id: 'rp', when: ev('reply'), frag: 'c_reply', once: true },
      { id: 'mk', when: ev('enter', e => e.scene === 'market'), frag: 'c_market', para: true, once: true },
      { id: 'km', when: ev('kang_man'), frag: 'c_kang_man', once: true },
      { id: 'kd', when: ev('kang_daughter'), frag: 'c_kang_daughter', once: true },
      { id: 'dk', when: ev('drink'), frag: 'c_drink', once: true },
      { id: 'nf', when: ev('note_given'), frag: 'c_note_found', once: true },
      { id: 'ng', when: ev('note_given'), frag: 'c_note_given', once: true },
      { id: 'ns', when: ev('note_steal'), frag: 'c_note_steal', once: true },
      { id: 'tr', when: ev('trade'), frag: 'c_trade', once: true },
      { id: 'sy', when: ev('story'), frag: 'c_story', once: true },
      { id: 'an', when: ev('anachron'), frag: 'c_anachron', once: true },
      { id: 'hm2', when: ev('harm'), frag: 'c_harm', once: true },
      { id: 'lh', when: ev('lotus_home'), frag: 'c_lotus_home', para: true, once: true },
      { id: 'nsh', when: ev('note_show'), frag: 'c_note_show', para: true, once: true },
      { id: 'hg', when: ev('heng_go'), frag: 'c_heng_go', once: true },
      { id: 'tm', when: ev('man_run'), frag: 'c_tell_man', para: true, once: true },
      { id: 'mr', when: ev('man_run'), frag: 'c_man_run', once: true },
      { id: 'rg', when: ev('reply_give'), frag: 'c_reply_give', para: true, once: true },
      { id: 'lv', when: ev('leave'), frag: 'c_leave', para: true, once: true },
      { id: 'sy2', when: ev('stay'), frag: 'c_stay', para: true, once: true },
      { id: 'none', whenState: (s, log) => { const e = log.find(x => x.type === 'ending'); const any = log.some(x => ['man_note', 'heng_lotus', 'note_given', 'note_steal', 'help', 'story', 'trade'].includes(x.type)); return !any && e && e.key === 'orig' ? 'c_none' : null; } },
      { id: 'end', whenState: (s, log) => { const e = log.find(x => x.type === 'ending'); return e ? e.lines.filter(id => !/^(el1|eo5|em5|fm|fd|fr|es3|eo_f)/.test(id)) : null; } },
      { id: 'poem', whenState: (s, log) => { const e = log.find(x => x.type === 'ending'); return e ? ['c_poem_' + (e.key === 'leave' ? 'orig' : e.key)] : null; } },
    ],
  });
}

// 底本上哪几句，已经被这一回改掉了（只看日志里真实发生的事，分享出去的话本也能算）
export function dibenCuts(log) {
  const has = (t, f) => log.some(e => e.type === t && (!f || f(e)));
  const end = (log.find(e => e.type === 'ending') || {}).key;
  const cuts = [];
  if (has('arrive')) cuts.push('reader');
  if (has('enter', e => e.scene === 'shop')) cuts.push('shop');
  if (has('enter', e => e.scene === 'market')) cuts.push('market');
  if (has('riddle', e => e.k === 2 && e.solved)) cuts.push('riddle');
  if (has('note_found') || has('note_steal') || has('lotus_home', e => e.note)) cuts.push('note');
  if (has('lotus_home')) cuts.push('lotus');
  if (has('heng_go') || has('reply') || has('note_show')) cuts.push('know');
  if (has('man_run')) cuts.push('door');
  if (has('reply')) cuts.push('word');
  if (end === 'meet') cuts.push('meet');
  if (end === 'stay') cuts.push('stay');
  return cuts;
}

// ───────── 活字题回目：字盘里有哪些字，哪些字能排在一起 ─────────
// 只依日志判定：字盘里每一块“事”，都是这一夜真发生过的；“人”和“事”配错了，就是编。
const HM_WHEN = {
  kan_look: () => true, kan_city: () => true,
  kan_riddle: (h) => h('riddle', e => e.solved), kan_strip: (h) => h('riddle', e => e.k === 2 && e.solved), kan_horse: (h) => h('buy'),
  kan_note: (h) => h('note_found') || h('note_steal'), kan_trade: (h) => h('trade'), kan_story: (h) => h('story'), kan_home: (h) => h('lotus_home'),
  kan_help: (h) => h('help'), kan_drink: (h) => h('drink'), kan_dance: (h) => h('dance'), kan_reply: (h) => h('reply_give'),
  kan_truth: (h) => h('tell', e => e.npc === 'man'), kan_light: (h) => h('light'), kan_stay: (h, end) => end === 'stay', kan_stay2: (h, end) => end === 'stay', kan_leave: (h, end) => end === 'leave',
  man_wait: () => true, man_anxi: () => true, man_alone: (h, end) => end === 'orig' || end === 'leave', man_door: (h, end) => end === 'door', man_reply: (h) => h('reply_give'), man_meet: (h, end) => end === 'meet',
  heng_dark: (h) => h('talk', e => e.npc === 'heng') || h('enter', e => e.scene === 'shop'), heng_go: (h) => h('heng_go'), heng_go2: (h) => h('heng_go'),
  heng_read: (h) => h('note_show') || h('lotus_home', e => e.note), heng_write: (h) => h('reply'), heng_rabbit: (h) => h('help'),
  kang_lotus: (h) => h('story'), kang_rabbit: (h) => h('trade'), kang_girl: (h) => h('kang_daughter'), kang_note: (h) => h('note_given'), kang_cup: (h) => h('drink'),
  tan_riddle: (h) => h('riddle'), tan_horse: (h) => h('buy'),
  shu_edit: () => true, shu_tell: () => true,
};
const HM_WHO_OF = { w_kan1: 'kan', w_kan2: 'kan', w_man: 'man', w_heng: 'heng', w_kang: 'kang', w_tan: 'tan', w_shu: 'shu' };
export const hmActor = (k) => k.startsWith('w_') ? HM_WHO_OF[k] : k.split('_')[1];
export function huimuTiles(log) {
  const h = (t, f) => log.some(e => e.type === t && (!f || f(e)));
  const end = (log.find(e => e.type === 'ending') || {}).key;
  const dos = Object.keys(HM_WHEN).filter(k => HM_WHEN[k](h, end)).map(k => 'd_' + k);
  const actors = new Set(dos.map(hmActor));
  const whos = Object.keys(HM_WHO_OF).filter(k => actors.has(HM_WHO_OF[k]));
  return { whos, dos };
}
// lines: [[人, 事], [人, 事]]（上句、下句）；tone: 事 → 'p' | 'z'
export function judgeHuimu(log, lines, tone) {
  const { whos, dos } = huimuTiles(log);
  const lie = lines.map(([w, d]) => !whos.includes(w) || !dos.includes(d) || hmActor(w) !== hmActor(d));
  if (lie.some(Boolean)) return { lie };
  const [a, b] = lines.map(([, d]) => tone(d));
  const same = hmActor(lines[0][0]) === hmActor(lines[1][0]);
  if (a === 'p' && b === 'z') return { lie, swap: true, same };
  return { lie, good: a === 'z' && b === 'p', same };
}
