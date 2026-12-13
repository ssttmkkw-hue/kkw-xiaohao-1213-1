// 雾港来信 — world rules. The executor here is the only thing allowed to change the world.
import { World, Executor } from '../../engine/state.js';
import { ChronicleComposer } from '../../engine/chronicle.js';
import { C } from './content.js';

export const START = 23 * 60 + 10;   // 23:10
export const TIDE = 27 * 60;         // 03:00 next day
export const fmtTime = (m) => { const h = Math.floor(m / 60) % 24, mm = m % 60; return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`; };

export const INITIAL = {
  time: START, place: 'street', x: 300,
  inv: ['letter'], flags: {}, seen: {},
  npcs: {
    lin: { trust: 1, knows: [], rem: false, loc: 'inn' },
    che: { trust: 0, knows: [], rem: false, loc: 'post' },
    zhou: { trust: 0, knows: [], rem: false, loc: 'pier' },
    wei: { visible: false },
    cat: { follow: false },
  },
  ending: null,
};

// ───────── scene layout (world units: px at 1x) ─────────
export const SCENES = {
  street: { w: 3400, indoor: false, spots: [
    { id: 'bell', x: 150, y: 0.62, verbs: ['look', 'take', 'ring'] },
    { id: 'zhou', x: 335, npc: true },
    { id: 'lin_pier', x: 430, npc: 'lin' },
    { id: 'che_pier', x: 250, npc: 'che' },
    { id: 'inn_door', x: 905, door: 'inn' },
    { id: 'cat', x: 1330, verbs: ['pet'] },
    { id: 'post_door', x: 1705, door: 'post' },
    { id: 'flagstone', x: 2965, verbs: ['look', 'take'] },
    { id: 'no7', x: 3050, door: 'lh' },
  ], zones: [
    { id: 'z_inn', x: 650 }, { id: 'z_cat', x: 1150 }, { id: 'z_post', x: 1480 }, { id: 'z_road', x: 2150 }, { id: 'z_lh', x: 2550 }, { id: 'z_no7', x: 2880 },
  ] },
  inn: { w: 1500, indoor: true, spots: [
    { id: 'exit', x: 110, door: 'street', at: 905 },
    { id: 'umbrella', x: 280, verbs: ['look', 'take'] },
    { id: 'cup', x: 560, verbs: ['look'] },
    { id: 'lin', x: 960, npc: true },
    { id: 'zhou_inn', x: 760, npc: 'zhou' },
    { id: 'radio', x: 1180, verbs: ['look'] },
    { id: 'stairs', x: 1380, verbs: ['rest'] },
  ] },
  post: { w: 1500, indoor: true, spots: [
    { id: 'exit', x: 110, door: 'street', at: 1705 },
    { id: 'wall', x: 380, verbs: ['look'] },
    { id: 'che', x: 700, npc: true },
    { id: 'ledger', x: 860, verbs: ['look', 'rub'] },
    { id: 'boat', x: 1060, verbs: ['look'] },
    { id: 'oil', x: 1340, verbs: ['look', 'take'] },
  ] },
  lh: { w: 1300, indoor: true, spots: [
    { id: 'exit', x: 110, door: 'street', at: 3050 },
    { id: 'desk', x: 430, verbs: ['look', 'read', 'take'] },
    { id: 'photo', x: 700, verbs: ['look'] },
    { id: 'stairs_up', x: 1120, door: 'lamp' },
  ] },
  lamp: { w: 1000, indoor: true, spots: [
    { id: 'stairs_down', x: 110, door: 'lh', at: 1120 },
    { id: 'lens', x: 500, verbs: ['look', 'light'] },
    { id: 'wei', x: 720, npc: true },
  ] },
};

export const LEXICON = {
  verbs: {
    go: { zh: ['去', '走到', '前往', '回到', '进入', '进去', '走进'], en: ['go', 'walk', 'head', 'enter', 'visit', 'return to'], prio: 1 },
    look: { zh: ['看', '查看', '调查', '观察', '检查', '研究', '打量', '端详', '找找'], en: ['look', 'examine', 'inspect', 'investigate', 'search', 'check', 'study'], prio: 1 },
    take: { zh: ['拿', '取', '捡', '带走', '拿走', '偷', '撬', '抽出'], en: ['take', 'pick up', 'grab', 'steal', 'lift', 'collect'], prio: 3 },
    give: { zh: ['给', '送', '交给', '递给', '还给', '送给'], en: ['give', 'hand', 'offer', 'return'], prio: 4 },
    show: { zh: ['出示', '展示', '亮出'], en: ['show'], prio: 5 },
    tell: { zh: ['告诉', '讲', '提起', '说起', '说出', '讲讲'], en: ['tell', 'mention', 'explain'], prio: 3 },
    ask: { zh: ['问', '打听', '请教', '询问'], en: ['ask', 'inquire', 'question'], prio: 3 },
    talk: { zh: ['聊', '交谈', '说话', '打招呼', '搭话', '找'], en: ['talk', 'speak', 'chat', 'greet', 'hello', 'hi'], prio: 1 },
    help: { zh: ['帮忙', '帮我', '帮帮', '拜托', '一起去'], en: ['help', 'ask her to', 'ask him to'], prio: 5 },
    persuade: { zh: ['说服', '劝', '别敲', '不要敲', '阻止', '求求', '不敲'], en: ['persuade', 'convince', 'beg', "don't ring", 'prevent', 'stop ringing'], prio: 6 },
    doubt: { zh: ['不信', '不相信', '怀疑', '试探', '骗人', '撒谎', '说谎'], en: ['doubt', "don't believe", 'lying', 'liar', 'test him', 'test her', 'suspicious'], prio: 6 },
    rude: { zh: ['滚', '闭嘴', '威胁', '少废话', '蠢'], en: ['shut up', 'threaten', 'idiot', 'stupid'], prio: 7 },
    open: { zh: ['拆', '拆开', '打开', '读信', '看信', '撕开'], en: ['open', 'unseal', 'tear open'], prio: 6 },
    read: { zh: ['读', '念', '翻'], en: ['read'], prio: 4 },
    light: { zh: ['点灯', '点亮', '点燃', '点火', '划火柴'], en: ['light', 'ignite', 'kindle', 'strike'], prio: 6 },
    ring: { zh: ['敲钟', '敲', '撞钟', '拉绳'], en: ['ring', 'toll'], prio: 5 },
    stay: { zh: ['留下', '住下', '不走了', '代替她', '替她', '留在', '生活'], en: ['stay', 'remain', 'take her place', 'instead of her', 'live here'], prio: 6 },
    rest: { zh: ['休息', '睡', '歇'], en: ['rest', 'sleep', 'nap'], prio: 4 },
    wait: { zh: ['等', '等待', '待一会'], en: ['wait'], prio: 2 },
    leave: { zh: ['离开', '放弃', '回城', '坐船走', '不管了', '回家'], en: ['leave', 'give up', 'go home', 'quit', 'depart'], prio: 5 },
    pet: { zh: ['摸', '抱', '逗', '喂'], en: ['pet', 'stroke', 'pat', 'feed'], prio: 5 },
    rub: { zh: ['拓印', '涂', '铅笔', '描'], en: ['rub', 'pencil', 'trace'], prio: 6 },
  },
  entities: {
    lin: { kind: 'person', zh: ['林婆', '婆婆', '林奶奶', '老板娘', '老太太'], en: ['granny lin', 'granny', 'lin', 'innkeeper', 'old woman'] },
    che: { kind: 'person', zh: ['阿澈', '邮差', '小伙子', '邮递员', '年轻人'], en: ['a-che', 'che', 'clerk', 'postman', 'young man'] },
    zhou: { kind: 'person', zh: ['老周', '周伯', '老人', '老头', '渔夫', '敲钟人', '老爷爷'], en: ['old zhou', 'zhou', 'old man', 'fisherman', 'bell-ringer'] },
    wei: { kind: 'person', zh: ['沈知微', '知微', '姑娘', '守灯人', '收件人'], en: ['shen zhiwei', 'zhiwei', 'shen', 'girl', 'keeper', 'addressee'] },
    cat: { kind: 'person', zh: ['黑猫', '猫', '小猫'], en: ['cat', 'kitty'] },
    letter: { kind: 'item', zh: ['信封', '信件', '那封信', '信'], en: ['letter', 'envelope'] },
    umbrella: { kind: 'item', zh: ['油纸伞', '雨伞', '伞'], en: ['umbrella'] },
    key: { kind: 'item', zh: ['钥匙'], en: ['key'] },
    oil: { kind: 'item', zh: ['灯油', '油桶', '油'], en: ['lamp oil', 'oil'] },
    matches: { kind: 'item', zh: ['火柴'], en: ['matches', 'match'] },
    clapper: { kind: 'item', zh: ['钟舌'], en: ['clapper'] },
    ledger: { kind: 'item', zh: ['账簿', '账本', '刮痕'], en: ['ledger', 'scrape'] },
    cup: { kind: 'item', zh: ['茶杯', '杯子', '那杯茶', '茶'], en: ['cup', 'tea'] },
    boat: { kind: 'item', zh: ['纸船'], en: ['paper boat', 'boats', 'boat'] },
    photo: { kind: 'item', zh: ['照片', '合影'], en: ['photo', 'photograph', 'picture'] },
    diary: { kind: 'item', zh: ['日志', '日记', '守灯日志'], en: ['diary', 'logbook', 'log'] },
    desk: { kind: 'item', zh: ['桌子', '书桌', '抽屉'], en: ['desk', 'drawer'] },
    flagstone: { kind: 'item', zh: ['地砖', '石板', '门前'], en: ['flagstone', 'stone', 'tile'] },
    radio: { kind: 'item', zh: ['收音机'], en: ['radio'] },
    wall: { kind: 'item', zh: ['墙', '死信', '退信'], en: ['wall'] },
    lens: { kind: 'item', zh: ['透镜', '灯座', '灯芯'], en: ['lens', 'wick', 'reservoir'] },
    orange: { kind: 'item', zh: ['橘子'], en: ['orange'] },
    pier: { kind: 'place', zh: ['码头', '栈桥'], en: ['pier', 'dock', 'harbor'] },
    inn: { kind: 'place', zh: ['旅馆', '客栈', '潮声'], en: ['inn', 'hotel', 'tidesound'] },
    post: { kind: 'place', zh: ['邮局'], en: ['post office'] },
    lh: { kind: 'place', zh: ['灯塔', '七号'], en: ['lighthouse', 'number seven', 'no. 7'] },
    lamp: { kind: 'place', zh: ['灯室', '塔顶', '楼上'], en: ['lamp room', 'top', 'upstairs'] },
    bell: { kind: 'topic', zh: ['雾钟', '钟声', '钟'], en: ['fog bell', 'bell'] },
    tide: { kind: 'topic', zh: ['涨潮', '大潮', '潮水', '几点', '时间'], en: ['tide', 'time'] },
  },
  patterns: [
    { re: /给.{0,8}看|让.{0,6}看看|出示/, verb: 'show' },
    { re: /show/i, verb: 'show' },
    { re: /(别|不要|不).{0,2}敲|don'?t ring|not ring|stop (the )?bell/i, verb: 'persuade' },
    { re: /(让|请|拜托).{0,6}(去|帮|跟)|ask (her|him|granny|lin|a-?che|che) to/i, verb: 'help' },
    { re: /(拆|打开|撕开).{0,3}信|open (the )?(letter|envelope)/i, verb: 'open' },
  ],
};

// ───────── derived state helpers ─────────
export const R = (w) => ['lin', 'che', 'zhou'].filter(n => w.npc(n).rem).length + (w.flag('opened') ? 1 : 0);
export const bellSilenced = (w) => !!(w.flag('persuaded') || w.flag('clapper') || w.flag('lin_at_pier') || w.flag('che_at_pier'));

export function zhouLoc(w) {
  if (w.s.ending) return 'pier';
  if (w.flag('persuaded') || w.npc('zhou').rem) return 'pier';
  if (w.flag('lin_at_pier') || w.flag('che_at_pier')) return 'pier';
  if (w.time >= 25 * 60 + 30 && w.time < 26 * 60 + 10) return 'inn';
  return 'pier';
}
export function npcPlace(w, id) {
  if (id === 'zhou') return zhouLoc(w) === 'pier' ? 'street' : 'inn';
  if (id === 'lin') return w.npc('lin').loc === 'pier' ? 'street' : 'inn';
  if (id === 'che') return w.npc('che').loc === 'pier' ? 'street' : 'post';
  if (id === 'wei') return w.npc('wei').visible ? 'lamp' : null;
  if (id === 'cat') return w.npc('cat').follow ? w.s.place : 'street';
  return null;
}
export function present(w) {
  return ['lin', 'che', 'zhou', 'wei'].filter(id => npcPlace(w, id) === w.s.place);
}

// ───────── executor ─────────
// Handlers return {seq:[steps], cost}. Steps: {say:id} | {fx:'remember',npc} | {item:id} | {sfx} | {choice:{...}} | {letter:true} | {rub:true} | {goto:scene} | {end:type}
const say = (...ids) => ids.map(id => ({ say: id }));

export function makeWorld() { return new World(INITIAL, { key: 'fogharbor', version: 3 }); }

export function makeExecutor(w) {
  const ex = new Executor(w);
  const here = () => w.s.place;
  const isHere = (npc) => present(w).includes(npc);
  const target = (a) => a.target || a._focus || (present(w).length === 1 ? present(w)[0] : null);

  // ---- remember checks (the core rule of the world) ----
  const remember = (npc) => {
    const n = w.npc(npc); if (n.rem) return [];
    n.rem = true; w.record('remember', { npc });
    const seq = [];
    if (npc === 'lin') { seq.push(...say('lin_rem_n', 'lin_rem'), { fx: 'remember', npc }); if (!w.has('key')) { seq.push({ say: 'lin_key' }, { item: 'key' }); w.give('key'); w.record('key_lin'); } }
    if (npc === 'che') { seq.push(...say('che_rem_n', 'che_rem'), { fx: 'remember', npc }, { say: 'che_give_oil' }); if (!w.has('oil')) { w.give('oil'); seq.push({ item: 'oil' }); w.record('oil', { how: 'given' }); } w.flag('che_told_key', true); }
    if (npc === 'zhou') { seq.push(...say('zhou_rem'), { fx: 'remember', npc }); if (!w.flag('persuaded') && !w.flag('clapper')) { w.flag('persuaded', true); w.record('persuaded'); seq.push(...say('zhou_yes_n', 'zhou_yes')); } }
    updateWei(seq);
    return seq;
  };
  const updateWei = (seq) => {
    const v = R(w) >= 2;
    if (v && !w.npc('wei').visible) { w.npc('wei').visible = true; w.record('wei_free'); seq.push({ fx: 'motif' }); }
  };
  const linCheck = () => { const n = w.npc('lin'); if (n.knows.includes('name') && (n.knows.includes('umb') || w.has('umbrella'))) return remember('lin'); return []; };
  const zhouCheck = () => {
    const n = w.npc('zhou');
    if (n.knows.includes('name') && (w.flag('lin_at_pier') || w.flag('che_at_pier') || (w.flag('zhou_guilt') && R(w) >= 2))) return remember('zhou');
    return [];
  };
  const cheCheck = () => { const n = w.npc('che'); if (w.flag('ledger_name') && n.trust >= 1 && isHere('che')) { n.knows.includes('name') || n.knows.push('name'); return remember('che'); } return []; };

  // ---- verbs ----
  ex.define('go', {
    can: (w, a) => a.place || a.scene ? true : 'r_unknown',
    run: (w, a) => {
      const map = { pier: ['street', 300], inn: ['inn', null], post: ['post', null], lh: ['lh', null], lamp: ['lamp', null], street: ['street', null] };
      let [scene, x] = a.scene ? [a.scene, a.x] : (map[a.place] || []);
      if (!scene) return { seq: say('r_unknown') };
      if (scene === 'lh' && !w.flag('lh_open')) {
        if (!w.has('key')) return { seq: [{ walk: 3050 }, ...say('lh_locked')], cost: 3 };
        w.flag('lh_open', true); w.record('lh_open');
        return { seq: [{ walk: 3050 }, { sfx: 'door' }, { goto: 'lh' }, ...say('lh_enter')], cost: 5 };
      }
      if (scene === 'lamp' && w.s.place !== 'lh' && w.s.place !== 'lamp') return { seq: say('r_cant') };
      if (scene === w.s.place) return { seq: x ? [{ walk: x }] : [] , cost: 1 };
      return { seq: [{ goto: scene, x }], cost: 5 };
    },
  });

  ex.define('enterScene', { // called by main after a scene change; first-visit narration
    run: (w, a) => {
      const seq = [];
      const first = !w.s.seen['enter_' + a.scene]; w.s.seen['enter_' + a.scene] = true;
      if (first) w.record('enter', { scene: a.scene });
      if (a.scene === 'inn') {
        if (first) seq.push({ sfx: 'chime' });
        if (!isHere('lin')) seq.push(...say('lin_away'));
        else if (first) { seq.push(...say('lin_hi')); w.flag('met_lin', true); }
      }
      if (a.scene === 'post') {
        if (!isHere('che')) seq.push(...say('che_away'));
        else if (first) { seq.push(...say('che_hi')); w.flag('met_che', true); }
      }
      if (a.scene === 'lh' && first && !w.npc('wei').visible) seq.push({ delay: 2500 }, ...say('lh_steps'));
      if (a.scene === 'lamp') {
        if (first) seq.push(...say('lr_enter'));
        if (w.npc('wei').visible && !w.flag('met_wei')) { w.flag('met_wei', true); w.record('wei'); seq.push({ fx: 'wei' }, ...say('w_appear', 'w01', 'w02')); }
        else if (!w.npc('wei').visible && w.npc('cat').follow && !w.s.seen.lr_cat) { w.s.seen.lr_cat = true; seq.push(...say('lr_cat')); }
      }
      return { seq, cost: 0 };
    },
  });

  ex.define('talk', {
    can: (w, a) => { const t = target(a); if (t === 'cat') return true; return t && isHere(t) ? true : 'r_noone'; },
    run: (w, a) => {
      const t = target(a);
      if (t === 'cat') return ex.handlers.pet.run(w, a);
      w.record('talk', { npc: t });
      if (t === 'zhou') {
        if (w.flag('clapper') && !w.flag('zhou_angry')) { w.flag('zhou_angry', true); w.trust('zhou', -2); return { seq: say('zhou_angry') }; }
        if (zhouLoc(w) === 'inn') return { seq: say('zhou_inn') };
        if (!w.flag('met_zhou')) { w.flag('met_zhou', true); return { seq: say('zhou_hi') }; }
        if (w.flag('lin_at_pier') && !w.s.seen.zfl) { w.s.seen.zfl = true; return { seq: [...say('zhou_from_lin'), ...zhouCheck()] }; }
        if (w.flag('che_at_pier') && !w.s.seen.zfc) { w.s.seen.zfc = true; return { seq: [...say('zhou_from_che'), ...zhouCheck()] }; }
        return { seq: say(w.npc('zhou').rem ? 'zhou_rem' : 'zhou_tide') };
      }
      if (t === 'lin') {
        if (!w.flag('met_lin')) { w.flag('met_lin', true); return { seq: say('lin_hi') }; }
        if (w.npc('lin').rem && !w.has('orange') && !w.s.seen.orange) { w.s.seen.orange = true; w.give('orange'); return { seq: [...say('lin_orange'), { item: 'orange' }] }; }
        return { seq: say(w.npc('lin').rem ? 'lin_stay' : (w.s.seen.lin_cup_said ? 'lin_bell' : ((w.s.seen.lin_cup_said = true), 'lin_cup'))) };
      }
      if (t === 'che') {
        if (!w.flag('met_che')) { w.flag('met_che', true); return { seq: say('che_hi') }; }
        if (w.npc('che').rem) return { seq: say('che_rem') };
        return { seq: say(w.npc('che').trust >= 1 ? 'che_oil' : 'che_hi') };
      }
      if (t === 'wei') {
        if (w.has('letter') || w.has('letter_open')) return ex.handlers.give.run(w, { ...a, target: 'wei', item: w.has('letter') ? 'letter' : 'letter_open' });
        if (!w.has('oil') || !w.has('matches')) return { seq: say('w_need') };
        return { seq: say('w_talk') };
      }
      return { seq: say('r_noone') };
    },
  });

  const TOPIC_ALIASES = { wei: 'zhiwei', zhiwei: 'zhiwei', letter: 'zhiwei', lh: 'lighthouse', lamp: 'lighthouse', key: 'lighthouse', ledger: 'oil' };
  ex.define('ask', {
    can: (w, a) => { const t = target(a); return t && isHere(t) ? true : 'r_noone'; },
    run: (w, a) => {
      const t = target(a); const topic = TOPIC_ALIASES[a.topic || a.item] || a.topic || a.item || 'zhiwei';
      w.record('ask', { npc: t, topic });
      if (t === 'zhou') {
        if (zhouLoc(w) === 'inn') return { seq: say('zhou_inn') };
        if (topic === 'bell') return { seq: say('zhou_bell') };
        if (topic === 'tide') return { seq: say('zhou_tide') };
        if (topic === 'lighthouse') return { seq: say('zhou_lh') };
        if (topic === 'zhiwei') { w.learn('zhou', 'name'); const s = zhouCheck(); return { seq: s.length ? s : say('zhou_wei', 'zhou_wei_n') }; }
        return { seq: say('zhou_wei_n') };
      }
      if (t === 'lin') {
        if (topic === 'cup') return { seq: say('lin_cup') };
        if (topic === 'bell' || topic === 'tide') return { seq: say('lin_bell') };
        if (topic === 'lighthouse') { w.flag('key_hint', true); return { seq: say('lin_lh') }; }
        if (topic === 'umbrella') { w.learn('lin', 'umb'); return { seq: [...say('lin_umb'), ...linCheck()] }; }
        if (topic === 'zhiwei') { const first = w.learn('lin', 'name'); if (first) w.record('lin_name'); const s = linCheck(); return { seq: s.length ? (first ? [...say('lin_letter'), ...s] : s) : say(w.npc('lin').rem ? 'lin_rem' : 'lin_letter') }; }
        return { seq: say('lin_cup') };
      }
      if (t === 'che') {
        const n = w.npc('che');
        if (topic === 'bell' || topic === 'tide') return { seq: say('che_bell') };
        if (topic === 'boat') { w.record('boat'); return { seq: say('che_boat') }; }
        if (topic === 'oil' || topic === 'lighthouse') { if (n.trust < 1) return { seq: say('che_ledger_no') }; w.flag('ledger_hint', true); return { seq: say('che_oil') }; }
        if (topic === 'zhiwei') { w.learn('che', 'name'); if (n.trust < 1) return { seq: say('che_wei_lo') }; w.flag('ledger_hint', true); w.record('che_oil'); return { seq: [...say('che_wei_hi'), ...cheCheck()] }; }
        return { seq: say(n.trust >= 1 ? 'che_oil' : 'che_hi') };
      }
      if (t === 'wei') return { seq: say('w_talk') };
      return { seq: say('r_noone') };
    },
  });

  ex.define('tell', { // telling someone about Zhiwei is the main way memory spreads
    can: (w, a) => ex.handlers.ask.can(w, a),
    run: (w, a) => ex.handlers.ask.run(w, { ...a, topic: a.topic || 'zhiwei' }),
  });

  ex.define('show', {
    can: (w, a) => {
      const it = a.item || 'letter';
      if (it === 'ledger') return w.flag('ledger_name') ? (target(a) && isHere(target(a)) ? true : 'r_noone') : 'r_nohave';
      if (!w.has(it) && !(it === 'letter' && w.has('letter_open'))) return 'r_nohave';
      const t = target(a); return t && isHere(t) ? true : 'r_noone';
    },
    run: (w, a) => {
      const t = target(a); const it = a.item || 'letter';
      w.record('show', { npc: t, item: it });
      if (it === 'letter' || it === 'letter_open') {
        if (t === 'zhou') { w.learn('zhou', 'name'); const s = zhouCheck(); return { seq: s.length ? s : say('zhou_letter') }; }
        if (t === 'lin') { const first = w.learn('lin', 'name'); if (first) w.record('lin_name'); const s = linCheck(); return { seq: first ? [...say('lin_letter'), ...s] : (s.length ? s : say('lin_letter')) }; }
        if (t === 'che') {
          const n = w.npc('che'); w.learn('che', 'name');
          if (!w.flag('che_slip')) { w.flag('che_slip', true); n.trust = Math.max(n.trust, 1) + (n.trust >= 1 ? 1 : 0); w.record('che_slip'); return { seq: [...say('che_slip_n', 'che_slip'), ...cheCheck()] }; }
          return { seq: cheCheck().length ? cheCheck() : say('che_wei_hi') };
        }
        if (t === 'wei') return ex.handlers.give.run(w, { ...a, item: w.has('letter') ? 'letter' : 'letter_open' });
      }
      if (it === 'umbrella') {
        if (t === 'lin') { w.learn('lin', 'umb'); const s = linCheck(); return { seq: s.length ? s : say('lin_umb') }; }
        if (t === 'zhou') { const s = zhouCheck(); return { seq: s.length ? s : say('zhou_wei_n') }; }
        return { seq: say('r_nothing') };
      }
      if (it === 'ledger' && t === 'che') { const s = cheCheck(); return { seq: s.length ? s : say('che_doubt') }; }
      if (it === 'clapper' && t === 'zhou') return ex.handlers.talk.run(w, { target: 'zhou' });
      return { seq: say('r_nothing') };
    },
  });

  ex.define('give', {
    can: (w, a) => ex.handlers.show.can(w, a),
    run: (w, a) => {
      const t = target(a); const it = a.item || 'letter';
      if (it === 'letter' || it === 'letter_open') {
        if (t !== 'wei') return { seq: say('r_letter_only') };
        if (w.flag('delivered')) return { seq: say('w_need') };
        w.flag('delivered', true); w.record('delivered', { opened: it === 'letter_open' });
        const seq = say(it === 'letter_open' ? 'w_letter_open' : 'w_letter');
        if (!w.has('oil') || !w.has('matches')) seq.push(...say('w_need'));
        return { seq };
      }
      if (it === 'umbrella' && t === 'lin') { w.drop('umbrella'); w.learn('lin', 'umb'); w.record('give', { npc: t, item: it }); const s = linCheck(); return { seq: s.length ? s : say('lin_umb') }; }
      if (it === 'orange' && t) { w.drop('orange'); w.record('give', { npc: t, item: it }); w.trust(t, 1); return { seq: say(t === 'zhou' ? 'zhou_wei_n' : 'r_nothing') }; }
      return ex.handlers.show.run(w, a);
    },
  });

  ex.define('help', {
    can: (w, a) => { const t = target(a); return t && isHere(t) ? true : 'r_noone'; },
    run: (w, a) => {
      const t = target(a);
      if (t === 'zhou') return ex.handlers.persuade.run(w, a);
      if (t === 'lin') {
        if (!w.npc('lin').rem) return { seq: say('lin_help_no') };
        if (w.flag('lin_at_pier')) return { seq: say('r_already') };
        w.flag('lin_at_pier', true); w.npc('lin').loc = 'pier'; w.record('lin_help');
        return { seq: [...say('lin_help'), { npcLeave: 'lin' }] };
      }
      if (t === 'che') {
        if (!w.npc('che').rem) return { seq: say('che_help_no') };
        if (w.flag('che_at_pier')) return { seq: say('r_already') };
        w.flag('che_at_pier', true); w.npc('che').loc = 'pier'; w.record('che_help');
        return { seq: [...say('che_help'), { npcLeave: 'che' }] };
      }
      if (t === 'wei') return { seq: say('w_need') };
      return { seq: say('r_noone') };
    },
  });

  ex.define('persuade', {
    can: (w, a) => { const t = target(a) || (isHere('zhou') ? 'zhou' : null); return t && isHere(t) ? true : 'r_noone'; },
    run: (w, a) => {
      const t = target(a) || 'zhou';
      if (t !== 'zhou') return ex.handlers.help.run(w, { ...a, target: t });
      if (zhouLoc(w) === 'inn') return { seq: say('zhou_inn') };
      if (w.flag('persuaded')) return { seq: say('r_already') };
      const z = w.npc('zhou');
      if (z.rem || w.flag('lin_at_pier') || w.flag('che_at_pier') || (z.trust >= 2 && w.flag('zhou_guilt') && R(w) >= 1)) {
        w.flag('persuaded', true); w.record('persuaded');
        return { seq: [...say('zhou_yes_n', 'zhou_yes'), ...zhouCheck()] };
      }
      w.record('persuade_fail');
      return { seq: say('zhou_no') };
    },
  });

  ex.define('doubt', {
    can: (w, a) => { const t = target(a); return t && isHere(t) ? true : 'r_noone'; },
    run: (w, a) => {
      const t = target(a); w.record('doubt', { npc: t });
      if (t === 'zhou') { if (!w.flag('zhou_guilt')) { w.flag('zhou_guilt', true); w.trust('zhou', 1); } return { seq: [...say('zhou_doubt'), ...zhouCheck()] }; }
      if (t === 'lin') return { seq: say('lin_doubt') };
      if (t === 'che') { w.flag('che_doubted', true); w.flag('ledger_hint', true); return { seq: say('che_doubt') }; }
      return { seq: say('r_nothing') };
    },
  });

  ex.define('rude', {
    can: (w, a) => { const t = target(a); return t && isHere(t) ? true : 'r_noone'; },
    run: (w, a) => {
      const t = target(a); w.trust(t, -1); w.record('rude', { npc: t });
      return { seq: say(t === 'che' ? 'che_rude' : t === 'zhou' ? 'zhou_no' : t === 'lin' ? 'lin_doubt' : 'r_cant') };
    },
  });

  const LOOK = { bell: 'bell_look', cup: 'inn_cups', umbrella: 'inn_umb', radio: 'inn_radio', wall: 'post_wall', boat: 'post_boats', ledger: 'post_ledger', oil: 'post_oil', flagstone: 'flag_look', desk: 'lh_desk', photo: 'lh_photo', diary: 'lh_diary', lens: 'lr_enter' };
  const SPOT_SCENE = { bell: 'street', cup: 'inn', umbrella: 'inn', radio: 'inn', wall: 'post', boat: 'post', ledger: 'post', oil: 'post', flagstone: 'street', desk: 'lh', photo: 'lh', diary: 'lh', lens: 'lamp' };
  const PLACE_LOOK = { inn: 'z_inn', post: 'z_post', lh: 'z_lh', pier: 'a01', street: 'z_road' };
  ex.define('look', {
    run: (w, a) => {
      const it = a.item || a.topic;
      if (it === 'letter' || it === 'letter_open') { if (w.flag('opened')) return { seq: [{ letter: true }] }; return { seq: say('p04') }; }
      if (it && LOOK[it] && SPOT_SCENE[it] === here()) {
        if (it === 'umbrella' && w.has('umbrella')) return { seq: say('inn_umb_take') };
        if (it === 'umbrella' && w.flag('umb_gone')) return { seq: say('r_nothing') };
        w.record('look', { item: it });
        if (it === 'umbrella') w.flag('saw_umb', true);
        if (it === 'ledger') w.flag('ledger_hint', true);
        if (it === 'diary') w.record('diary');
        if (it === 'photo') w.record('photo');
        if (it === 'ledger' && !w.flag('ledger_name')) return { seq: say('post_ledger') };
        if (it === 'ledger') return { seq: say('post_rubbed') };
        return { seq: say(LOOK[it]) };
      }
      if (it && w.has(it)) return { seq: [{ itemInfo: it }], cost: 0 };
      if (a.place && PLACE_LOOK[a.place] && here() === 'street') return { seq: say(PLACE_LOOK[a.place]) };
      if (a.target && isHere(a.target)) return ex.handlers.talk.run(w, a);
      return { seq: say('r_nothing') };
    },
  });

  ex.define('read', {
    run: (w, a) => {
      const it = a.item || (here() === 'lh' ? 'diary' : 'letter');
      if (it === 'diary' || (it === 'desk')) return ex.handlers.look.run(w, { item: 'diary' });
      if (it === 'ledger') return ex.handlers.look.run(w, { item: 'ledger' });
      if (it === 'letter' || it === 'letter_open') return w.flag('opened') ? { seq: [{ letter: true }] } : ex.handlers.open.run(w, { item: 'letter' });
      return ex.handlers.look.run(w, a);
    },
  });

  ex.define('open', {
    can: (w, a) => (w.has('letter') || w.has('letter_open')) ? true : 'r_nohave',
    run: (w, a) => {
      if (a.item && !['letter', 'letter_open'].includes(a.item) && a.item !== undefined) return ex.handlers.look.run(w, a);
      if (w.flag('opened')) return { seq: [{ letter: true }] };
      if (w.flag('delivered')) return { seq: say('r_letter_only') };
      return { seq: [...say('open_ask'), { choice: 'open_letter' }] };
    },
  });
  ex.define('open_confirm', {
    run: (w) => {
      w.flag('opened', true); w.drop('letter'); w.give('letter_open'); w.record('open_letter');
      const seq = [{ sfx: 'paper' }, { letter: true }, ...say('lt_after')];
      // reading the letter makes *you* someone who remembers her
      const s = []; updateWei(s); seq.push(...s, ...zhouCheck());
      return { seq, cost: 4 };
    },
  });

  ex.define('take', {
    run: (w, a) => {
      const it = a.item;
      if (it && w.has(it)) return { seq: say('r_already') };
      if (it === 'umbrella' && here() === 'inn') {
        if (w.flag('umb_gone')) return { seq: say('r_nothing') };
        w.give('umbrella'); w.flag('umb_gone', true); w.flag('saw_umb', true); w.record('take', { item: 'umbrella' });
        return { seq: [...say('inn_umb_take'), { item: 'umbrella' }, ...(isHere('lin') ? linCheck() : [])] };
      }
      if (it === 'oil' && here() === 'post') {
        if (w.npc('che').rem || (w.npc('che').trust >= 3)) { w.give('oil'); w.record('oil', { how: 'given' }); return { seq: [...say('post_oil_take'), { item: 'oil' }] }; }
        if (!isHere('che')) { w.give('oil'); w.record('oil', { how: 'stolen' }); return { seq: [...say('post_oil_steal'), { item: 'oil' }] }; }
        w.trust('che', -1); return { seq: say('che_no_oil') };
      }
      if ((it === 'clapper' || it === 'bell') && here() === 'street') {
        if (zhouLoc(w) === 'pier') return { seq: say('bell_watched') };
        if (w.flag('clapper')) return { seq: say('r_already') };
        w.flag('clapper', true); w.give('clapper'); w.record('clapper');
        return { seq: [...say('bell_take'), { item: 'clapper' }] };
      }
      if ((it === 'key' || it === 'flagstone') && here() === 'street') {
        if (w.flag('flag_key')) return { seq: say('r_nothing') };
        w.flag('flag_key', true); w.give('key'); w.record('key_flag');
        return { seq: [...say('flag_key'), { item: 'key' }] };
      }
      if ((it === 'matches' || it === 'desk') && here() === 'lh') {
        w.give('matches'); w.record('take', { item: 'matches' });
        return { seq: [...say('lh_matches'), { item: 'matches' }] };
      }
      return { seq: say('r_nothere') };
    },
  });

  ex.define('rub', {
    can: (w) => here() === 'post' ? true : 'r_nothere',
    run: (w) => {
      if (w.flag('ledger_name')) return { seq: say('post_rubbed', ...[]).concat(cheCheck()) };
      if (isHere('che') && w.npc('che').trust < 1 && !w.flag('che_doubted')) return { seq: say('che_ledger_no') };
      return { seq: [{ rub: true }] };
    },
  });
  ex.define('rub_done', {
    run: (w) => { w.flag('ledger_name', true); w.record('rub'); return { seq: [...say('post_rubbed'), ...cheCheck()], cost: 3 }; },
  });

  ex.define('ring', {
    run: (w) => ({ seq: say(here() === 'street' && zhouLoc(w) === 'pier' ? 'bell_watched' : 'bell_nope') }),
  });

  ex.define('light', {
    can: (w) => here() === 'lamp' ? true : 'r_cant',
    run: (w) => {
      if (!w.has('oil')) return { seq: say('lr_no_oil') };
      if (!w.has('matches')) return { seq: say('lr_no_fire') };
      if (!w.npc('wei').visible) { w.record('wind'); return { seq: say('lr_wind') }; }
      w.record('lit');
      return { seq: [...say('w_light'), { end: 'light' }], cost: 5 };
    },
  });

  ex.define('stay', {
    run: (w) => {
      if (here() === 'lamp' && w.npc('wei').visible) return { seq: [...say('w_stay_warn'), { choice: 'stay' }] };
      if (here() === 'inn' && isHere('lin')) return ex.handlers.rest.run(w);
      return { seq: say('r_stay_no') };
    },
  });
  ex.define('stay_confirm', { run: (w) => { w.record('stayed'); return { seq: [{ end: 'stay' }] }; } });

  ex.define('rest', {
    run: (w) => {
      if (here() !== 'inn') return { seq: say('r_wait'), cost: 20 };
      w.record('rest');
      return { seq: [...(isHere('lin') ? say('lin_stay') : []), { fade: true }, ...say('inn_rest')], cost: 50 };
    },
  });
  ex.define('wait', { run: () => ({ seq: say('r_wait'), cost: 20 }) });
  ex.define('leave', { run: (w) => { w.flag('left', true); w.record('leave'); return { seq: [...say('r_leave'), { end: 'tide' }] }; } });
  ex.define('pet', {
    run: (w) => {
      if (here() !== 'street' && !w.npc('cat').follow) return { seq: say('r_nothere') };
      if (w.npc('cat').follow) return { seq: [{ sfx: 'meow' }] , cost: 0 };
      w.npc('cat').follow = true; w.record('cat');
      return { seq: [{ sfx: 'meow' }, ...say('cat_pet')] };
    },
  });
  ex.define('unknown', { run: () => ({ seq: say('r_unknown'), cost: 0 }) });
  return ex;
}

export const COST = { talk: 4, ask: 4, tell: 4, show: 3, give: 3, look: 2, take: 2, go: 0, help: 5, persuade: 5, doubt: 4, rude: 3, open: 0, read: 2, light: 0, ring: 1, rest: 50, wait: 20, pet: 1, rub: 0, enterScene: 0 };

// ───────── endings ─────────
export function endingSequence(w, type) {
  const rem = R(w), bs = bellSilenced(w);
  if (type === 'light') return { key: 'light', title: { zh: '灯亮了', en: 'The Light' }, lines: ['eL1', 'eL2', 'eL3', bs ? 'eL4a' : 'eL4b', w.flag('opened') ? 'eL5o' : 'eL5', 'eL6'] };
  if (type === 'stay') return { key: 'stay', title: { zh: '留下的人', en: 'The One Who Stayed' }, lines: ['eS1', 'eS3', 'eS4', 'eS5', 'eS6'] };
  if (bs) return { key: 'quiet', title: { zh: '没有响的钟', en: 'The Bell That Did Not Ring' }, lines: ['eQ1', w.flag('clapper') && !w.flag('persuaded') ? 'eQ2b' : 'eQ2a', 'eQ3', rem >= 1 ? 'eQ4a' : 'eQ4b', 'eQ5'] };
  return { key: 'ferry', title: { zh: '渡船', en: 'The Morning Ferry' }, lines: ['eF1', 'eF2', ...(rem >= 1 ? ['eF3'] : []), 'eF4'] };
}

// ───────── thoughts (soft hints, text only) ─────────
export function thoughts(w) {
  const T = []; const n = (k) => w.npc(k); const add = (zh, en) => T.push({ zh, en });
  if (w.time >= 26 * 60 + 30) add('快三点了。钟声响之前，我还能做什么？', 'It’s nearly three. What can I still do before the bell?');
  if (!w.flag('met_zhou') && !w.flag('met_lin')) add('码头上那个补网的老人，也许知道些什么。', 'The old man mending nets on the pier might know something.');
  if (n('lin').knows.includes('name') && !n('lin').rem && !w.flag('saw_umb')) add('林婆念那个名字的时候，像在尝一样东西。也许她需要一件认得出来的旧物。', 'Granny Lin said the name as if tasting it. Perhaps she needs some old thing she would recognise.');
  if (w.flag('saw_umb') && !n('lin').rem) add('伞柄上那个“微”字……林婆会认得吗？', 'The 微 on the umbrella handle… would Granny Lin know it?');
  if (w.flag('met_che') && n('che').trust < 1) add('阿澈不信外乡人。可信封背面那张退信单上，是他的字。', 'A-Che doesn’t trust strangers. But the return slip on the back of the envelope is in his handwriting.');
  if (w.flag('ledger_hint') && !w.flag('ledger_name')) add('刀片刮掉的是墨，刮不掉笔压出来的印子。', 'A blade can scrape away ink, but not the groove the pen pressed into the paper.');
  if (w.flag('ledger_name') && !n('che').rem) add('那个名字已经回到了纸上。要让阿澈亲眼看见。', 'The name is back on the page. A-Che needs to see it for himself.');
  if ((n('lin').rem || n('che').rem) && !w.flag('persuaded') && !w.flag('lin_at_pier') && !w.flag('che_at_pier')) add('老周三点要敲钟。一个想起她的人，也许能说动他。', 'Old Zhou will ring the bell at three. Someone who remembers her might change his mind.');
  if (!w.has('key') && w.s.seen.enter_street !== undefined) add('七号门前那块干净的地砖，像是每天都有人站在那里。', 'That clean flagstone outside number seven, as if someone stands there every day.');
  if (R(w) < 2) add('要有几个人记得她，她才会重新出现？', 'How many people must remember her before she can come back?');
  if (!w.flag('opened') && R(w) === 1) add('我口袋里那封信……我从来没有拆过别人的信。', 'The letter in my pocket… I have never opened anyone else’s letter.');
  if (n('wei').visible && !w.has('oil')) add('灯油，在邮局的库房里。', 'The lamp oil is in the post office storeroom.');
  if (n('wei').visible && !w.has('matches')) add('火柴，也许在她楼下的抽屉里。', 'Matches—perhaps in her drawer downstairs.');
  if (n('wei').visible && w.has('oil') && w.has('matches')) add('塔顶的灯，在等两个人。', 'The lamp at the top of the tower is waiting for two people.');
  return T.slice(0, 4);
}

// ───────── chronicle rules: facts → fragments ─────────
const ev = (type, pred = () => true) => (e) => e.type === type && pred(e);
export function makeComposer(fragments) {
  return new ChronicleComposer({
    fragments,
    interludes: [
      (e, lastH, ctx) => { const h = Math.floor(e.t / 60); if (lastH !== null && h > lastH && ctx.i < ctx.log.length - 1) return { 24: 'c_t00', 25: 'c_t01', 26: 'c_t02' }[h]; return null; },
    ],
    rules: [
      { id: 'open', when: (e, c) => c.i === 0, frag: 'c_open', para: true },
      { id: 'open2', when: (e, c) => c.i === 0, frag: 'c_open2' },
      { id: 'zm', when: ev('talk', e => e.npc === 'zhou'), frag: 'c_zhou_meet', para: true, once: true },
      { id: 'zb', when: ev('ask', e => e.npc === 'zhou' && e.topic === 'bell'), frag: 'c_zhou_bell', once: true },
      { id: 'zg', when: ev('doubt', e => e.npc === 'zhou'), frag: 'c_zhou_guilt', once: true },
      { id: 'inn', when: ev('enter', e => e.scene === 'inn'), frag: 'c_inn', para: true, once: true },
      { id: 'cup', when: ev('ask', e => e.npc === 'lin' && e.topic === 'cup'), frag: 'c_cup', once: true },
      { id: 'umb', when: (e) => (e.type === 'look' && e.item === 'umbrella') || (e.type === 'take' && e.item === 'umbrella'), frag: 'c_umbrella', once: true },
      { id: 'ln', when: ev('lin_name'), frag: 'c_lin_name', once: true },
      { id: 'lr', when: ev('remember', e => e.npc === 'lin'), frag: 'c_lin_rem', para: true, once: true },
      { id: 'lk', when: ev('key_lin'), frag: 'c_key_lin', once: true },
      { id: 'lh', when: ev('lin_help'), frag: 'c_lin_help', once: true },
      { id: 'post', when: ev('enter', e => e.scene === 'post'), frag: 'c_post', para: true, once: true },
      { id: 'slip', when: ev('che_slip'), frag: 'c_che_slip', once: true },
      { id: 'coil', when: ev('che_oil'), frag: 'c_che_oil', once: true },
      { id: 'boat', when: ev('boat'), frag: 'c_boat', once: true },
      { id: 'rub', when: ev('rub'), frag: 'c_ledger', para: true, once: true },
      { id: 'cr', when: ev('remember', e => e.npc === 'che'), frag: 'c_che_rem', once: true },
      { id: 'oil', when: ev('oil', e => e.how === 'given'), frag: 'c_oil', once: true },
      { id: 'oils', when: ev('oil', e => e.how === 'stolen'), frag: 'c_oil_steal', once: true },
      { id: 'ch', when: ev('che_help'), frag: 'c_che_help', once: true },
      { id: 'rude', when: ev('rude', e => e.npc === 'che'), frag: 'c_rude', once: true },
      { id: 'cat', when: ev('cat'), frag: 'c_cat', para: true, once: true },
      { id: 'road', when: ev('zone', e => e.id === 'z_road'), frag: 'c_road', once: true },
      { id: 'kf', when: ev('key_flag'), frag: 'c_key_flag', once: true },
      { id: 'lho', when: ev('lh_open'), frag: 'c_lh_open', para: true, once: true },
      { id: 'ph', when: ev('photo'), frag: 'c_photo', once: true },
      { id: 'di', when: ev('diary'), frag: 'c_diary', once: true },
      { id: 'ma', when: ev('take', e => e.item === 'matches'), frag: 'c_matches', once: true },
      { id: 'ol', when: ev('open_letter'), frag: 'c_open_letter', para: true, once: true },
      { id: 'ol2', when: ev('open_letter'), frag: 'c_letter_self', once: true },
      { id: 'zr', when: ev('remember', e => e.npc === 'zhou'), frag: 'c_zhou_rem', para: true, once: true },
      { id: 'zp', when: ev('persuaded'), frag: 'c_zhou_rope', once: true },
      { id: 'cl', when: ev('clapper'), frag: 'c_clapper', para: true, once: true },
      { id: 'rest', when: ev('rest'), frag: 'c_rest', para: true, once: true },
      { id: 'wei', when: ev('wei'), frag: 'c_wei', para: true, once: true },
      { id: 'leave', when: ev('leave'), frag: 'c_leave', para: true, once: true },
      { id: 'none', whenState: (s, log) => { const e = log.find(x => x.type === 'ending'); const any = log.some(x => x.type === 'remember') || log.some(x => x.type === 'open_letter'); return !any && e && (e.key === 'ferry' || e.key === 'quiet') ? 'c_none' : null; } },
      { id: 'end', whenState: (s, log) => { const e = log.find(x => x.type === 'ending'); return e ? e.lines : null; } },
    ],
  });
}
